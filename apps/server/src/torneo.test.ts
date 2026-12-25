/** El torneo diario: se resuelve a medianoche, se ensena por rondas y se inscribe. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { campoDeApariencia, jugarTorneo, slugify } from '@camorra/engine';
import { torneoReplaySchema, torneoSchema, type BruteProfile, type Torneo } from '@camorra/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { borrar, SLUG_BORRADO } from './borrar.js';
import { asJson, prisma, toEngineBrute } from './db.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';
import {
  campeonActual,
  cerrarTorneos,
  copasDe,
  inicioDeRonda,
  leerTorneo,
  peleaVisible,
} from './torneo.js';
import { inscribir } from './torneoRutas.js';

let app: FastifyInstance;

const HOY = '2026-07-15';
const MANANA = '2026-07-16';
/** Hora de Chile; en julio son cuatro menos que UTC. */
const a = (hora: string, dia = HOY) => new Date(`${dia}T${hora}-04:00`);

interface Peleon {
  id: string;
  slug: string;
  name: string;
  keeperId: string;
  browser: Browser;
}

async function crear(prefijo = 'p', browser = new Browser(app)): Promise<Peleon> {
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefijo), gender: 'male' });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  const { id, name, keeperId } = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  return { id, slug, name, keeperId: keeperId!, browser };
}

async function crearVarios(n: number): Promise<Peleon[]> {
  const peleones: Peleon[] = [];
  for (let i = 0; i < n; i++) peleones.push(await crear());
  return peleones;
}

const apuntar = (dia: string, peleones: readonly Peleon[]) =>
  prisma.torneoInscripcion.createMany({ data: peleones.map((p) => ({ dia, bruteId: p.id })) });

const inscritosEn = async (dia: string) =>
  (await prisma.torneoInscripcion.findMany({ where: { dia } })).map((i) => i.bruteId).sort();

const peleasDe = (dia = HOY) =>
  prisma.torneoPelea.findMany({ where: { dia }, orderBy: [{ ronda: 'asc' }, { puesto: 'asc' }] });

const ids = (peleones: readonly Peleon[]) => peleones.map((p) => p.id).sort();

/** El reloj de las rutas. Solo `Date`: los temporizadores de la base siguen vivos. */
const ponerReloj = (cuando: Date) => vi.useFakeTimers({ toFake: ['Date'], now: cuando });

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
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('la final es a las 21:00 de Chile y las rondas van hacia atras', () => {
  expect(inicioDeRonda(HOY, 3, 3)).toEqual(a('21:00:00'));
  expect(inicioDeRonda(HOY, 1, 3)).toEqual(a('19:00:00'));
  // En verano son tres menos que UTC.
  expect(inicioDeRonda('2026-01-15', 3, 3)).toEqual(new Date('2026-01-15T21:00:00-03:00'));
});

describe('cerrar', () => {
  it('con 4 inscritos: dos rondas y tres peleas, cada una con su hora', async () => {
    await apuntar(HOY, await crearVarios(4));
    await cerrarTorneos(a('00:00:00'));
    expect(await prisma.torneo.findMany()).toEqual([
      expect.objectContaining({ dia: HOY, rondas: 2, rondasAvisadas: 0 }),
    ]);
    const peleas = await peleasDe();
    expect(peleas.map((p) => [p.ronda, p.puesto, p.visibleDesde, p.esFinal])).toEqual([
      [1, 0, a('20:00:00'), false],
      [1, 1, a('20:00:00'), false],
      [2, 0, a('21:00:00'), true],
    ]);
    for (const p of peleas) expect(p.seed !== null && p.log !== null).toBe(true);
  });

  it('la semilla del torneo da el sorteo, pero no las de las peleas', async () => {
    const cuatro = await crearVarios(4);
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    const { seed } = await prisma.torneo.findUniqueOrThrow({ where: { dia: HOY } });
    const filas = await prisma.brute.findMany();
    const repetido = jugarTorneo(
      filas.map((f) => ({ id: f.id, dueno: f.keeperId!, brute: toEngineBrute(f) })),
      seed,
    );
    const guardadas = await peleasDe();
    const primera = guardadas.slice(0, 2);
    expect(primera.map((p) => [p.bruteAId, p.bruteBId])).toEqual(
      repetido.slice(0, 2).map((p) => [p.a.id, p.b!.id]),
    );
    const delRng = new Set(repetido.map((p) => p.seed));
    for (const p of guardadas) expect(delRng.has(p.seed)).toBe(false);
  });

  it('del dia cerrado no quedan inscripciones, ni de quien no cupo', async () => {
    const yo = new Browser(app);
    const mios = [await crear('m', yo), await crear('m', yo), await crear('m', yo)];
    const manana = await crear();
    await apuntar(HOY, [...mios, ...(await crearVarios(3))]);
    await apuntar(MANANA, [manana]);
    await cerrarTorneos(a('00:00:00'));
    expect(await inscritosEn(HOY)).toEqual([]);
    expect(await inscritosEn(MANANA)).toEqual([manana.id]);
  });

  it('el torneo de manana no se toca hasta la medianoche', async () => {
    await apuntar(MANANA, await crearVarios(4));
    await cerrarTorneos(a('23:59:59'));
    expect(await prisma.torneo.count()).toBe(0);
    await cerrarTorneos(a('00:00:00', MANANA));
    expect(await prisma.torneo.count()).toBe(1);
  });

  it('con 3 no hay torneo y pasan al dia siguiente', async () => {
    const tres = await crearVarios(3);
    await apuntar(HOY, tres);
    await cerrarTorneos(a('00:00:00'));
    expect(await prisma.torneo.findMany()).toEqual([
      expect.objectContaining({ dia: HOY, rondas: 0 }),
    ]);
    expect(await prisma.torneoPelea.count()).toBe(0);
    expect(await inscritosEn(HOY)).toEqual([]);
    expect(await inscritosEn(MANANA)).toEqual(ids(tres));
    expect((await leerTorneo(a('12:00:00'), null)).hoy).toBeNull();
  });

  it('si nadie entra en tres dias, acaban en manana y no en un dia pasado', async () => {
    const tres = await crearVarios(3);
    await apuntar(HOY, tres);
    await cerrarTorneos(a('12:00:00', '2026-07-17'));
    expect((await prisma.torneo.findMany({ orderBy: { dia: 'asc' } })).map((t) => t.dia)).toEqual([
      HOY,
      MANANA,
      '2026-07-17',
    ]);
    expect(await inscritosEn('2026-07-18')).toEqual(ids(tres));
    expect(await prisma.torneoInscripcion.count()).toBe(3);
  });

  it('los que pasan se suman a los del dia siguiente, sin repetir ni pasar de dos por persona', async () => {
    const yo = new Browser(app);
    const [m1, m2, m3] = [await crear('m', yo), await crear('m', yo), await crear('m', yo)];
    const otro = await crear();
    // Para hoy, dos mios y otro; para manana ya tenia uno de esos y un tercero.
    await apuntar(HOY, [m1, m2, otro]);
    await apuntar(MANANA, [m1, m3]);
    await cerrarTorneos(a('00:00:00'));
    expect(await inscritosEn(MANANA)).toEqual(ids([m1, m3, otro]));
  });

  it('si dos cuentas se juntan, juegan dos de los suyos', async () => {
    const yo = new Browser(app);
    const mios = [await crear('m', yo), await crear('m', yo), await crear('m', yo)];
    const otros = await crearVarios(3);
    await apuntar(HOY, [...mios, ...otros]);
    await cerrarTorneos(a('00:00:00'));
    const primera = (await peleasDe()).filter((p) => p.ronda === 1);
    const juegan = primera.flatMap((p) => [p.bruteAId, p.bruteBId]).filter((id) => id !== null);
    expect(juegan).toHaveLength(5);
    expect(juegan.filter((id) => mios.some((m) => m.id === id))).toHaveLength(2);
  });

  it('un peleon que se quedo sin guardian juega igual', async () => {
    const cuatro = await crearVarios(4);
    await apuntar(HOY, cuatro);
    // Se borro su cuenta. A los que pasan a bots, `botificar` los quita antes.
    await prisma.keeper.deleteMany();
    await cerrarTorneos(a('00:00:00'));
    expect(await peleasDe()).toHaveLength(3);
  });

  it('varios a la vez lo cierran una sola vez', async () => {
    await apuntar(HOY, await crearVarios(5));
    await Promise.all(Array.from({ length: 5 }, () => cerrarTorneos(a('00:00:00'))));
    expect(await prisma.torneo.count()).toBe(1);
    // Cinco inscritos: cuatro cruces de primera (tres directos), dos semifinales y la final.
    expect(await peleasDe()).toHaveLength(7);
    expect(await prisma.torneoInscripcion.count()).toBe(0);
  });

  it('varios a la vez pasan las inscripciones una sola vez', async () => {
    const tres = await crearVarios(3);
    await apuntar(HOY, tres);
    await Promise.all(Array.from({ length: 5 }, () => cerrarTorneos(a('00:00:00'))));
    expect(await prisma.torneo.count()).toBe(1);
    expect(await inscritosEn(MANANA)).toEqual(ids(tres));
  });

  it('quien se inscribe justo al cerrar juega o se entera, nunca queda en el aire', async () => {
    for (const dia of ['2026-07-15', '2026-07-16', '2026-07-17', '2026-07-18']) {
      const cinco = await crearVarios(5);
      const tarde = cinco[4]!;
      await apuntar(dia, cinco.slice(0, 4));
      const [entro] = await Promise.all([
        // La peticion llego antes de medianoche.
        inscribir(tarde.id, tarde.keeperId, dia, new Date(a('00:00:00', dia).getTime() - 1)).then(
          () => true,
          (error: { status?: number }) => {
            expect(error.status).toBe(409);
            return false;
          },
        ),
        cerrarTorneos(a('00:00:00', dia)),
      ]);
      const juega = (await peleasDe(dia)).some((p) => [p.bruteAId, p.bruteBId].includes(tarde.id));
      expect(juega).toBe(entro);
      expect(await inscritosEn(dia)).toEqual([]);
    }
  });

  it('con mejora pendiente entra igual, y subir de nivel despues no cambia su copia', async () => {
    const cuatro = await crearVarios(4);
    const uno = cuatro[0]!;
    await prisma.levelUpChoice.create({ data: { bruteId: uno.id, level: 2, options: [] } });
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    await prisma.brute.update({ where: { id: uno.id }, data: { level: 9, strength: 50 } });
    await cerrarTorneos(a('01:00:00'));
    const suya = (await peleasDe()).find((p) => [p.bruteAId, p.bruteBId].includes(uno.id))!;
    expect(suya.bruteAId === uno.id ? suya.snapshotA : suya.snapshotB).toMatchObject({ level: 1 });
    const { hoy } = await leerTorneo(a('12:00:00'), null);
    expect(hoy!.cruces[0]!.a!.level).toBe(1);
  });

  it('no toca el record, la experiencia ni las peleas del dia', async () => {
    await apuntar(HOY, await crearVarios(4));
    const filas = () => prisma.brute.findMany({ orderBy: { id: 'asc' } });
    const antes = await filas();
    await cerrarTorneos(a('00:00:00'));
    expect(await filas()).toEqual(antes);
    expect(await prisma.fight.count()).toBe(0);
  });
});

describe('leer', () => {
  /** Las 4 inscripciones de hoy, ya resueltas. */
  async function torneoDe4(): Promise<Peleon[]> {
    const cuatro = await crearVarios(4);
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    return cuatro;
  }
  const leer = async (cuando: Date): Promise<NonNullable<Torneo['hoy']>> =>
    torneoSchema.parse(await leerTorneo(cuando, null)).hoy!;

  it('un segundo antes no dice nada; a su hora, lo de su ronda', async () => {
    await torneoDe4();
    const [p1, p2, final] = await peleasDe();
    const nadie = { id: null, a: null, b: null, gana: null, directo: false };
    const alguien = expect.objectContaining({ slug: expect.any(String) });

    const antes = await leer(a('19:59:59'));
    expect(antes).toMatchObject({ dia: HOY, rondas: 2 });
    expect(antes.proximaRonda).toBe(a('20:00:00').toISOString());
    expect(antes.cruces).toHaveLength(3);
    for (const c of antes.cruces.slice(0, 2)) {
      expect(c).toMatchObject({ id: null, gana: null, a: alguien, b: alguien });
    }
    expect(antes.cruces[2]).toEqual({
      ronda: 2,
      puesto: 0,
      empieza: a('21:00:00').toISOString(),
      ...nadie,
    });

    const semis = await leer(a('20:00:00'));
    expect(semis.proximaRonda).toBe(a('21:00:00').toISOString());
    expect(semis.cruces.map((c) => [c.id, c.gana])).toEqual([
      [p1!.id, p1!.gana],
      [p2!.id, p2!.gana],
      [null, null],
    ]);
    const [c1, c2, cFinal] = semis.cruces;
    expect(cFinal!.a).toEqual(c1!.gana === 'A' ? c1!.a : c1!.b);
    expect(cFinal!.b).toEqual(c2!.gana === 'A' ? c2!.a : c2!.b);

    const fin = await leer(a('21:00:00'));
    expect(fin.proximaRonda).toBeNull();
    expect(fin.cruces[2]).toMatchObject({ id: final!.id, gana: final!.gana });
  });

  it('lo futuro no cambia en nada la respuesta', async () => {
    await torneoDe4();
    const antes = await leerTorneo(a('19:59:59'), null);
    // Como si todo hubiera salido al reves: quien mira antes de hora no puede notarlo.
    const otro = await crear();
    const fila = await prisma.brute.findUniqueOrThrow({ where: { id: otro.id } });
    for (const p of await peleasDe()) {
      await prisma.torneoPelea.update({
        where: { id: p.id },
        data: {
          gana: p.gana === 'A' ? 'B' : 'A',
          seed: 7,
          log: [],
          ...(p.ronda === 2 ? { bruteAId: otro.id, snapshotA: asJson(fila) } : {}),
        },
      });
    }
    expect(await leerTorneo(a('19:59:59'), null)).toEqual(antes);
  });

  it('antes de la primera ronda, en la segunda solo se ve a quien paso directo', async () => {
    // Cinco inscritos: en una mitad se cruzan dos directos; en la otra, un directo espera rival.
    await apuntar(HOY, await crearVarios(5));
    await cerrarTorneos(a('00:00:00'));
    const { cruces } = await leer(a('18:59:59'));
    const directos = cruces.filter((c) => c.directo);
    expect(directos).toHaveLength(3);
    for (const c of directos) expect(c).toMatchObject({ ronda: 1, id: null, b: null });

    const [primera, semis] = [1, 2].map((r) => cruces.filter((c) => c.ronda === r));
    /** Del cruce que alimenta ese lado: el directo, o nadie si aun no se juega. */
    const pasa = (puesto: number) => (primera![puesto]!.directo ? primera![puesto]!.a : null);
    for (const c of semis!) {
      expect(c).toMatchObject({ id: null, gana: null, directo: false });
      expect([c.a, c.b]).toEqual([pasa(c.puesto * 2), pasa(c.puesto * 2 + 1)]);
    }
    const conocidos = semis!.map((c) => [c.a, c.b].filter((x) => x !== null).length);
    expect(conocidos.sort()).toEqual([1, 2]);
    // De ahi no se sigue: la final depende de una pelea.
    expect(cruces.at(-1)).toMatchObject({ ronda: 3, id: null, a: null, b: null, gana: null });
  });

  it('con pases directos, lo futuro tampoco cambia la respuesta', async () => {
    await apuntar(HOY, await crearVarios(5));
    await cerrarTorneos(a('00:00:00'));
    const antes = await leerTorneo(a('18:59:59'), null);
    const otro = await crear();
    const fila = await prisma.brute.findUniqueOrThrow({ where: { id: otro.id } });
    const suplente = { bruteAId: otro.id, bruteBId: otro.id };
    const copias = { snapshotA: asJson(fila), snapshotB: asJson(fila) };
    for (const p of (await peleasDe()).filter((x) => x.seed !== null)) {
      await prisma.torneoPelea.update({
        where: { id: p.id },
        data: {
          gana: p.gana === 'A' ? 'B' : 'A',
          seed: 7,
          log: [],
          ...(p.ronda > 1 ? { ...suplente, ...copias } : {}),
        },
      });
    }
    expect(await leerTorneo(a('18:59:59'), null)).toEqual(antes);
  });

  it('un pase directo no tiene pelea que ver', async () => {
    await apuntar(HOY, await crearVarios(5));
    await cerrarTorneos(a('00:00:00'));
    const despues = await leer(a('19:00:00'));
    for (const c of despues.cruces.filter((x) => x.directo)) expect(c.id).toBeNull();
    // A las 19:00 se sabe quien va en semifinales, no en la final.
    expect(despues.cruces.map((c) => c.a !== null)).toEqual([...Array(6).fill(true), false]);
    for (const p of (await peleasDe()).filter((x) => x.seed === null)) {
      expect(await peleaVisible(p.id, a('22:00:00'))).toBeNull();
    }
  });

  it('la repeticion antes de su hora responde como un id inventado', async () => {
    await torneoDe4();
    const [p1, , final] = await peleasDe();
    const web = new Browser(app);
    const ver = (id: string) => web.call('GET', `/api/torneo/peleas/${id}`);

    ponerReloj(a('19:59:59'));
    const inventado = await ver('noexiste');
    expect(inventado.status).toBe(404);
    expect(await ver(p1!.id)).toEqual(inventado);

    ponerReloj(a('20:00:00'));
    const res = await ver(p1!.id);
    expect(res.status).toBe(200);
    const replay = torneoReplaySchema.parse(res.body);
    expect(replay).toMatchObject({ id: p1!.id, dia: HOY, ronda: 1, rondas: 2, winner: p1!.gana });
    expect(replay.seed).toBe(p1!.seed);
    expect(await ver(final!.id)).toEqual(inventado);
  });

  it('un peleon borrado sigue con el nombre de su copia, y uno renombrado sale con el nuevo', async () => {
    await torneoDe4();
    const [p1] = await peleasDe();
    const borrado = await prisma.brute.delete({ where: { id: p1!.bruteAId! } });
    await prisma.brute.update({
      where: { id: p1!.bruteBId! },
      data: { name: 'Nombre Nuevo', slug: 'nombre-nuevo' },
    });
    const [cruce] = (await leer(a('20:00:00'))).cruces;
    expect(cruce).toMatchObject({
      a: { name: borrado.name, slug: borrado.slug },
      b: { name: 'Nombre Nuevo', slug: 'nombre-nuevo' },
      gana: p1!.gana,
    });
    ponerReloj(a('20:00:00'));
    const { body } = await new Browser(app).call('GET', `/api/torneo/peleas/${p1!.id}`);
    expect(body.snapshotA.name).toBe(borrado.name);
    expect(body.snapshotB).toMatchObject({ name: 'Nombre Nuevo', slug: 'nombre-nuevo' });
  });

  it('si el cierre falla se registra, y el torneo se lee igual', async () => {
    await torneoDe4();
    const falla = vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('caida'));
    ponerReloj(a('12:00:00'));
    const res = await new Browser(app).call('GET', '/api/torneo');
    expect(falla).toHaveBeenCalled();
    expect(res.status).toBe(200);
    expect(res.body.hoy.cruces).toHaveLength(3);
  });
});

describe('el campeon', () => {
  const ganadorDeLaFinal = async (dia: string) => {
    const final = (await peleasDe(dia)).find((p) => p.esFinal)!;
    const bruteId = (final.gana === 'A' ? final.bruteAId : final.bruteBId)!;
    return { bruteId, peleaId: final.id, dia };
  };

  it('es el de ayer hasta la final de hoy, y un dia sin torneo lo conserva', async () => {
    const cuatro = await crearVarios(4);
    await apuntar('2026-07-14', cuatro);
    await apuntar(HOY, cuatro);
    expect(await campeonActual(a('12:00:00'))).toBeNull();
    await cerrarTorneos(a('00:00:00'));
    const [ayer, hoy] = [await ganadorDeLaFinal('2026-07-14'), await ganadorDeLaFinal(HOY)];

    expect(await campeonActual(a('20:59:59'))).toEqual(ayer);
    expect(await copasDe(ayer.bruteId, a('20:59:59'))).toBe(1);
    expect(await copasDe(hoy.bruteId, a('20:59:59'))).toBe(hoy.bruteId === ayer.bruteId ? 1 : 0);
    expect(await campeonActual(a('21:00:00'))).toEqual(hoy);
    expect(await copasDe(hoy.bruteId, a('21:00:00'))).toBe(hoy.bruteId === ayer.bruteId ? 2 : 1);

    // Dos dias despues, sin torneos entre medio y con el nivel de ahora.
    await prisma.brute.update({ where: { id: hoy.bruteId }, data: { level: 7 } });
    const { slug } = cuatro.find((p) => p.id === hoy.bruteId)!;
    const leido = torneoSchema.parse(await leerTorneo(a('12:00:00', '2026-07-17'), null));
    expect(leido.hoy).toBeNull();
    expect(leido.campeon).toMatchObject({ slug, level: 7, peleaId: hoy.peleaId, dia: HOY });

    // Borrado, el puesto queda vacio: no lo hereda nadie.
    await prisma.brute.delete({ where: { id: hoy.bruteId } });
    expect((await leerTorneo(a('12:00:00', '2026-07-17'), null)).campeon).toBeNull();
  });
});

describe('inscribir', () => {
  beforeEach(() => {
    ponerReloj(a('12:00:00'));
  });
  const pedir = (p: Peleon, browser = p.browser, dia = MANANA) =>
    browser.call('POST', '/api/torneo/inscripcion', { slug: p.slug, dia });
  const quitar = (p: Peleon, dia = MANANA) =>
    p.browser.call('POST', '/api/torneo/inscripcion/quitar', { slug: p.slug, dia });

  it('inscribe, repetir no duplica, y se puede quitar', async () => {
    const yo = await crear();
    const uno = await pedir(yo);
    expect(uno.status).toBe(200);
    const leido = torneoSchema.parse(uno.body);
    expect(leido.manana).toMatchObject({
      dia: MANANA,
      cierraA: a('00:00:00', MANANA).toISOString(),
      minimo: 4,
      porPersona: 2,
      inscritos: [{ slug: yo.slug }],
    });
    expect(leido.mios).toEqual([expect.objectContaining({ slug: yo.slug, inscrito: true })]);
    expect((await pedir(yo)).status).toBe(200);
    expect(await inscritosEn(MANANA)).toEqual([yo.id]);

    const fuera = await quitar(yo);
    expect(fuera.status).toBe(200);
    expect(fuera.body.mios).toEqual([expect.objectContaining({ inscrito: false })]);
    expect((await quitar(yo)).status).toBe(200);
    expect(await inscritosEn(MANANA)).toEqual([]);
  });

  it('ni el de otro ni sin cookie', async () => {
    const [yo, otro] = [await crear(), await crear()];
    expect((await pedir(otro, yo.browser)).status).toBe(403);
    expect((await pedir(otro, new Browser(app))).status).toBe(403);
    await pedir(otro);
    const res = await yo.browser.call('POST', '/api/torneo/inscripcion/quitar', {
      slug: otro.slug,
      dia: MANANA,
    });
    expect(res.status).toBe(403);
    expect(await inscritosEn(MANANA)).toEqual([otro.id]);
  });

  it('el tercero no entra, y dos a la vez con uno ya dentro dejan dos', async () => {
    const yo = await crear();
    const [b, c, d] = [
      await crear('p', yo.browser),
      await crear('p', yo.browser),
      await crear('p', yo.browser),
    ];
    await pedir(yo);
    const estados = await Promise.all([b, c, d].map((p) => pedir(p).then((r) => r.status)));
    expect(estados.sort()).toEqual([200, 409, 409]);
    expect(await inscritosEn(MANANA)).toHaveLength(2);
    // El que ya estaba puede repetir aunque el cupo este lleno.
    expect((await pedir(yo)).status).toBe(200);
  });

  it('si el dia cambio, lo dice', async () => {
    const yo = await crear();
    for (const dia of [HOY, '2026-07-17']) {
      const res = await pedir(yo, yo.browser, dia);
      expect(res).toEqual({
        status: 409,
        body: { error: 'El día cambió. Inscríbete otra vez.' },
      });
    }
    // Al quitar no hay nada que repetir, y la pagina ya se refresca sola.
    expect(await quitar(yo, HOY)).toEqual({ status: 409, body: { error: 'El día cambió.' } });
    expect(await prisma.torneoInscripcion.count()).toBe(0);
  });

  it('entrar al torneo cierra lo pendiente', async () => {
    await apuntar(HOY, await crearVarios(4));
    const res = await new Browser(app).call('GET', '/api/torneo');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ hoy: { dia: HOY, rondas: 2 }, mios: [], campeon: null });
  });
});

describe('la copa', () => {
  const ficha = async (p: Peleon) =>
    (await new Browser(app).call('GET', `/api/brutes/${p.slug}`)).body;

  /** Un torneo de 4 ya resuelto: el que lo gana y otro que no. */
  async function campeonYOtro(): Promise<[Peleon, Peleon]> {
    const cuatro = await crearVarios(4);
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    const final = (await peleasDe()).find((p) => p.esFinal)!;
    const id = final.gana === 'A' ? final.bruteAId : final.bruteBId;
    return [cuatro.find((p) => p.id === id)!, cuatro.find((p) => p.id !== id)!];
  }

  /** `copa` de cada peleon que sale en la arena, las recomendadas y los rankings. */
  async function copasEnListas(campeon: Peleon, otro: Peleon) {
    const de = async (url: string) => (await otro.browser.call('GET', url)).body;
    const arena = (await de(`/api/brutes/${otro.slug}/opponents`)).opponents as BruteProfile[];
    const { recomendadas } = await de(`/api/brutes/${otro.slug}/recomendadas`);
    const { mios } = (await campeon.browser.call('GET', '/api/rankings')).body;
    const rivales = [...arena, ...(recomendadas as { rival: BruteProfile }[]).map((r) => r.rival)];
    expect(arena.map((r) => r.slug)).toContain(campeon.slug);
    expect(recomendadas.length).toBeGreaterThan(0);
    for (const r of rivales) if (r.slug !== campeon.slug) expect(r.copa).toBe(false);
    return [
      ...rivales.filter((r) => r.slug === campeon.slug).map((r) => r.copa),
      mios[0].copa as boolean,
    ];
  }

  it('sale en la ficha, la arena y los rankings desde que se ve la final', async () => {
    const [campeon, otro] = await campeonYOtro();
    ponerReloj(a('20:59:59'));
    expect(await ficha(campeon)).toMatchObject({ copa: false, copas: 0 });
    expect(await copasEnListas(campeon, otro)).not.toContain(true);

    ponerReloj(a('21:00:00'));
    expect(await ficha(campeon)).toMatchObject({ copa: true, copas: 1 });
    expect(await ficha(otro)).toMatchObject({ copa: false, copas: 0 });
    expect(await copasEnListas(campeon, otro)).not.toContain(false);
  });

  it('si no se puede leer, se registra y la respuesta sale sin copa', async () => {
    const [campeon, otro] = await campeonYOtro();
    ponerReloj(a('21:00:00'));
    const registro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const caida = new Error('caida');
    vi.spyOn(prisma.torneoPelea, 'findFirst').mockRejectedValue(caida);
    vi.spyOn(prisma.torneoPelea, 'count').mockRejectedValue(caida);
    expect(await ficha(campeon)).toMatchObject({ slug: campeon.slug, copa: false, copas: null });
    expect(await copasEnListas(campeon, otro)).not.toContain(true);
    expect(registro).toHaveBeenCalledWith('No se ha podido leer la copa', caida);
  });

  it('un bot no la lleva ni cuenta copas', async () => {
    const [campeon, otro] = await campeonYOtro();
    await prisma.brute.update({ where: { id: campeon.id }, data: { isBot: true } });
    ponerReloj(a('21:00:00'));
    expect(await ficha(campeon)).toMatchObject({ copa: false, copas: null });
    const { body } = await otro.browser.call('GET', `/api/brutes/${otro.slug}/opponents`);
    for (const r of body.opponents as BruteProfile[]) expect(r.copa).toBe(false);
  });
});

describe('la vista previa del enlace', () => {
  const dist = mkdtempSync(join(tmpdir(), 'camorra-torneo-'));
  let web: FastifyInstance;
  beforeAll(async () => {
    writeFileSync(join(dist, 'index.html'), '<html><head><title>x</title></head></html>');
    web = await buildApp({ globalLimit: 100_000, webDist: dist });
  });
  afterAll(async () => {
    await web.close();
    rmSync(dist, { recursive: true, force: true });
  });

  it('antes de su hora es un id inventado; despues sale sin decir quien gano', async () => {
    await apuntar(HOY, await crearVarios(4));
    await cerrarTorneos(a('00:00:00'));
    const [p1] = await peleasDe();
    const nombres = [p1!.snapshotA, p1!.snapshotB].map((s) => (s as { name: string }).name);
    const html = (id: string) => web.inject({ url: `/torneo/pelea/${id}` });
    const png = (id: string) => web.inject({ url: `/og/torneo/${id}.png` });

    ponerReloj(a('19:59:59'));
    const antes = await html(p1!.id);
    expect(antes.statusCode).toBe(404);
    for (const n of nombres) expect(antes.body).not.toContain(n);
    expect(antes.body.replaceAll(p1!.id, 'noexiste')).toBe((await html('noexiste')).body);
    const sinImagen = await png(p1!.id);
    expect(sinImagen.statusCode).toBe(404);
    expect(sinImagen.headers['cache-control']).toBe('no-store');
    expect(sinImagen.body).toBe((await png('noexiste')).body);

    ponerReloj(a('20:00:00'));
    const despues = await html(p1!.id);
    expect(despues.statusCode).toBe(200);
    expect(despues.body).toContain(`${nombres[0]} contra ${nombres[1]} · Camorra`);
    expect(despues.body).toContain(
      'content="Nivel 1 contra nivel 1. ¿Quién ganó? Entra a ver la pelea."',
    );
    expect(despues.body).toContain(`/og/torneo/${p1!.id}.png?v=`);
    const imagen = await png(p1!.id);
    expect(imagen.statusCode).toBe(200);
    expect(imagen.headers['content-type']).toBe('image/png');
  });
});

describe('borrar un peleon a peticion', () => {
  const dist = mkdtempSync(join(tmpdir(), 'camorra-borrar-'));
  let web: FastifyInstance;
  beforeAll(async () => {
    writeFileSync(join(dist, 'index.html'), '<html><head><title>x</title></head></html>');
    web = await buildApp({ globalLimit: 100_000, webDist: dist });
  });
  afterAll(async () => {
    await web.close();
    rmSync(dist, { recursive: true, force: true });
  });

  it('su nombre no queda en el cuadro, la repeticion ni la vista previa, tampoco el de antes', async () => {
    const cuatro = await crearVarios(4);
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    // Uno llega a la final por el lado que sea; el otro es su rival de semifinales.
    const [p1] = await peleasDe();
    const dos = [p1!.bruteAId!, p1!.bruteBId!].map((id) => cuatro.find((p) => p.id === id)!);
    const quedan = cuatro.filter((p) => !dos.includes(p));
    await prisma.brute.update({
      where: { id: dos[0]!.id },
      data: { name: 'Nombre Nuevo', slug: 'nombre-nuevo' },
    });
    await borrar('nombre-nuevo');
    await borrar(dos[1]!.slug);
    expect(await prisma.brute.count()).toBe(2);

    ponerReloj(a('21:00:00'));
    const cuadro = await web.inject({ url: '/api/torneo' });
    const vistas = [cuadro.body];
    for (const { id } of await peleasDe()) {
      const replay = await web.inject({ url: `/api/torneo/peleas/${id}` });
      torneoReplaySchema.parse(replay.json());
      const html = await web.inject({ url: `/torneo/pelea/${id}` });
      expect(html.statusCode).toBe(200);
      vistas.push(replay.body, html.body);
    }
    const imagen = await web.inject({ url: `/og/torneo/${p1!.id}.png` });
    expect(imagen.statusCode).toBe(200);
    // Lo guardado tambien: la proxima lectura que se escriba no puede volver a sacarlo.
    const todo = [...vistas, JSON.stringify(await peleasDe())].join('\n');
    for (const { name, slug } of dos) {
      expect(todo).not.toContain(name);
      expect(todo).not.toContain(slug);
    }
    expect(todo).not.toMatch(/nombre.nuevo/i);
    for (const { name } of quedan) expect(cuadro.body).toContain(name);

    const { hoy } = torneoSchema.parse(cuadro.json());
    const borrado = { name: 'Peleón borrado', slug: SLUG_BORRADO };
    expect(hoy!.cruces[0]).toMatchObject({ a: borrado, b: borrado, gana: p1!.gana });
    expect(vistas[2]).toContain('Peleón borrado contra Peleón borrado');
  });

  it('ese slug no lo puede tener nadie: no pasa por suyo en el cuadro de otro', () => {
    expect(slugify(SLUG_BORRADO)).not.toBe(SLUG_BORRADO);
  });

  it('se le sigue viendo la misma cara, aunque parte saliera de su slug', async () => {
    const cuatro = await crearVarios(4);
    const viejo = cuatro[0]!;
    const { appearance } = await prisma.brute.findUniqueOrThrow({ where: { id: viejo.id } });
    const { beard: _, ...sinBarba } = appearance as Record<string, unknown>;
    await prisma.brute.update({
      where: { id: viejo.id },
      data: { appearance: asJson(sinBarba) },
    });
    await apuntar(HOY, cuatro);
    await cerrarTorneos(a('00:00:00'));
    await borrar(viejo.slug);
    const copias = (await peleasDe())
      .flatMap((p) => [p.snapshotA, p.snapshotB])
      .map((s) => s as { slug: string; appearance: { beard: number } })
      .filter((s) => s.slug === SLUG_BORRADO);
    expect(copias.length).toBeGreaterThan(0);
    for (const c of copias) {
      expect(c.appearance.beard).toBe(campoDeApariencia(viejo.slug, 'beard'));
    }
  });

  it('si no existe, lo dice', async () => {
    await expect(borrar('no-existe')).rejects.toThrow();
  });
});
