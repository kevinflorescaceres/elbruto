/** Las tablas del dia por tramo de nivel. Las reglas se prueban en el motor (tablas.test.ts). */
import type { FastifyInstance } from 'fastify';
import { ATAQUES_DE_TABLA } from '@camorra/engine';
import {
  buscadosSchema,
  altosSchema,
  defensasSchema,
  FIGHTS_PER_DAY,
  rankingHoySchema,
  temidosSchema,
  type Rankings,
} from '@camorra/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { gameDay, prisma } from './db.js';
import { PELDANO_MAX, RANKING_HOY_MAX } from './rankings.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

const FUERTE = { endurance: 200, strength: 200, agility: 200, speed: 200 };
const FLOJO = { endurance: 3, strength: 3, agility: 3, speed: 3 };

interface Jugador {
  browser: Browser;
  slug: string;
}

async function crear(prefijo: string, datos: object = {}, browser = new Browser(app)) {
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefijo), gender: 'male' });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  await prisma.brute.update({ where: { slug }, data: datos });
  return { browser, slug };
}

async function pelear(yo: Jugador, contra: string): Promise<string> {
  const res = await yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, {
    opponentSlug: contra,
  });
  expect(res.status).toBe(200);
  return res.body.fightId as string;
}

async function rankings(browser = new Browser(app)): Promise<Rankings> {
  const res = await browser.call('GET', '/api/rankings');
  expect(res.status).toBe(200);
  return res.body as Rankings;
}

const haceDias = (dias: number): Date => new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

const tramo = (r: Rankings, id: 'bajo' | 'alto') => r.tramos.find((t) => t.id === id)!;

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

describe('GET /api/rankings', () => {
  it('el tope del motor es el de peleas de cualquiera', () => {
    expect(ATAQUES_DE_TABLA).toBe(FIGHTS_PER_DAY);
  });

  it('cuenta solo los ataques, una victoria por rival, y los bots valen de rival', async () => {
    // A nivel 8 tres victorias no suben de nivel: la mejora pendiente bloquearia.
    const yo = await crear('yo', { ...FUERTE, level: 8 });
    const rival = await crear('rival', { ...FLOJO, level: 8 });
    const bot = await crear('bot', { ...FLOJO, level: 8, isBot: true, keeperId: null });
    await pelear(yo, rival.slug);
    await pelear(yo, rival.slug);
    await pelear(yo, bot.slug);

    const r = await rankings(yo.browser);
    expect(tramo(r, 'bajo')).toMatchObject({ desde: 1, hasta: 8, participantes: 1 });
    expect(tramo(r, 'bajo').filas).toEqual([
      expect.objectContaining({ rank: 1, slug: yo.slug, wins: 2, losses: 0 }),
    ]);
    expect(tramo(r, 'alto')).toMatchObject({ desde: 9, hasta: null, participantes: 0, filas: [] });
    expect(r.mios).toEqual([
      expect.objectContaining({
        slug: yo.slug,
        rank: 1,
        tramo: 'bajo',
        faltan: 0,
        quedan: 4,
        gratis: true,
      }),
    ]);
    expect(new Date(r.cierraA).getTime()).toBeGreaterThan(Date.now());
  });

  it('ganar defendiendo no da puesto', async () => {
    const yo = await crear('atacante', FLOJO);
    const muro = await crear('muro', FUERTE);
    await pelear(yo, muro.slug);

    const r = await rankings(muro.browser);
    expect(tramo(r, 'bajo').filas).toEqual([]);
    expect(r.mios[0]).toMatchObject({ slug: muro.slug, rank: null, wins: 0, losses: 0 });

    const arena = await yo.browser.call('GET', `/api/brutes/${yo.slug}/opponents`);
    expect(arena.body.opponents).toEqual([
      expect.objectContaining({ slug: muro.slug, puestoHoy: null }),
    ]);
  });

  it('los de otro dia no cuentan', async () => {
    const yo = await crear('ayer', FUERTE);
    const rival = await crear('ayerrival', FLOJO);
    const id = await pelear(yo, rival.slug);
    const createdAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await prisma.fight.update({ where: { id }, data: { createdAt } });
    expect(tramo(await rankings(), 'bajo')).toMatchObject({ participantes: 0, filas: [] });
  });

  it('los de nivel 9 van en la suya, y mios trae tambien a los que no han peleado', async () => {
    const grande = await crear('grande', { ...FUERTE, level: 9 });
    const quieto = await crear('quieto', {}, grande.browser);
    const rival = await crear('otro', { ...FLOJO, level: 9 });
    await pelear(grande, rival.slug);

    const r = await rankings(grande.browser);
    expect(tramo(r, 'alto').filas.map((f) => f.slug)).toEqual([grande.slug]);
    expect(r.mios).toEqual([
      expect.objectContaining({ slug: grande.slug, tramo: 'alto', rank: 1 }),
      expect.objectContaining({
        slug: quieto.slug,
        tramo: 'bajo',
        rank: null,
        wins: 0,
        losses: 0,
        faltan: 1,
        quedan: 7,
        gratis: true,
      }),
    ]);
  });

  it('al subir al nivel 9 pasa a la otra tabla con sus victorias', async () => {
    const yo = await crear('sube', { ...FUERTE, level: 8 });
    const rival = await crear('saco', { ...FLOJO, level: 8 });
    await pelear(yo, rival.slug);
    expect(tramo(await rankings(), 'bajo').filas.map((f) => f.slug)).toEqual([yo.slug]);

    await prisma.brute.update({ where: { slug: yo.slug }, data: { level: 9 } });
    const r = await rankings(yo.browser);
    expect(tramo(r, 'bajo')).toMatchObject({ participantes: 0, filas: [] });
    expect(tramo(r, 'alto').filas).toEqual([
      expect.objectContaining({ slug: yo.slug, rank: 1, wins: 1 }),
    ]);
    expect(r.mios).toEqual([
      expect.objectContaining({ slug: yo.slug, tramo: 'alto', rank: 1, quedan: 6 }),
    ]);
  });

  it('sin cookie no hay mios ni se crea guardian', async () => {
    expect((await rankings()).mios).toEqual([]);
    expect(await prisma.keeper.count()).toBe(0);
  });
});

describe('quien va por delante', () => {
  async function recomendados(yo: Jugador) {
    const res = await yo.browser.call('GET', `/api/brutes/${yo.slug}/recomendadas?excluir=`);
    expect(res.status).toBe(200);
    return res.body.recomendadas as {
      motivo: string;
      puesto: number | null;
      rival: { slug: string };
    }[];
  }

  it('se recomienda a uno de mi tabla, al de la otra solo si tiene precio', async () => {
    const yo = await crear('ocho', { level: 8 });
    const vecino = await crear('vecino', { ...FUERTE, level: 9 });
    const saco = await crear('saco', { ...FLOJO, level: 9 });
    await pelear(vecino, saco.slug);
    // Que la gratis no sea el vecino: no saldria por su puesto y no se probaria nada.
    const { id } = await prisma.brute.findUniqueOrThrow({ where: { slug: saco.slug } });
    await prisma.brute.update({
      where: { slug: yo.slug },
      data: { rivalDiaId: id, rivalDia: gameDay() },
    });
    expect((await recomendados(yo)).filter((r) => r.motivo === 'puesto')).toEqual([]);

    const mio = await crear('demitabla', { ...FUERTE, level: 7 });
    const bot = await crear('saquito', { ...FLOJO, level: 7, isBot: true, keeperId: null });
    await pelear(mio, bot.slug);
    const salen = await recomendados(yo);
    const suya = salen.find((r) => r.rival.slug === mio.slug);
    expect(suya).toMatchObject({ motivo: 'puesto', puesto: 1 });
  });

  it('la gratis no toca contra uno ya vencido hoy, que no sumaria, salvo que no haya otro', async () => {
    const yo = await crear('ganador', FUERTE);
    const vencidos = [await crear('va', FLOJO), await crear('vb', FLOJO)];
    for (const v of vencidos) await pelear(yo, v.slug);
    await prisma.levelUpChoice.deleteMany();
    const gratis = async () => {
      await prisma.brute.update({ where: { slug: yo.slug }, data: { rivalDia: null } });
      return (await recomendados(yo)).find((r) => r.motivo === 'gratis')?.rival.slug;
    };
    expect(vencidos.map((v) => v.slug)).toContain(await gratis());
    // De otro nivel que los demas: se prefiere igual a repetir.
    const nuevo = await crear('nuevo', { ...FLOJO, level: 3 });
    expect(await gratis()).toBe(nuevo.slug);
  });

  it('la arena dice el puesto de cada rival en su propia tabla', async () => {
    const yo = await crear('mirón', { level: 8 });
    const vecino = await crear('vecino', { ...FUERTE, level: 9 });
    const saco = await crear('saco', { ...FLOJO, level: 9 });
    await pelear(vecino, saco.slug);
    const arena = await yo.browser.call('GET', `/api/brutes/${yo.slug}/opponents`);
    const puestos = Object.fromEntries(
      arena.body.opponents.map((o: { slug: string; puestoHoy: number | null }) => [
        o.slug,
        o.puestoHoy,
      ]),
    );
    expect(puestos).toEqual({ [vecino.slug]: 1, [saco.slug]: null });
  });
});

describe('GET /api/ranking/hoy', () => {
  const hoy = async (browser = new Browser(app)) => {
    const res = await browser.call('GET', '/api/ranking/hoy');
    expect(res.status).toBe(200);
    return rankingHoySchema.parse(res.body);
  };

  it('cuenta ataques, defensas y repetidas; sin bots ni quien no ha ganado', async () => {
    const muro = await crear('muro', { ...FUERTE, level: 8 });
    const flojo = await crear('flojo', { ...FLOJO, level: 8 });
    const bot = await crear('bot', { ...FUERTE, level: 8, isBot: true, keeperId: null });
    await pelear(flojo, muro.slug);
    await pelear(flojo, muro.slug);
    await pelear(flojo, bot.slug);
    await pelear(muro, flojo.slug);
    await pelear(muro, flojo.slug);

    const r = await hoy(flojo.browser);
    expect(r.brutes).toEqual([
      expect.objectContaining({ rank: 1, slug: muro.slug, wins: 4, losses: 0 }),
    ]);
    expect(r).toMatchObject({ total: 1, mio: null });
    expect((await hoy(muro.browser)).mio).toMatchObject({ slug: muro.slug, rank: 1 });
  });

  it('las de ayer no cuentan, y a igualdad de victorias va antes quien perdió menos', async () => {
    const uno = await crear('uno', { ...FUERTE, level: 8 });
    const dos = await crear('dos', { ...FUERTE, level: 8 });
    const flojo = await crear('flojo', { ...FLOJO, level: 8 });
    const vieja = await pelear(dos, flojo.slug);
    await prisma.fight.update({
      where: { id: vieja },
      data: { createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    });
    await pelear(uno, flojo.slug);
    await pelear(dos, flojo.slug);
    const { id } = await prisma.brute.findUniqueOrThrow({ where: { slug: flojo.slug } });
    const otra = await pelear(uno, flojo.slug);
    await prisma.fight.update({ where: { id: otra }, data: { winnerId: id } });

    expect((await hoy()).brutes.map((b) => [b.slug, b.wins, b.losses])).toEqual([
      [dos.slug, 1, 0],
      [uno.slug, 1, 1],
      [flojo.slug, 1, 2],
    ]);
  });

  it('el mío, con su puesto, aunque no quepa en la tabla', async () => {
    const yo = await crear('yo', { ...FUERTE, level: 8 });
    const flojo = await crear('flojo', { ...FLOJO, level: 8 });
    const pelea = await pelear(yo, flojo.slug);
    // Por delante, tantos como caben, con dos ganadas cada uno.
    const ids = Array.from({ length: RANKING_HOY_MAX }, (_, i) => `delante-${i}`);
    for (const id of ids)
      await prisma.brute.create({
        data: {
          ...(await prisma.brute.findUniqueOrThrow({ where: { slug: flojo.slug } })),
          id,
          name: id,
          slug: id,
          keeperId: null,
          claimTokenHash: null,
        } as never,
      });
    const { id: _, ...fila } = await prisma.fight.findUniqueOrThrow({ where: { id: pelea } });
    await prisma.fight.createMany({
      data: ids.flatMap((id) =>
        [1, 2].map(() => ({ ...fila, bruteAId: id, winnerId: id })),
      ) as never,
    });

    const r = await hoy(yo.browser);
    expect(r.brutes).toHaveLength(RANKING_HOY_MAX);
    expect(r.total).toBe(RANKING_HOY_MAX + 1);
    expect(r.mio).toMatchObject({ slug: yo.slug, rank: RANKING_HOY_MAX + 1 });
  });
});

describe('GET /api/ranking/buscados', () => {
  const buscados = async (browser = new Browser(app)) => {
    const res = await browser.call('GET', '/api/ranking/buscados');
    expect(res.status).toBe(200);
    return buscadosSchema.parse(res.body);
  };

  it('mandan los rivales distintos, no las veces; sin bots ni lo de ayer', async () => {
    const [ana, beto] = [
      await crear('ana', { ...FUERTE, level: 8 }),
      await crear('beto', { ...FLOJO, level: 8 }),
    ];
    const [uno, dos] = [
      await crear('uno', { ...FLOJO, level: 8 }),
      await crear('dos', { ...FLOJO, level: 8 }),
    ];
    const bot = await crear('bot', { ...FLOJO, level: 8, isBot: true, keeperId: null });
    // A Ana, dos personas; a Beto, tres veces la misma.
    await pelear(uno, ana.slug);
    await pelear(dos, ana.slug);
    for (let i = 0; i < 3; i++) await pelear(ana, beto.slug);
    await pelear(ana, bot.slug);
    const vieja = await pelear(dos, uno.slug);
    await prisma.fight.update({
      where: { id: vieja },
      data: { createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    });

    const r = await buscados(beto.browser);
    expect(r.brutes.map((b) => [b.slug, b.rivales, b.wins, b.losses])).toEqual([
      [ana.slug, 2, 2, 0],
      [beto.slug, 1, 0, 3],
    ]);
    expect(r).toMatchObject({ total: 2, mio: { slug: beto.slug, rank: 2 } });
    expect((await buscados(uno.browser)).mio).toBeNull();
  });
});

describe('GET /api/ranking/defensas', () => {
  const defensas = async (browser = new Browser(app)) => {
    const res = await browser.call('GET', '/api/ranking/defensas');
    expect(res.status).toBe(200);
    return defensasSchema.parse(res.body);
  };

  it('sale desde tres seguidas; perder atacando no la corta y perder defendiendo sí', async () => {
    const muro = await crear('muro', { ...FUERTE, level: 8 });
    const flojo = await crear('flojo', { ...FLOJO, level: 8 });
    await pelear(flojo, muro.slug);
    await pelear(flojo, muro.slug);
    expect(await defensas(muro.browser)).toEqual({ brutes: [], total: 0, mio: null });
    await pelear(flojo, muro.slug);

    // Ataca y pierde: sigue en tres.
    await prisma.brute.update({ where: { slug: muro.slug }, data: FLOJO });
    await prisma.brute.update({ where: { slug: flojo.slug }, data: FUERTE });
    await pelear(muro, flojo.slug);
    const r = await defensas(muro.browser);
    expect(r.brutes).toEqual([expect.objectContaining({ rank: 1, slug: muro.slug, defensas: 3 })]);
    expect(r.mio).toMatchObject({ slug: muro.slug });

    await pelear(flojo, muro.slug);
    expect((await defensas()).total).toBe(0);
  });

  it('si nadie lo ataca en una semana, sale', async () => {
    const muro = await crear('muro', { ...FUERTE, level: 8 });
    const flojo = await crear('flojo', { ...FLOJO, level: 8 });
    const id = await pelear(flojo, muro.slug);
    await prisma.brute.update({ where: { slug: muro.slug }, data: { defensas: 5 } });
    await prisma.fight.update({ where: { id }, data: { createdAt: haceDias(6.9) } });
    expect((await defensas()).total).toBe(1);
    await prisma.fight.update({ where: { id }, data: { createdAt: haceDias(7.1) } });
    // Que ataque el no cuenta: lo que se mide es defenderse.
    await pelear(muro, flojo.slug);
    expect((await defensas()).total).toBe(0);
  });
});

describe('GET /api/ranking/temidos', () => {
  const temidos = async (browser = new Browser(app)) => {
    const res = await browser.call('GET', '/api/ranking/temidos');
    expect(res.status).toBe(200);
    return temidosSchema.parse(res.body);
  };

  it('por porcentaje, desde 50 peleas, y solo quien sigue atacando', async () => {
    const saco = await crear('saco', { ...FLOJO, level: 8, wins: 0, losses: 200 });
    // Lo que tendran tras ganar la pelea de abajo.
    const con = async (nombre: string, wins: number, losses: number, datos: object = {}) => {
      const j = await crear(nombre, { ...FUERTE, level: 8 });
      const id = await pelear(j, saco.slug);
      await prisma.brute.update({ where: { slug: j.slug }, data: { wins, losses, ...datos } });
      return { ...j, id };
    };
    const muchas = await con('muchas', 120, 80);
    const mejor = await con('mejor', 35, 15);
    await con('pocas', 49, 0);
    await con('bot', 60, 0, { isBot: true });
    const quieto = await con('quieto', 90, 10);
    await prisma.fight.update({ where: { id: quieto.id }, data: { createdAt: haceDias(7.1) } });

    const r = await temidos(muchas.browser);
    expect(r.brutes.map((b) => b.slug)).toEqual([mejor.slug, muchas.slug]);
    expect(r.total).toBe(2);
    expect(r.mio).toMatchObject({ slug: muchas.slug, rank: 2, wins: 120, losses: 80 });
    expect((await temidos(quieto.browser)).mio).toBeNull();
  });
});

describe('GET /api/ranking/altos', () => {
  const altos = async (browser = new Browser(app)) => {
    const res = await browser.call('GET', '/api/ranking/altos');
    expect(res.status).toBe(200);
    return altosSchema.parse(res.body);
  };

  it('sin nadie, sin peldanos', async () => {
    expect(await altos()).toEqual({ peldanos: [], mio: null });
  });

  it('los cinco niveles mas altos con gente y, en cada uno, primero el mas nuevo', async () => {
    const viejo = await crear('viejo', { level: 15, createdAt: new Date('2026-12-01T15:00:00Z') });
    // Aun es dia 9 en Chile.
    const nuevo = await crear('nuevo', { level: 15, createdAt: new Date('2026-12-10T01:00:00Z') });
    for (const level of [13, 12, 10, 9]) await crear(`n${level}`, { level });
    const fuera = await crear('fuera', { level: 7 });
    await crear('bot', { level: 20, isBot: true });

    const r = await altos(fuera.browser);
    expect(r.peldanos.map((p) => p.level)).toEqual([15, 13, 12, 10, 9]);
    expect(r.peldanos[0]).toMatchObject({
      total: 2,
      brutes: [{ slug: nuevo.slug, creado: '2026-12-09' }, { slug: viejo.slug }],
    });
    expect(r.mio).toMatchObject({ slug: fuera.slug, level: 7, faltan: 2 });
    expect((await altos(viejo.browser)).mio).toMatchObject({ slug: viejo.slug, faltan: 0 });
  });

  it('un peldano lleno dice cuantos son', async () => {
    const { slug } = await crear('uno', { level: 4 });
    const { appearance } = await prisma.brute.findUniqueOrThrow({ where: { slug } });
    await prisma.brute.createMany({
      data: Array.from({ length: PELDANO_MAX }, (_, i) => ({
        ...FLOJO,
        name: `Copia ${i}`,
        slug: `copia-${i}`,
        level: 4,
        appearance: appearance as object,
      })),
    });
    const [peldano] = (await altos()).peldanos;
    expect(peldano?.total).toBe(PELDANO_MAX + 1);
    expect(peldano?.brutes).toHaveLength(PELDANO_MAX);
  });
});
