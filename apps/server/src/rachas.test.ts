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
      defensas: true,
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
    // A nivel 10 tres peleas no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.updateMany({ data: { level: 10 } });
    for (const [yo, rival] of pares) {
      const res = await yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, {
        opponentSlug: rival.slug,
      });
      expect(res.status).toBe(200);
    }

    // Un gigante (3 niveles por encima, debil) para ejercitar matagigantes.
    await prisma.brute.create({
      data: {
        name: 'gigante',
        slug: 'gigante',
        isBot: true,
        level: 4,
        endurance: 1,
        strength: 1,
        agility: 1,
        speed: 1,
        appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
      },
    });
    // La semilla sale al azar: se prueba con retadores nuevos hasta que uno gane.
    // Uno nuevo por intento, para no chocar con el limite diario ni con una
    // subida de nivel pendiente (y que el gigante siga 3 niveles por encima).
    let peleasGigante = 0;
    for (let ganado = false; !ganado;) {
      expect(peleasGigante).toBeLessThan(30);
      const retador = await newFighter('rg');
      const res = await retador.browser.call('POST', `/api/brutes/${retador.slug}/fights`, {
        opponentSlug: 'gigante',
      });
      expect(res.status).toBe(200);
      peleasGigante++;
      ganado = res.body.won === true;
    }

    const esperado = await estado();
    expect(esperado.peleones.some((p) => p.mejorMatagigantes > 0)).toBe(true);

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

    expect(await recalcularRachas()).toEqual({
      peleas: 5 + peleasGigante,
      peleones: 4 + peleasGigante,
    });
    expect(await estado()).toEqual(esperado);
    expect(await recalcularRachas()).toEqual({
      peleas: 5 + peleasGigante,
      peleones: 4 + peleasGigante,
    });
    expect(await estado()).toEqual(esperado);
  });
});
