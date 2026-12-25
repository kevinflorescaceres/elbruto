import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { botificar } from './botificar.js';
import { prisma } from './db.js';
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

const fila = (slug: string) =>
  prisma.brute.findUniqueOrThrow({
    where: { slug },
    select: { isBot: true, keeperId: true, claimTokenHash: true },
  });

describe('botificar', () => {
  it('deja a los peleones como bots sin dueno ni enlace', async () => {
    const browser = new Browser(app);
    const a = await newFighter(browser, 'Bota');
    const b = await newFighter(browser, 'Botb');
    expect((await fila(a)).keeperId).not.toBeNull();

    expect(await botificar([a, b, a])).toEqual([a, b]);

    for (const slug of [a, b]) {
      expect(await fila(slug)).toEqual({ isBot: true, keeperId: null, claimTokenHash: null });
    }
  });

  it('los quita del torneo, sin tocar a los demas inscritos', async () => {
    const browser = new Browser(app);
    const [a, b] = [await newFighter(browser, 'Botf'), await newFighter(browser, 'Botg')];
    const brutes = await prisma.brute.findMany({ where: { slug: { in: [a, b] } } });
    await prisma.torneoInscripcion.createMany({
      data: brutes.flatMap(({ id }) =>
        ['2026-07-15', '2026-07-16'].map((dia) => ({ dia, bruteId: id })),
      ),
    });
    await botificar([a]);
    const quedan = await prisma.torneoInscripcion.findMany({ include: { brute: true } });
    expect(quedan.map((i) => i.brute.slug)).toEqual([b, b]);
  });

  it('no cambia ninguno si algun slug no existe', async () => {
    const a = await newFighter(new Browser(app), 'Botc');

    await expect(botificar([a, 'no-existe'])).rejects.toThrow('no existen: no-existe');
    expect((await fila(a)).isBot).toBe(false);
  });

  it('no cambia ninguno si alguno ya es bot', async () => {
    const browser = new Browser(app);
    const a = await newFighter(browser, 'Botd');
    const b = await newFighter(browser, 'Bote');
    await botificar([a]);

    await expect(botificar([b, a])).rejects.toThrow(`ya son bots: ${a}`);
    expect((await fila(b)).isBot).toBe(false);
  });
});
