import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { prisma } from './db.js';
import { recalcularRachas } from './rachas.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({ globalLimit: 100_000, createLimit: 100_000 });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

async function newFighter(prefix: string): Promise<{ browser: Browser; slug: string }> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefix), gender: 'male' });
  expect(res.status).toBe(201);
  return { browser, slug: res.body.brute.slug };
}

async function estado() {
  const peleones = await prisma.brute.findMany({
    orderBy: { slug: 'asc' },
    select: {
      slug: true,
      racha: true,
      mejorRacha: true,
      matagigantes: true,
      mejorMatagigantes: true,
    },
  });
  const rivales = await prisma.rachaRival.findMany({
    orderBy: [{ desdeId: 'asc' }, { contraId: 'asc' }],
  });
  const peleas = await prisma.fight.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      rachaAntesA: true,
      rachaAntesB: true,
      matagigantesAntesA: true,
      matagigantesAntesB: true,
      rivalAntesAB: true,
    },
  });
  return { peleones, rivales, peleas };
}

describe('recalcularRachas', () => {
  it('recalcular deja lo mismo que las peleas en vivo y es idempotente', async () => {
    const [a, b, c] = [await newFighter('ra'), await newFighter('rb'), await newFighter('rc')];
    const pares: [typeof a, typeof a][] = [
      [a, b],
      [a, c],
      [b, c],
      [a, b],
      [c, a],
    ];
    for (const [yo, rival] of pares) {
      const res = await yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, {
        opponentSlug: rival.slug,
      });
      expect(res.status).toBe(200);
    }

    const esperado = await estado();
    expect(esperado.rivales.length).toBe(6);

    await prisma.brute.updateMany({
      data: { racha: 0, mejorRacha: 0, matagigantes: 0, mejorMatagigantes: 0 },
    });
    await prisma.rachaRival.deleteMany();
    await prisma.fight.updateMany({
      data: {
        rachaAntesA: 0,
        rachaAntesB: 0,
        matagigantesAntesA: 0,
        matagigantesAntesB: 0,
        rivalAntesAB: 0,
      },
    });

    expect(await recalcularRachas()).toEqual({ peleas: 5, peleones: 3 });
    expect(await estado()).toEqual(esperado);
    expect(await recalcularRachas()).toEqual({ peleas: 5, peleones: 3 });
    expect(await estado()).toEqual(esperado);
  });
});
