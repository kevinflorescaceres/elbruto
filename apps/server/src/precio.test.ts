/** El precio de una pelea: ganarle a uno del podio de hoy o de ayer suma dos puntos mas. */
import type { FastifyInstance } from 'fastify';
import {
  bruteProfileSchema,
  opponentsSchema,
  rankingsSchema,
  recomendadasSchema,
  startFightResponse,
} from '@camorra/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildApp } from './app.js';
import { ayerDeJuego, gameDay, limitesDelDia, prisma } from './db.js';
import { olvidarPodio } from './podios.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

interface Peleon {
  id: string;
  slug: string;
  browser: Browser;
}

const FUERTE = { strength: 80, agility: 80, speed: 80, endurance: 80 };

async function crear(prefijo: string, datos: object = {}): Promise<Peleon> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefijo), gender: 'male' });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  const { id } = await prisma.brute.update({ where: { slug }, data: { level: 5, ...datos } });
  return { id, slug, browser };
}

let rivales: Peleon[] = [];

/** `n` ataques ya hechos, cada uno a un rival distinto de su nivel. */
async function ataca(peleon: Peleon, n: number, gana = true, cuando = new Date()): Promise<void> {
  await prisma.fight.createMany({
    data: rivales.slice(0, n).map((r) => ({
      bruteAId: peleon.id,
      bruteBId: r.id,
      winnerId: gana ? peleon.id : r.id,
      seed: 1,
      engineVersion: 1,
      snapshotA: { level: 5 },
      snapshotB: { level: 5 },
      log: [],
      createdAt: cuando,
    })),
  });
}

async function pelea(yo: Peleon, rival: Peleon) {
  const res = await yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, {
    opponentSlug: rival.slug,
  });
  expect(res.status).toBe(200);
  return startFightResponse.parse(res.body);
}

const guardada = (id: string) => prisma.fight.findUniqueOrThrow({ where: { id } });

/** Tres con puesto hoy, en este orden. */
async function podioDeHoy(primero: object = {}): Promise<[Peleon, Peleon, Peleon]> {
  const podio = [await crear('uno', primero), await crear('dos'), await crear('tres')] as const;
  await ataca(podio[0], 4);
  await ataca(podio[1], 3);
  await ataca(podio[2], 2);
  return [...podio];
}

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
  rivales = [];
  for (let i = 0; i < 6; i++) rivales.push(await crear('rival'));
});

describe('pelear contra alguien con precio', () => {
  it('ganarle al primero suma dos puntos, y la experiencia es la de siempre', async () => {
    const [primero] = await podioDeHoy();
    const yo = await crear('yo', FUERTE);
    const res = await pelea(yo, primero);
    expect(res).toMatchObject({ won: true, precio: 'primero', puntos: 5, xpGained: 3 });
    expect((await guardada(res.fightId)).precio).toBe('primero');
    expect((await prisma.brute.findUniqueOrThrow({ where: { id: yo.id } })).xp).toBe(3);
  });

  it('perdiendo se guarda igual, sin los dos puntos', async () => {
    const [primero] = await podioDeHoy(FUERTE);
    const res = await pelea(await crear('yo'), primero);
    expect(res).toMatchObject({ won: false, precio: 'primero', puntos: 2, xpGained: 2 });
    expect((await guardada(res.fightId)).precio).toBe('primero');
  });

  it('contra uno cualquiera, sin precio y con los puntos de la experiencia', async () => {
    const res = await pelea(await crear('yo', FUERTE), rivales[0]!);
    expect(res).toMatchObject({ precio: null, puntos: 3, xpGained: 3 });
    expect((await guardada(res.fightId)).precio).toBeNull();
  });

  it('la primera pelea del dia cierra el de ayer y ya ve su podio', async () => {
    const ayer = limitesDelDia(ayerDeJuego());
    const anteayer = gameDay(new Date(ayer.desde.getTime() - 3600_000));
    await prisma.diaCerrado.create({ data: { dia: anteayer } });
    const viejo = await crear('viejo');
    await ataca(viejo, 1, true, new Date(ayer.desde.getTime() + 12 * 3600_000));
    const res = await pelea(await crear('yo', FUERTE), viejo);
    expect(res).toMatchObject({ precio: 'ayer', puntos: 5 });
  });

  it('el septimo ataque da experiencia, pero ni precio ni puntos', async () => {
    const [primero] = await podioDeHoy();
    const yo = await crear('yo', FUERTE);
    await ataca(yo, 6, false);
    expect(await pelea(yo, primero)).toMatchObject({ precio: null, puntos: 0, xpGained: 3 });
  });

  /** Lanza las peticiones con la fila de `peleon` bloqueada y la suelta cuando ya han leido. */
  async function conLaFilaBloqueada<T>(
    peleon: Peleon,
    lanzar: () => Promise<T>,
    antesDeSoltar: () => void = () => undefined,
  ): Promise<T> {
    let enVuelo!: Promise<T>;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Brute" WHERE id = ${peleon.id} FOR UPDATE`;
      enVuelo = lanzar();
      await new Promise((r) => setTimeout(r, 400));
      antesDeSoltar();
    });
    return enVuelo;
  }

  it('dos peticiones a la vez contra el primero: un solo precio', async () => {
    const [primero] = await podioDeHoy();
    const yo = await crear('yo', FUERTE);
    const res = await conLaFilaBloqueada(yo, () =>
      Promise.all([pelea(yo, primero), pelea(yo, primero)]),
    );
    expect(res.map((r) => r.won)).toEqual([true, true]);
    expect(res.map((r) => r.puntos).sort()).toEqual([0, 5]);
    const precios = await prisma.fight.findMany({ where: { bruteAId: yo.id } });
    expect(precios.map((f) => f.precio).sort()).toEqual(['primero', null].sort());
    const ficha = await yo.browser.call('GET', `/api/brutes/${yo.slug}`);
    expect(ficha.body.vecesPrimero).toBe(1);
  });

  it('si cambia el dia mientras espera, no pelea con el podio del dia anterior', async () => {
    const [primero] = await podioDeHoy();
    const yo = await crear('yo', FUERTE);
    const { hasta } = limitesDelDia(gameDay());
    await prisma.fight.updateMany({ data: { createdAt: new Date(hasta.getTime() - 3600_000) } });
    vi.useFakeTimers({ toFake: ['Date'], now: hasta.getTime() - 1000 });
    try {
      const res = await conLaFilaBloqueada(
        yo,
        () =>
          yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, { opponentSlug: primero.slug }),
        () => vi.setSystemTime(hasta.getTime() + 1000),
      );
      expect(res.status).toBe(409);
      expect(await prisma.fight.count({ where: { bruteAId: yo.id } })).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('el precio en las pantallas', () => {
  const pedir = async (yo: Peleon, ruta: string): Promise<unknown> => {
    const res = await yo.browser.call('GET', ruta);
    expect(res.status).toBe(200);
    return res.body;
  };
  const arena = async (yo: Peleon) =>
    opponentsSchema.parse(await pedir(yo, `/api/brutes/${yo.slug}/opponents`)).opponents;
  /** Solo quedan a tiro los que interesan: la arena ensena seis al azar. */
  const alejar = (quienes: Peleon[]) =>
    prisma.brute.updateMany({
      where: { id: { in: quienes.map((r) => r.id) } },
      data: { level: 20 },
    });

  it('la tabla va por puntos y marca a quien bajo al primero', async () => {
    const [primero, segundo] = await podioDeHoy();
    const yo = await crear('yo', FUERTE);
    await pelea(yo, primero);
    const { tramos, mios } = rankingsSchema.parse(await pedir(yo, '/api/rankings'));
    expect(tramos[0]?.filas.map((f) => [f.slug, f.puntos, f.bajoAlPrimero])).toEqual([
      [primero.slug, 12, false],
      [segundo.slug, 9, false],
      [expect.any(String), 6, false],
      [yo.slug, 5, true],
    ]);
    // El tercero lleva 6 y yo 5.
    expect(mios[0]).toMatchObject({ puntos: 5, faltan: 2, bajoAlPrimero: true });
  });

  it('la arena lo ensena hasta que le ganas', async () => {
    const [primero, segundo] = await podioDeHoy();
    await alejar(rivales);
    const yo = await crear('yo', FUERTE);
    const precios = async () => new Map((await arena(yo)).map((o) => [o.slug, o.precio]));
    expect((await precios()).get(primero.slug)).toBe('primero');
    await pelea(yo, primero);
    expect((await precios()).get(primero.slug)).toBeNull();
    expect((await precios()).get(segundo.slug)).toBe('podio');
  });

  it('con los ataques gastados, la arena solo lo ensena en la gratis', async () => {
    const [primero, segundo] = await podioDeHoy();
    const yo = await crear('yo', { rivalDia: gameDay(), rivalDiaId: primero.id });
    await ataca(yo, 6, false);
    await alejar(rivales);
    const precios = new Map((await arena(yo)).map((o) => [o.slug, o.precio]));
    expect(precios.get(primero.slug)).toBe('primero');
    expect(precios.get(segundo.slug)).toBeNull();
  });

  it('se recomienda antes que al mas cercano, y la gratis tambien lo lleva', async () => {
    const [primero, segundo] = await podioDeHoy();
    const yo = await crear('yo', { rivalDia: gameDay(), rivalDiaId: segundo.id });
    const { recomendadas } = recomendadasSchema.parse(
      await pedir(yo, `/api/brutes/${yo.slug}/recomendadas?excluir=`),
    );
    expect(recomendadas.map((r) => [r.rival.slug, r.motivo, r.puesto, r.precio])).toEqual([
      [segundo.slug, 'gratis', null, 'podio'],
      [primero.slug, 'puesto', 1, 'primero'],
    ]);
  });

  it('uno del podio de ayer que hoy no ha peleado se recomienda sin puesto', async () => {
    await prisma.diaCerrado.create({ data: { dia: ayerDeJuego() } });
    const viejo = await crear('viejo');
    await prisma.podio.create({
      data: { dia: ayerDeJuego(), tramo: 'bajo', puesto: 1, bruteId: viejo.id },
    });
    const yo = await crear('yo', { rivalDia: gameDay(), rivalDiaId: rivales[0]!.id });
    const { recomendadas } = recomendadasSchema.parse(
      await pedir(yo, `/api/brutes/${yo.slug}/recomendadas?excluir=`),
    );
    expect(recomendadas[1]).toMatchObject({
      motivo: 'puesto',
      puesto: null,
      precio: 'ayer',
      rival: { slug: viejo.slug },
    });
  });

  it('la ficha cuenta las veces que bajo al primero, solo atacando y ganando', async () => {
    const yo = await crear('yo');
    const [a, b] = [rivales[0]!, rivales[1]!];
    const fila = (de: Peleon, contra: Peleon, gana: Peleon, precio: string | null) => ({
      bruteAId: de.id,
      bruteBId: contra.id,
      winnerId: gana.id,
      seed: 1,
      engineVersion: 1,
      snapshotA: { level: 5 },
      snapshotB: { level: 5 },
      log: [],
      precio,
    });
    await prisma.fight.createMany({
      data: [
        fila(yo, a, yo, 'primero'),
        fila(yo, b, yo, 'primero'),
        fila(yo, a, a, 'primero'),
        fila(yo, a, yo, 'podio'),
        fila(a, yo, yo, 'primero'),
      ],
    });
    const { vecesPrimero } = bruteProfileSchema.parse(await pedir(yo, `/api/brutes/${yo.slug}`));
    expect(vecesPrimero).toBe(2);
  });

  it('la web anterior sigue entendiendo las respuestas', async () => {
    // Copias de los esquemas de antes de los puntos, en lo que toca a estas pantallas.
    const cinta = z.enum(['oro', 'plata', 'bronce']).nullable();
    const puesto = z.number().int().positive().nullable();
    const n = z.number().int().nonnegative();
    const fila = z.object({ rank: puesto, slug: z.string(), wins: n, losses: n, cinta });
    const mia = fila.extend({ faltan: n.nullable(), quedan: n, gratis: z.boolean() });
    const antes = {
      rankings: z.object({
        tramos: z.array(z.object({ participantes: n, filas: z.array(fila) })),
        mios: z.array(mia),
      }),
      opponents: z.object({
        opponents: z.array(z.object({ slug: z.string(), cinta, puestoHoy: puesto })),
      }),
      recomendadas: z.object({
        recomendadas: z
          .array(
            z.object({
              motivo: z.enum(['gratis', 'revancha', 'puesto']),
              rival: z.object({ slug: z.string(), cinta }),
              puesto,
            }),
          )
          .max(3),
      }),
    };
    await podioDeHoy();
    const yo = await crear('yo');
    antes.rankings.parse(await pedir(yo, '/api/rankings'));
    antes.opponents.parse(await pedir(yo, `/api/brutes/${yo.slug}/opponents`));
    antes.recomendadas.parse(await pedir(yo, `/api/brutes/${yo.slug}/recomendadas?excluir=`));
  });
});
