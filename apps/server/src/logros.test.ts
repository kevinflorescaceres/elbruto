import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { LOGROS, xpForLevel, type LogroId } from '@camorra/engine';
import type { Logros } from '@camorra/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { ayerDeJuego, gameDay, limitesDelDia, prisma } from './db.js';
import { apuntarLogros, fundirLogros } from './logros.js';
import { cerrarDias, olvidarPodio } from './podios.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

interface Peleon {
  id: string;
  slug: string;
  keeperId: string;
  browser: Browser;
}

async function crear(datos: object = {}, browser = new Browser(app), extra = {}): Promise<Peleon> {
  const res = await browser.call('POST', '/api/brutes', {
    name: unique('lo'),
    gender: 'male',
    ...extra,
  });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  const { id, keeperId } = await prisma.brute.update({ where: { slug }, data: datos });
  return { id, slug, keeperId: keeperId!, browser };
}

const de = async (browser: Browser, id: LogroId) =>
  ((await browser.call('GET', '/api/logros')).body as Logros).logros.find((l) => l.id === id)!;

/** Uno que gana siempre y uno que pierde siempre. */
const FUERTE = { level: 10, strength: 400, endurance: 400, agility: 400, speed: 400 };
const FLOJO = { level: 10, strength: 1, endurance: 1, agility: 1, speed: 1 };

const pelea = async (a: Peleon, b: Peleon) => {
  const res = await a.browser.call('POST', `/api/brutes/${a.slug}/fights`, {
    opponentSlug: b.slug,
  });
  expect(res.status).toBe(200);
  return res.body;
};

const apuntar = (keeperId: string, logro: LogroId, valor: number, dia = '2026-01-01') =>
  prisma.$transaction((tx) => apuntarLogros(tx, [{ keeperId, logro, valor, dia }]));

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

describe('apuntar', () => {
  it('la mejor marca no baja, y un nivel ganado conserva su dia', async () => {
    expect(await apuntar('k', 'racha', 5)).toMatchObject([{ nivel: 1 }, { nivel: 2 }]);
    expect(await apuntar('k', 'racha', 1, '2026-02-01')).toEqual([]);
    expect(await apuntar('k', 'racha', 5, '2026-02-01')).toEqual([]);
    expect(await apuntar('k', 'racha', 10, '2026-03-01')).toMatchObject([{ nivel: 3 }]);
    expect(await prisma.progresoLogro.findMany()).toEqual([
      { keeperId: 'k', logro: 'racha', progreso: 10 },
    ]);
    const ganados = await prisma.logroGanado.findMany({ orderBy: { nivel: 'asc' } });
    expect(ganados.map((g) => g.dia)).toEqual(['2026-01-01', '2026-01-01', '2026-03-01']);
  });

  it('varios avances de una vez: cada uno a su logro, y los repetidos se juntan', async () => {
    const { keeperId, browser } = await crear();
    const [otro, dia] = [await crear(), '2026-01-01'];
    const nuevos = await prisma.$transaction((tx) =>
      apuntarLogros(tx, [
        { keeperId, logro: 'victorias', valor: 6, dia },
        { keeperId, logro: 'racha', valor: 5, dia },
        { keeperId, logro: 'racha', valor: 2, dia },
        { keeperId: otro.keeperId, logro: 'victorias', valor: 1, dia },
        { keeperId, logro: 'victorias', valor: 5, dia },
      ]),
    );
    expect(nuevos.map((n) => [n.keeperId, n.logro, n.nivel])).toEqual([
      [keeperId, 'racha', 1],
      [keeperId, 'racha', 2],
      [keeperId, 'victorias', 1],
    ]);
    expect((await de(browser, 'victorias')).progreso).toBe(11);
    expect((await de(browser, 'racha')).progreso).toBe(5);
    expect((await de(otro.browser, 'victorias')).progreso).toBe(1);
  });

  it('con varias a la vez no se pierde ninguna suma ni se gana dos veces', async () => {
    const todas = await Promise.all(Array.from({ length: 6 }, () => apuntar('k', 'podios', 1)));
    expect(await prisma.progresoLogro.findMany()).toMatchObject([{ progreso: 6 }]);
    expect(
      todas
        .flat()
        .map((n) => n.nivel)
        .sort(),
    ).toEqual([1, 2, 3]);
  });
});

describe('al pelear', () => {
  it('la racha cuenta atacando y defendiendo, y el que ataca recibe lo suyo', async () => {
    const a = await crear({ ...FUERTE, racha: 4, mejorRacha: 4 });
    const b = await crear({ ...FLOJO });
    const primera = await pelea(a, b);
    expect(primera.won).toBe(true);
    expect(primera.logros).toContainEqual({ logro: 'racha', nivel: 2 });
    const hoy = { dia: gameDay(), antesDe: false, nuevo: true };
    expect(await de(a.browser, 'racha')).toEqual({
      id: 'racha',
      progreso: 5,
      ganados: [
        { nivel: 1, ...hoy },
        { nivel: 2, ...hoy },
      ],
    });
    expect((await de(a.browser, 'defensa')).progreso).toBe(0);
    expect((await de(a.browser, 'nivel')).progreso).toBe(10);

    // Defendiendo: lo gana el retado, y a quien ataco no se le dice.
    await prisma.brute.update({ where: { id: a.id }, data: { racha: 9 } });
    const vuelta = await pelea(b, a);
    expect(vuelta.won).toBe(false);
    // A quien ataco solo le cuentan lo suyo: el nivel, que es de su primera pelea atacando.
    expect(vuelta.logros.map((l: { logro: string }) => l.logro)).toEqual(['nivel', 'nivel']);
    expect((await de(a.browser, 'racha')).progreso).toBe(10);
    expect((await de(a.browser, 'defensa')).progreso).toBe(1);
    expect((await de(a.browser, 'victorias')).progreso).toBe(2);
  });

  it('apunta los dias seguidos una vez al dia', async () => {
    const a = await crear(FUERTE);
    const b = await crear(FLOJO);
    await prisma.keeper.update({
      where: { id: a.keeperId },
      data: { diasSeguidos: 6, mejorDiasSeguidos: 6, ultimoDiaJugado: ayerDeJuego() },
    });
    expect((await pelea(a, b)).logros).toContainEqual({ logro: 'dias', nivel: 2 });
    await pelea(a, b);
    expect((await de(a.browser, 'dias')).progreso).toBe(7);
  });

  it('un recluta cuenta al llegar a nivel 5, para el dueno de su maestro', async () => {
    const maestro = await crear();
    const recluta = await crear({ ...FUERTE, level: 4, xp: xpForLevel(4) - 1 }, undefined, {
      masterSlug: maestro.slug,
    });
    const flojo = await crear({ ...FLOJO, level: 4 });
    const subida = await pelea(recluta, flojo);
    expect(subida.leveledUp).toBe(true);
    expect(subida.logros).not.toContainEqual({ logro: 'reclutas', nivel: 1 });
    expect(await de(maestro.browser, 'reclutas')).toMatchObject({
      progreso: 1,
      ganados: [{ nivel: 1 }],
    });
    // Se queda aunque desaparezca quien lo dio.
    await prisma.brute.deleteMany({ where: { id: { in: [maestro.id, recluta.id] } } });
    expect((await de(maestro.browser, 'reclutas')).progreso).toBe(1);
  });
});

it('al cerrar el dia, el podio cuenta una vez y con la fecha de ese dia', async () => {
  const ahora = new Date('2026-07-15T16:00:00Z');
  await prisma.diaCerrado.create({ data: { dia: '2026-07-13' } });
  const [a, b] = [await crear({ level: 5 }), await crear({ level: 5 })];
  await prisma.fight.create({
    data: {
      ...{ bruteAId: a.id, bruteBId: b.id, winnerId: a.id, seed: 1, engineVersion: 1, log: [] },
      ...{ snapshotA: { level: 5 }, snapshotB: { level: 5 } },
      createdAt: new Date(limitesDelDia('2026-07-14').desde.getTime() + 3600_000),
    },
  });
  await Promise.all([cerrarDias(ahora), cerrarDias(ahora)]);
  await cerrarDias(ahora);
  const ganado = { dia: '2026-07-14', antesDe: false, vistoEn: null, nivel: 1 };
  expect(await prisma.logroGanado.findMany({ orderBy: { logro: 'asc' } })).toEqual([
    { ...ganado, keeperId: a.keeperId, logro: 'podios' },
    { ...ganado, keeperId: a.keeperId, logro: 'primero' },
  ]);
  expect((await de(a.browser, 'podios')).progreso).toBe(1);
  expect((await de(a.browser, 'primero')).progreso).toBe(1);
});

it('al entrar en una cuenta se suma, queda la mejor marca y el dia mas antiguo', async () => {
  await apuntar('anonimo', 'podios', 3, '2026-01-01');
  await apuntar('cuenta', 'podios', 2, '2026-02-01');
  await apuntar('anonimo', 'racha', 6, '2026-03-01');
  await apuntar('cuenta', 'racha', 12, '2026-02-01');
  const nuevos = await prisma.$transaction((tx) =>
    fundirLogros(tx, 'anonimo', 'cuenta', '2026-04-01'),
  );
  expect(nuevos).toEqual([{ keeperId: 'cuenta', logro: 'podios', nivel: 3, dia: '2026-04-01' }]);
  expect(await prisma.progresoLogro.findMany({ orderBy: { logro: 'asc' } })).toEqual([
    { keeperId: 'cuenta', logro: 'podios', progreso: 5 },
    { keeperId: 'cuenta', logro: 'racha', progreso: 12 },
  ]);
  const ganados = await prisma.logroGanado.findMany({
    orderBy: [{ logro: 'asc' }, { nivel: 'asc' }],
  });
  expect(ganados.map((g) => `${g.keeperId} ${g.logro} ${g.nivel} ${g.dia}`)).toEqual([
    'cuenta podios 1 2026-01-01',
    'cuenta podios 2 2026-01-01',
    'cuenta podios 3 2026-04-01',
    'cuenta racha 1 2026-02-01',
    'cuenta racha 2 2026-02-01',
    'cuenta racha 3 2026-02-01',
  ]);
});

it('sin sesion salen todos a cero; al verlos dejan de ser nuevos', async () => {
  const nadie = new Browser(app);
  const vacio = (await nadie.call('GET', '/api/logros')).body as Logros;
  expect(vacio.logros.map((l) => [l.id, l.progreso, l.ganados.length])).toEqual(
    LOGROS.map((l) => [l.id, 0, 0]),
  );
  const a = await crear();
  // Recien creado ya es de nivel 1.
  expect((await de(a.browser, 'nivel')).progreso).toBe(1);
  await apuntar(a.keeperId, 'racha', 5);
  expect((await de(nadie, 'racha')).ganados).toEqual([]);
  expect((await de(a.browser, 'racha')).ganados[0]?.nuevo).toBe(true);
  await a.browser.call('POST', '/api/logros/vistos');
  expect((await de(a.browser, 'racha')).ganados[0]?.nuevo).toBe(false);
});

it('al traer un peleon con su enlace cuenta el nivel que ya tiene', async () => {
  const antes = new Browser(app);
  const res = await antes.call('POST', '/api/brutes', { name: unique('lo'), gender: 'male' });
  await prisma.brute.update({ where: { slug: res.body.brute.slug }, data: { level: 6 } });
  const token = (res.body.claimUrl as string).split('/').at(-1);
  const otro = new Browser(app);
  expect((await otro.call('POST', '/api/claim', { token })).status).toBe(200);
  expect(await de(otro, 'nivel')).toMatchObject({ progreso: 6, ganados: [{ nivel: 1 }] });
});

describe('la migracion de lo ya ganado', () => {
  const carpeta = resolve(import.meta.dirname, '../prisma/migrations');
  const migrar = async () => {
    // Corre con las tablas recien creadas.
    await prisma.progresoLogro.deleteMany();
    const nombre = readdirSync(carpeta).find((n) => n.endsWith('_logros_ya_ganados'))!;
    const sql = readFileSync(resolve(carpeta, nombre, 'migration.sql'), 'utf8')
      .replace(/^--.*$/gm, '')
      .split(';');
    for (const parte of sql) if (parte.trim() !== '') await prisma.$executeRawUnsafe(parte);
  };

  it('pone la fecha que se sabe y marca el resto', async () => {
    // Doce victorias en el record, y solo quedan guardadas once.
    const a = await crear({ mejorRacha: 5, wins: 12, level: 6 });
    const b = await crear();
    await crear({ level: 5 }, undefined, { masterSlug: a.slug });
    await prisma.keeper.update({ where: { id: a.keeperId }, data: { mejorDiasSeguidos: 8 } });
    await prisma.podio.create({
      data: { dia: '2026-06-01', tramo: 'bajo', puesto: 2, bruteId: a.id },
    });
    const dano = (id: string) => ({ type: 'damage', id, amount: 3, hp: 1 });
    const base = {
      ...{ bruteAId: a.id, bruteBId: b.id, winnerId: a.id, seed: 1, engineVersion: 1 },
      ...{ snapshotA: { level: 6 }, snapshotB: { level: 6 }, log: [dano('A')] },
    };
    await prisma.fight.createMany({
      data: [
        // Las 02:00 UTC del 11 son todavia el 10 en Chile. Gano defendiendo, a un gigante con racha
        // que le venia ganando, y sin un rasguno: el dano es del otro.
        {
          ...{ ...base, bruteAId: b.id, bruteBId: a.id, snapshotA: { level: 8 } },
          ...{ rachaAntesA: 5, rachaAntesB: 4, rivalAntesAB: 3 },
          createdAt: new Date('2026-07-11T02:00:00Z'),
        },
        ...Array.from({ length: 10 }, (_, i) => ({
          ...base,
          createdAt: new Date(`2026-08-${10 + i}T15:00:00Z`),
        })),
      ],
    });
    await migrar();
    const ganados = await prisma.logroGanado.findMany({
      where: { keeperId: a.keeperId },
      orderBy: [{ logro: 'asc' }, { nivel: 'asc' }],
    });
    expect(ganados.map((g) => [g.logro, g.nivel, g.dia, g.antesDe])).toEqual([
      ['abuso', 1, '2026-07-10', false],
      ['aguafiestas', 1, '2026-07-10', false],
      ['dias', 1, gameDay(), true],
      ['dias', 2, gameDay(), true],
      ['matagigantes', 1, '2026-07-10', false],
      ['nivel', 1, gameDay(), true],
      ['podios', 1, '2026-06-01', false],
      ['racha', 1, gameDay(), true],
      ['racha', 2, '2026-07-10', false],
      ['rasguno', 1, '2026-07-10', false],
      ['reclutas', 1, gameDay(), true],
      ['victorias', 1, '2026-08-18', true],
    ]);
    const progresos = await prisma.progresoLogro.findMany({ where: { keeperId: a.keeperId } });
    const llevaba = Object.fromEntries(progresos.map((p) => [p.logro, p.progreso]));
    expect(llevaba).toMatchObject({ victorias: 12, defensa: 1, rasguno: 1, nivel: 6 });
  });

  it('pide lo mismo que el motor', () => {
    const nombre = readdirSync(carpeta).find((n) => n.endsWith('_logros_ya_ganados'))!;
    const sql = readFileSync(resolve(carpeta, nombre, 'migration.sql'), 'utf8');
    const filas = [...sql.matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map((m) => m.slice(1).join(' '));
    expect(filas).toEqual(
      LOGROS.flatMap(({ id, niveles }) => niveles.map((pide, i) => `${id} ${i + 1} ${pide}`)),
    );
  });
});
