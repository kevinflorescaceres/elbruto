/** Avisos push: suscripciones de cada guardian y el envio de medianoche. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { pushClaveResponse } from '@camorra/shared';
import { buildApp } from './app.js';
import { prisma } from './db.js';
import { avisarPeleasDeVuelta, diaTerminado, type EnviarPush } from './push.js';
import { Browser, TRUNCATE_ALL } from './testing.js';

let app: FastifyInstance;
const antes = {
  pub: process.env.VAPID_PUBLIC_KEY,
  priv: process.env.VAPID_PRIVATE_KEY,
};

const sub = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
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

  it('la baja borra por endpoint, aunque el navegador ya sea de otro guardian', async () => {
    const antes = new Browser(app);
    await antes.call('POST', '/api/push/suscripcion', sub(1));
    await antes.call('POST', '/api/push/suscripcion', sub(2));

    // Cerro sesion: el mismo dispositivo, sin cookie, apaga el aviso.
    const despues = new Browser(app);
    const res = await despues.call('POST', '/api/push/baja', { endpoint: sub(1).endpoint });
    expect(res.body).toEqual({ ok: true });
    const quedan = await prisma.pushSubscription.findMany();
    expect(quedan.map((s) => s.endpoint)).toEqual([sub(2).endpoint]);
  });

  it('solo acepta servicios push conocidos', async () => {
    const browser = new Browser(app);
    for (const endpoint of [
      'https://evil.example.com/fcm.googleapis.com',
      'https://fcm.googleapis.com.evil.example.com/x',
      'https://10.0.0.1/x',
    ]) {
      const res = await browser.call('POST', '/api/push/suscripcion', { ...sub(1), endpoint });
      expect(res.status).toBe(400);
    }
    for (const endpoint of [
      'https://updates.push.services.mozilla.com/wpush/v2/x',
      'https://web.push.apple.com/x',
      'https://wns2-db5p.notify.windows.com/w/?token=x',
    ]) {
      const res = await browser.call('POST', '/api/push/suscripcion', { ...sub(1), endpoint });
      expect(res.status).toBe(200);
    }
  });

  it('guarda como mucho 10 por guardian: entra la nueva, sale la mas vieja', async () => {
    const browser = new Browser(app);
    for (let i = 1; i <= 11; i++) {
      expect((await browser.call('POST', '/api/push/suscripcion', sub(i))).status).toBe(200);
    }
    const quedan = await prisma.pushSubscription.findMany();
    expect(quedan).toHaveLength(10);
    expect(quedan.map((s) => s.endpoint)).not.toContain(sub(1).endpoint);
    expect(quedan.map((s) => s.endpoint)).toContain(sub(11).endpoint);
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

describe('aviso de medianoche', () => {
  const MEDIANOCHE = new Date('2026-12-08T03:00:00Z'); // 00:00 en Santiago (UTC-3)
  const PAYLOAD = {
    titulo: 'Tus peleas han vuelto',
    cuerpo: 'Tus peleones tienen sus peleas del día listas',
    url: '/',
  };
  let n = 0;

  async function guardian(dias: string[], subs: number): Promise<string[]> {
    const keeper = await prisma.keeper.create({ data: {} });
    for (const dia of dias) {
      n += 1;
      await prisma.brute.create({
        data: {
          name: `p${n}`,
          slug: `p${n}`,
          keeperId: keeper.id,
          lastFightDay: dia,
          endurance: 1,
          strength: 1,
          agility: 1,
          speed: 1,
          appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
        },
      });
    }
    const endpoints: string[] = [];
    for (let i = 0; i < subs; i++) {
      n += 1;
      const s = sub(n);
      await prisma.pushSubscription.create({
        data: {
          endpoint: s.endpoint,
          p256dh: s.keys.p256dh,
          auth: s.keys.auth,
          keeperId: keeper.id,
        },
      });
      endpoints.push(s.endpoint);
    }
    return endpoints;
  }

  function falso(fallos: Record<string, number> = {}) {
    const llamadas: { endpoint: string; payload: string }[] = [];
    const enviar: EnviarPush = async (s, payload) => {
      llamadas.push({ endpoint: s.endpoint, payload });
      const statusCode = fallos[s.endpoint];
      if (statusCode !== undefined) throw Object.assign(new Error('push'), { statusCode });
    };
    return { enviar, llamadas };
  }

  it('el dia terminado es el de ayer, aunque el temporizador se adelante', () => {
    expect(diaTerminado(MEDIANOCHE)).toBe('2026-12-07');
    expect(diaTerminado(new Date('2026-12-08T02:59:59.990Z'))).toBe('2026-12-07');
  });

  it('avisa una vez por suscripcion a quien jugo ayer, nunca por peleon', async () => {
    const a = await guardian(['2026-12-07'], 2);
    await guardian(['2026-12-05'], 1);
    const c = await guardian(['2026-12-07', '2026-12-07'], 1);

    const { enviar, llamadas } = falso();
    const res = await avisarPeleasDeVuelta(MEDIANOCHE, enviar);

    expect(res).toEqual({ enviados: 3, borrados: 0 });
    expect(llamadas.map((l) => l.endpoint).sort()).toEqual([...a, ...c].sort());
    for (const l of llamadas) expect(JSON.parse(l.payload)).toEqual(PAYLOAD);
  });

  it('borra la suscripcion caducada (410) y sigue con las demas', async () => {
    const [caducada, viva] = await guardian(['2026-12-07'], 2);
    const { enviar, llamadas } = falso({ [caducada!]: 410 });

    expect(await avisarPeleasDeVuelta(MEDIANOCHE, enviar)).toEqual({ enviados: 1, borrados: 1 });
    expect(llamadas).toHaveLength(2);
    const quedan = await prisma.pushSubscription.findMany();
    expect(quedan.map((s) => s.endpoint)).toEqual([viva]);
  });

  it('un servicio que no responde no para el envio', async () => {
    const [colgada] = await guardian(['2026-12-07'], 2);
    const enviar: EnviarPush = (s) =>
      s.endpoint === colgada ? new Promise<void>(() => {}) : Promise.resolve();

    const res = await avisarPeleasDeVuelta(MEDIANOCHE, enviar, undefined, 50);
    expect(res).toEqual({ enviados: 1, borrados: 0 });
  });

  it('un error del servicio (500) no borra nada ni rompe el envio', async () => {
    const [mala] = await guardian(['2026-12-07'], 2);
    const { enviar } = falso({ [mala!]: 500 });

    expect(await avisarPeleasDeVuelta(MEDIANOCHE, enviar)).toEqual({ enviados: 1, borrados: 0 });
    expect(await prisma.pushSubscription.count()).toBe(2);
  });
});
