/** Avisos push: suscripciones de cada guardian y el envio de medianoche. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { pushClaveResponse } from '@camorra/shared';
import { buildApp } from './app.js';
import { prisma } from './db.js';
import { Browser, TRUNCATE_ALL } from './testing.js';

let app: FastifyInstance;
const antes = {
  pub: process.env.VAPID_PUBLIC_KEY,
  priv: process.env.VAPID_PRIVATE_KEY,
};

const sub = (n: number) => ({
  endpoint: `https://push.example.com/send/${n}`,
  keys: { p256dh: `p256dh-${n}`, auth: `auth-${n}` },
});

beforeAll(async () => {
  process.env.VAPID_PUBLIC_KEY = 'clave-publica';
  process.env.VAPID_PRIVATE_KEY = 'clave-privada';
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
  if (antes.pub === undefined) delete process.env.VAPID_PUBLIC_KEY;
  else process.env.VAPID_PUBLIC_KEY = antes.pub;
  if (antes.priv === undefined) delete process.env.VAPID_PRIVATE_KEY;
  else process.env.VAPID_PRIVATE_KEY = antes.priv;
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

describe('suscripciones push', () => {
  it('da la clave publica, o null sin claves VAPID', async () => {
    const browser = new Browser(app);
    const res = await browser.call('GET', '/api/push/clave');
    expect(res.status).toBe(200);
    expect(pushClaveResponse.parse(res.body)).toEqual({ clave: 'clave-publica' });

    delete process.env.VAPID_PUBLIC_KEY;
    try {
      const sin = await browser.call('GET', '/api/push/clave');
      expect(sin.body).toEqual({ clave: null });
      expect((await browser.call('POST', '/api/push/suscripcion', sub(1))).status).toBe(404);
    } finally {
      process.env.VAPID_PUBLIC_KEY = 'clave-publica';
    }
  });

  it('guarda la suscripcion con el guardian del navegador, sin duplicar', async () => {
    const browser = new Browser(app);
    expect((await browser.call('POST', '/api/push/suscripcion', sub(1))).status).toBe(200);
    expect((await browser.call('POST', '/api/push/suscripcion', sub(1))).status).toBe(200);

    const filas = await prisma.pushSubscription.findMany();
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      endpoint: sub(1).endpoint,
      p256dh: 'p256dh-1',
      auth: 'auth-1',
    });
    expect(await prisma.keeper.count({ where: { id: filas[0]!.keeperId } })).toBe(1);
  });

  it('el mismo endpoint desde otro guardian pasa a ese guardian', async () => {
    const a = new Browser(app);
    const b = new Browser(app);
    await a.call('POST', '/api/push/suscripcion', sub(1));
    const deA = (await prisma.pushSubscription.findFirstOrThrow()).keeperId;

    await b.call('POST', '/api/push/suscripcion', sub(1));
    const filas = await prisma.pushSubscription.findMany();
    expect(filas).toHaveLength(1);
    expect(filas[0]!.keeperId).not.toBe(deA);
  });

  it('solo el dueno da de baja su suscripcion', async () => {
    const dueno = new Browser(app);
    const otro = new Browser(app);
    await dueno.call('POST', '/api/push/suscripcion', sub(1));
    await otro.call('POST', '/api/push/suscripcion', sub(2));

    const ajena = await otro.call('POST', '/api/push/baja', { endpoint: sub(1).endpoint });
    expect(ajena.status).toBe(200);
    expect(await prisma.pushSubscription.count()).toBe(2);

    const propia = await dueno.call('POST', '/api/push/baja', { endpoint: sub(1).endpoint });
    expect(propia.body).toEqual({ ok: true });
    expect(await prisma.pushSubscription.count()).toBe(1);
  });

  it('rechaza un endpoint que no es https', async () => {
    const browser = new Browser(app);
    const res = await browser.call('POST', '/api/push/suscripcion', {
      ...sub(1),
      endpoint: 'http://push.example.com/x',
    });
    expect(res.status).toBe(400);
    expect(await prisma.pushSubscription.count()).toBe(0);
  });

  it('borrar el guardian borra sus suscripciones', async () => {
    const browser = new Browser(app);
    await browser.call('POST', '/api/push/suscripcion', sub(1));
    const { keeperId } = await prisma.pushSubscription.findFirstOrThrow();
    await prisma.keeper.delete({ where: { id: keeperId } });
    expect(await prisma.pushSubscription.count()).toBe(0);
  });
});
