/** Lo que da el podio de ayer durante hoy: una pelea mas y, al primero, la Defensora al defender. */
import type { FastifyInstance } from 'fastify';
import { ARMA_CAMPEON } from '@camorra/engine';
import { bruteProfileSchema, startFightResponse } from '@camorra/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { ayerDeJuego, gameDay, prisma } from './db.js';
import { olvidarPodio } from './podios.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;
interface Peleon {
  id: string;
  slug: string;
  browser: Browser;
}

async function crear(prefijo: string): Promise<Peleon> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefijo), gender: 'male' });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  const { id } = await prisma.brute.update({ where: { slug }, data: { level: 5 } });
  return { id, slug, browser };
}

/** Los peleones, en este orden, son el podio de ese dia. */
async function podio(peleones: Peleon[], dia = ayerDeJuego()): Promise<void> {
  await prisma.diaCerrado.createMany({
    data: [{ dia: ayerDeJuego() }, { dia }],
    skipDuplicates: true,
  });
  await prisma.podio.createMany({
    data: peleones.map((p, i) => ({ dia, tramo: 'bajo', puesto: i + 1, bruteId: p.id })),
  });
  olvidarPodio();
}

const atacar = (yo: Peleon, rival: Peleon) =>
  yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, { opponentSlug: rival.slug });

/** Las armas de cada lado, como quedaron guardadas en la pelea. */
async function armas(yo: Peleon, rival: Peleon): Promise<{ a: string[]; b: string[] }> {
  const res = await atacar(yo, rival);
  expect(res.status).toBe(200);
  const { fightId } = startFightResponse.parse(res.body);
  const f = await prisma.fight.findUniqueOrThrow({ where: { id: fightId } });
  const de = (snapshot: unknown) => (snapshot as { weapons: string[] }).weapons;
  return { a: de(f.snapshotA), b: de(f.snapshotB) };
}

const quedan = async (p: Peleon): Promise<number[]> => {
  const [ficha, me] = await Promise.all([
    p.browser.call('GET', `/api/brutes/${p.slug}`),
    p.browser.call('GET', '/api/me'),
  ]);
  return [
    bruteProfileSchema.parse(ficha.body.brute ?? ficha.body).fightsLeftToday,
    me.body.brutes[0].fightsLeftToday as number,
  ];
};

beforeAll(async () => {
  app = await buildApp({ globalLimit: 100_000, createLimit: 100_000 });
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});
beforeEach(async () => {
  olvidarPodio();
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

describe('la Defensora', () => {
  it('la lleva el primero de ayer cuando lo atacan, y no se le queda', async () => {
    const [primero, segundo, yo] = [await crear('uno'), await crear('dos'), await crear('yo')];
    await podio([primero, segundo]);
    expect((await armas(yo, primero)).b).toContain(ARMA_CAMPEON.id);
    expect((await armas(yo, segundo)).b).not.toContain(ARMA_CAMPEON.id);
    const { weapons } = await prisma.brute.findUniqueOrThrow({ where: { id: primero.id } });
    expect(weapons).not.toContain(ARMA_CAMPEON.id);
  });

  it('atacando pelea con lo suyo', async () => {
    const [primero, yo] = [await crear('uno'), await crear('yo')];
    await podio([primero]);
    const { a, b } = await armas(primero, yo);
    expect([...a, ...b]).not.toContain(ARMA_CAMPEON.id);
  });

  it('solo dura un dia', async () => {
    const [viejo, yo] = [await crear('viejo'), await crear('yo')];
    const anteayer = new Date(`${ayerDeJuego()}T00:00:00Z`);
    anteayer.setUTCDate(anteayer.getUTCDate() - 1);
    await podio([viejo], anteayer.toISOString().slice(0, 10));
    expect((await armas(yo, viejo)).b).not.toContain(ARMA_CAMPEON.id);
    expect(await quedan(viejo)).toEqual([6, 6]);
  });
});

describe('la pelea de mas del podio', () => {
  it('la tienen los tres, y la ficha y «mis peleones» dicen lo mismo', async () => {
    const [uno, dos, tres, otro] = [
      await crear('uno'),
      await crear('dos'),
      await crear('tres'),
      await crear('otro'),
    ];
    await podio([uno, dos, tres]);
    for (const p of [uno, dos, tres]) expect(await quedan(p)).toEqual([7, 7]);
    expect(await quedan(otro)).toEqual([6, 6]);
  });

  it('se puede gastar, y despues no quedan mas', async () => {
    const [uno, yo] = [await crear('uno'), await crear('yo')];
    await podio([uno]);
    await prisma.brute.update({
      where: { id: uno.id },
      data: { fightsToday: 6, lastFightDay: gameDay() },
    });
    expect((await atacar(uno, yo)).status).toBe(200);
    // Subir de nivel tambien frenaria la siguiente: aqui se mira el tope.
    await prisma.levelUpChoice.deleteMany({ where: { bruteId: uno.id } });
    expect((await atacar(uno, yo)).status).toBe(429);
  });
});
