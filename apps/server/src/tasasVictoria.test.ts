import type { FastifyInstance } from 'fastify';
import { ENGINE_VERSION } from '@camorra/engine';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { prisma } from './db.js';
import { tasasVictoria } from './tasasVictoria.js';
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

async function newFighter(browser: Browser, prefix: string): Promise<string> {
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefix), gender: 'male' });
  expect(res.status).toBe(201);
  return res.body.brute.slug;
}

async function pelear(browser: Browser, slug: string, rival: string): Promise<boolean> {
  const res = await browser.call('POST', `/api/brutes/${slug}/fights`, { opponentSlug: rival });
  expect(res.status).toBe(200);
  return res.body.won;
}

describe('tasasVictoria', () => {
  it('cuenta las peleas por la diferencia de nivel de cuando se pelearon', async () => {
    const browser = new Browser(app);
    const yo = await newFighter(browser, 'Tasa');
    const rival = await newFighter(new Browser(app), 'Rival');
    // A nivel 10 tres peleas no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.updateMany({ data: { level: 10 } });

    const iguales = [await pelear(browser, yo, rival), await pelear(browser, yo, rival)];
    await prisma.brute.update({ where: { slug: rival }, data: { level: 12 } });
    const contraGigante = await pelear(browser, yo, rival);
    // Lo que pase despues no cambia la diferencia guardada en los snapshots.
    await prisma.brute.update({ where: { slug: rival }, data: { level: 10 } });

    const tasas = await tasasVictoria({ minPeleas: 1 });

    expect(tasas.total.peleas).toBe(3);
    expect(tasas.total.atacantes).toBe(1);
    expect(tasas.porDiferencia.map((f) => [f.d, f.peleas])).toEqual([
      [0, 2],
      [2, 1],
    ]);
    const pct = (ganadas: boolean[]) =>
      Math.round((1000 * ganadas.filter(Boolean).length) / ganadas.length) / 10;
    expect(tasas.porDiferencia[0]?.gana).toBe(pct(iguales));
    expect(tasas.porDiferencia[1]?.gana).toBe(pct([contraGigante]));
    expect(tasas.porAtacante.map((a) => [a.slug, a.peleas, a.peleas0])).toEqual([[yo, 3, 2]]);
    // Menos de 8 peleas a su nivel: no entra en ningun grupo.
    expect(tasas.porGrupo).toEqual([]);
  });

  it('filtra por motor y por fecha', async () => {
    const browser = new Browser(app);
    const yo = await newFighter(browser, 'Tasb');
    const rival = await newFighter(new Browser(app), 'Rivb');
    await pelear(browser, yo, rival);

    expect((await tasasVictoria({ motor: ENGINE_VERSION - 1 })).total.peleas).toBe(0);
    expect((await tasasVictoria({ desde: '2999-01-01' })).total.peleas).toBe(0);
    expect((await tasasVictoria({ desde: '2000-01-01' })).total.peleas).toBe(1);
    await expect(tasasVictoria({ desde: 'ayer' })).rejects.toThrow('fecha no valida');
  });
});
