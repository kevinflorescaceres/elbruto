/** El cierre del dia y lo que deja: podios, cintas y quien gano ayer. */
import type { FastifyInstance } from 'fastify';
import { xpForLevel } from '@camorra/engine';
import type { AvisoCompetencia, Rankings } from '@camorra/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import { ayerDeJuego, diaSiguiente, gameDay, limitesDelDia, prisma } from './db.js';
import { cerrarDias, cintasDeAyer, olvidarPodio, podioDeAyer, podiosDe } from './podios.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

/** Un mediodia fijo: ni el reloj de la maquina ni la hora de correrlo cambian el resultado. */
const AHORA = new Date('2026-07-15T16:00:00Z');
const HOY = '2026-07-15';
const AYER = '2026-07-14';

const mediodia = (dia: string) => new Date(limitesDelDia(dia).desde.getTime() + 12 * 3600_000);

interface Peleon {
  id: string;
  slug: string;
  browser: Browser;
}

async function crear(prefijo: string, datos: object = {}): Promise<Peleon> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefijo), gender: 'male' });
  expect(res.status).toBe(201);
  const slug = res.body.brute.slug as string;
  const { id } = await prisma.brute.update({ where: { slug }, data: datos });
  return { id, slug, browser };
}

let rivales: Peleon[] = [];

/** `n` victorias atacando, cada una a un rival distinto. */
async function gana(peleon: Peleon, n: number, cuando: Date, nivel = 5): Promise<void> {
  await prisma.fight.createMany({
    data: rivales.slice(0, n).map((r) => ({
      bruteAId: peleon.id,
      bruteBId: r.id,
      winnerId: peleon.id,
      seed: 1,
      engineVersion: 1,
      snapshotA: { level: nivel },
      snapshotB: { level: nivel },
      log: [],
      createdAt: cuando,
    })),
  });
}

const podios = () => prisma.podio.findMany({ orderBy: [{ tramo: 'asc' }, { puesto: 'asc' }] });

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
  for (let i = 0; i < 4; i++) rivales.push(await crear('rival'));
});

describe('el cierre del dia', () => {
  /** Como si el juego llevara abierto desde antes de anteayer. */
  const abiertoDesde = (dia: string) => prisma.diaCerrado.create({ data: { dia } });

  it('guarda los tres primeros de ayer en cada tramo, y no al cuarto', async () => {
    await abiertoDesde('2026-07-13');
    const [a, b, c, d, alto] = [
      await crear('a'),
      await crear('b'),
      await crear('c'),
      await crear('d'),
      await crear('alto', { level: 9 }),
    ];
    await gana(d, 1, mediodia(AYER));
    await gana(c, 2, mediodia(AYER));
    await gana(b, 3, mediodia(AYER));
    await gana(a, 4, mediodia(AYER));
    await gana(alto, 1, mediodia(AYER), 9);

    expect(await podioDeAyer(AHORA)).toHaveLength(4);
    expect(await podios()).toEqual([
      { dia: AYER, tramo: 'alto', puesto: 1, bruteId: alto.id },
      { dia: AYER, tramo: 'bajo', puesto: 1, bruteId: a.id },
      { dia: AYER, tramo: 'bajo', puesto: 2, bruteId: b.id },
      { dia: AYER, tramo: 'bajo', puesto: 3, bruteId: c.id },
    ]);
    const cintas = await cintasDeAyer(AHORA);
    expect([a, b, c, d, alto].map((p) => cintas.get(p.id) ?? null)).toEqual([
      'oro',
      'plata',
      'bronce',
      null,
      'oro',
    ]);
  });

  it('guarda como quedo cada uno que ataco, tambien sin puesto', async () => {
    await abiertoDesde('2026-07-13');
    const [a, b] = [await crear('a'), await crear('b')];
    await gana(a, 4, mediodia(AYER));
    await gana(b, 1, mediodia(AYER));
    await prisma.fight.updateMany({
      where: { bruteAId: b.id },
      data: { winnerId: rivales[0]!.id },
    });
    // Dos cierres a la vez no lo duplican.
    await Promise.all([cerrarDias(AHORA), cerrarDias(AHORA)]);
    expect(await prisma.resultado.findMany({ orderBy: { ganadas: 'desc' } })).toEqual([
      { dia: AYER, bruteId: a.id, tramo: 'bajo', puesto: 1, ganadas: 4, perdidas: 0, puntos: 12 },
      { dia: AYER, bruteId: b.id, tramo: 'bajo', puesto: null, ganadas: 0, perdidas: 1, puntos: 2 },
    ]);
  });

  it('repetirlo no cambia nada', async () => {
    await abiertoDesde('2026-07-13');
    const a = await crear('a');
    await gana(a, 1, mediodia(AYER));
    const primera = await podioDeAyer(AHORA);
    // Una pelea que aparece despues no reescribe un dia cerrado, ni tras reiniciar.
    olvidarPodio();
    await gana(rivales[3]!, 3, mediodia(AYER));
    expect(await podioDeAyer(AHORA)).toEqual(primera);
    expect(await prisma.diaCerrado.count()).toBe(2);
  });

  it('varias visitas a la vez cierran una sola vez, y todas ven el podio', async () => {
    await abiertoDesde('2026-07-13');
    const a = await crear('a');
    await gana(a, 2, mediodia(AYER));
    // `cerrarDias` no pasa por la memoria: es como si fueran varios procesos.
    const podio = [{ dia: AYER, tramo: 'bajo', puesto: 1, bruteId: a.id }];
    const vistas = await Promise.all(
      Array.from({ length: 5 }, () => cerrarDias(AHORA).then(podios)),
    );
    for (const v of vistas) expect(v).toEqual(podio);
    expect(await prisma.podio.count()).toBe(1);
  });

  it('el dia en curso no se cierra', async () => {
    await abiertoDesde('2026-07-13');
    await gana(await crear('a'), 2, mediodia(HOY));
    expect(await podioDeAyer(AHORA)).toEqual([]);
    expect(await prisma.diaCerrado.findUnique({ where: { dia: HOY } })).toBeNull();
  });

  it('cierra los dias que nadie visito, y la cinta es solo la de ayer', async () => {
    await abiertoDesde('2026-07-11');
    const a = await crear('a');
    await gana(a, 2, mediodia('2026-07-12'));
    expect(await podioDeAyer(AHORA)).toEqual([]);
    expect(
      (await prisma.diaCerrado.findMany({ orderBy: { dia: 'asc' } })).map((d) => d.dia),
    ).toEqual(['2026-07-11', '2026-07-12', '2026-07-13', AYER]);
    expect(await podiosDe(a.id)).toEqual({ oro: 1, plata: 0, bronce: 0 });
  });

  it('la primera vez no inventa podios', async () => {
    await gana(await crear('a'), 2, mediodia(AYER));
    expect((await cintasDeAyer(AHORA)).size).toBe(0);
    expect(await prisma.podio.count()).toBe(0);
    expect(await prisma.diaCerrado.findUnique({ where: { dia: AYER } })).not.toBeNull();
  });

  it('una pelea justo a medianoche es del dia nuevo', async () => {
    await abiertoDesde('2026-07-13');
    const [antes, justo] = [await crear('antes'), await crear('justo')];
    const { hasta } = limitesDelDia(AYER);
    await gana(antes, 1, new Date(hasta.getTime() - 1));
    await gana(justo, 2, hasta);
    expect((await podioDeAyer(AHORA)).map((p) => p.bruteId)).toEqual([antes.id]);
  });

  it('un dia cerrado se lee una vez; el siguiente, de nuevo', async () => {
    await abiertoDesde('2026-07-13');
    const a = await crear('a');
    await gana(a, 1, mediodia(AYER));
    await gana(a, 2, mediodia(HOY));
    const primera = await podioDeAyer(AHORA);
    await prisma.podio.deleteMany();
    expect(await podioDeAyer(AHORA)).toEqual(primera);
    const manana = new Date(AHORA.getTime() + 24 * 3600_000);
    expect(await podioDeAyer(manana)).toHaveLength(1);
    expect((await podios()).map((p) => p.dia)).toEqual([HOY]);
  });

  it('si falla, nadie lleva cinta pero nada se cae, y la siguiente visita lo intenta otra vez', async () => {
    await abiertoDesde('2026-07-13');
    await gana(await crear('a'), 1, mediodia(AYER));
    const falla = vi
      .spyOn(prisma.diaCerrado, 'findFirst')
      .mockRejectedValueOnce(new Error('caida'));
    const aviso = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await podioDeAyer(AHORA)).toEqual([]);
    expect(aviso).toHaveBeenCalledOnce();
    falla.mockRestore();
    aviso.mockRestore();
    expect(await podioDeAyer(AHORA)).toHaveLength(1);
  });

  it('cada dia empieza donde acaba el anterior, tambien en los cambios de hora', () => {
    for (let dia = '2026-01-01'; dia < '2028-01-01'; dia = diaSiguiente(dia)) {
      const { desde, hasta } = limitesDelDia(dia);
      expect([
        gameDay(new Date(desde.getTime() - 1)) < dia,
        gameDay(desde),
        gameDay(new Date(hasta.getTime() - 1)),
        gameDay(hasta),
      ]).toEqual([true, dia, dia, diaSiguiente(dia)]);
    }
  });

  it('el dia siguiente cruza meses y cambios de hora', () => {
    expect(diaSiguiente('2026-12-31')).toBe('2027-01-01');
    // En Chile el reloj cambia en la noche del primer sabado de abril y de septiembre.
    let dia = '2026-03-30';
    for (let i = 0; i < 10; i++) dia = diaSiguiente(dia);
    expect(dia).toBe('2026-04-09');
    expect(gameDay(mediodia('2026-09-06'))).toBe('2026-09-06');
    expect(ayerDeJuego(AHORA)).toBe(AYER);
  });
});

describe('lo que se ve al dia siguiente', () => {
  const ayer = ayerDeJuego();

  /** El dia de ayer, ya cerrado, con estos en el podio de los niveles 1-8. */
  async function podioDe(...peleones: Peleon[]): Promise<void> {
    await prisma.diaCerrado.create({ data: { dia: ayer } });
    await prisma.podio.createMany({
      data: peleones.map((p, i) => ({ dia: ayer, tramo: 'bajo', puesto: i + 1, bruteId: p.id })),
    });
  }
  const ficha = async (p: Peleon) => (await p.browser.call('GET', `/api/brutes/${p.slug}`)).body;
  const tablas = async (p: Peleon) => {
    const res = await p.browser.call('GET', '/api/rankings');
    expect(res.status).toBe(200);
    return res.body as Rankings;
  };

  it('la ficha dice la cinta de ayer y los podios de siempre', async () => {
    const [a, b] = [await crear('a'), await crear('b')];
    await podioDe(a);
    await prisma.podio.createMany({
      data: [
        { dia: '2026-01-02', tramo: 'bajo', puesto: 3, bruteId: a.id },
        { dia: '2026-01-02', tramo: 'bajo', puesto: 1, bruteId: b.id },
      ],
    });
    expect(await ficha(a)).toMatchObject({
      cinta: 'oro',
      podios: { oro: 1, plata: 0, bronce: 1 },
    });
    // La de otro dia ya no se lleva, pero el podio queda.
    expect(await ficha(b)).toMatchObject({
      cinta: null,
      podios: { oro: 1, plata: 0, bronce: 0 },
    });
  });

  describe('GET /api/avisos/competencia', () => {
    const haceDias = (n: number) => {
      const fecha = new Date(`${ayer}T00:00:00Z`);
      fecha.setUTCDate(fecha.getUTCDate() - n);
      return fecha.toISOString().slice(0, 10);
    };
    const resultado = (p: Peleon, puesto: number | null, dia = ayer) => ({
      dia,
      bruteId: p.id,
      tramo: 'bajo',
      puesto,
      ganadas: puesto === null ? 0 : 3,
      perdidas: 1,
    });
    const aviso = async (p: Peleon) => {
      const res = await p.browser.call('GET', '/api/avisos/competencia');
      expect(res.status).toBe(200);
      return res.body as AvisoCompetencia;
    };
    const descartar = (p: Peleon, dia: string) =>
      p.browser.call('POST', '/api/avisos/competencia/descartada', { dia });

    /** Otro peleon del mismo dueno. */
    async function hermano(de: Peleon, prefijo: string): Promise<Peleon> {
      const otro = await crear(prefijo);
      const { keeperId } = await prisma.brute.findUniqueOrThrow({ where: { id: de.id } });
      await prisma.brute.update({ where: { id: otro.id }, data: { keeperId } });
      return otro;
    }

    it('solo los mios, con puesto primero, y los podios de hasta 7 dias antes', async () => {
      const a = await crear('a');
      const [b, c, ajeno] = [await hermano(a, 'b'), await hermano(a, 'c'), await crear('x')];
      await podioDe(b, ajeno);
      await prisma.resultado.createMany({
        data: [
          resultado(c, null),
          resultado(a, 6),
          resultado(b, 1),
          resultado(ajeno, 2),
          resultado(a, 1, haceDias(1)),
        ],
      });
      await prisma.podio.createMany({
        data: [haceDias(1), haceDias(7), haceDias(8)].map((dia) => ({
          dia,
          tramo: 'bajo',
          puesto: 3,
          bruteId: a.id,
        })),
      });
      const visto = await aviso(a);
      expect(visto.dia).toBe(ayer);
      expect(visto.resultados.map((r) => [r.slug, r.puesto])).toEqual([
        [b.slug, 1],
        [a.slug, 6],
        [c.slug, null],
      ]);
      // El de b ya sale arriba: no se repite.
      expect(visto.podios.map((p) => [p.slug, p.dia, p.puesto])).toEqual([
        [a.slug, haceDias(1), 3],
        [a.slug, haceDias(7), 3],
      ]);
    });

    it('no salen los que ganaron sin puesto, por tener ya dos companeros en la tabla', async () => {
      const a = await crear('a');
      const [b, c, d] = [await hermano(a, 'b'), await hermano(a, 'c'), await hermano(a, 'd')];
      await prisma.resultado.createMany({
        data: [
          resultado(a, 1),
          resultado(b, 2),
          { ...resultado(c, null), ganadas: 2 },
          resultado(d, null),
        ],
      });
      expect((await aviso(a)).resultados.map((r) => r.slug)).toEqual([a.slug, b.slug, d.slug]);
    });

    it('un dia cerrado antes de guardar resultados ensena al menos su podio', async () => {
      const a = await crear('a');
      await podioDe(a);
      expect(await aviso(a)).toMatchObject({
        resultados: [],
        podios: [{ slug: a.slug, dia: ayer, puesto: 1 }],
      });
    });

    it('«Ya lo vi» lo quita, solo avanza y no pasa de ayer', async () => {
      const a = await crear('a');
      await podioDe(a);
      await prisma.resultado.create({ data: resultado(a, 1) });
      expect((await descartar(a, haceDias(1))).status).toBe(200);
      expect((await aviso(a)).resultados).toHaveLength(1);
      await descartar(a, '2999-01-01');
      expect(await aviso(a)).toEqual({ dia: ayer, resultados: [], podios: [] });
      await descartar(a, haceDias(3));
      const { keeperId } = await prisma.brute.findUniqueOrThrow({ where: { id: a.id } });
      const keeper = await prisma.keeper.findUniqueOrThrow({ where: { id: keeperId! } });
      expect(keeper.competenciaVistaHasta).toBe(ayer);
    });

    it('sin cookie, vacio y sin crear guardian; un dia mal escrito no vale', async () => {
      const antes = await prisma.keeper.count();
      const nadie = new Browser(app);
      const res = await nadie.call('GET', '/api/avisos/competencia');
      expect(res.body).toEqual({ dia: ayer, resultados: [], podios: [] });
      expect(await prisma.keeper.count()).toBe(antes);
      const mal = await nadie.call('POST', '/api/avisos/competencia/descartada', { dia: 'ayer' });
      expect(mal.status).toBe(400);
    });
  });

  it('pelear cierra antes el dia de ayer: subir hoy no cambia la tabla en que quedo', async () => {
    await prisma.diaCerrado.create({ data: { dia: ayerDeJuego(mediodia(ayer)) } });
    const a = await crear('a', {
      level: 8,
      xp: xpForLevel(8) - 1,
      endurance: 200,
      strength: 200,
      agility: 200,
      speed: 200,
    });
    await prisma.brute.updateMany({
      where: { id: { in: rivales.map((r) => r.id) } },
      data: { level: 8 },
    });
    await gana(a, 1, mediodia(ayer), 8);
    const pelea = await a.browser.call('POST', `/api/brutes/${a.slug}/fights`, {
      opponentSlug: rivales[0]!.slug,
    });
    expect(pelea.body).toMatchObject({ won: true, leveledUp: true });
    expect(await podios()).toEqual([{ dia: ayer, tramo: 'bajo', puesto: 1, bruteId: a.id }]);
  });

  it('un bot no lleva cinta ni podios', async () => {
    const bot = await crear('bot', { isBot: true, keeperId: null });
    await podioDe(bot);
    expect(await ficha(bot)).toMatchObject({ cinta: null, podios: null });
  });

  it('la arena y las recomendadas traen la cinta del rival', async () => {
    const yo = await crear('yo');
    await podioDe(...rivales.slice(0, 1));
    // Solo queda ese rival: asi es tambien el del dia, que siempre se recomienda.
    await prisma.brute.deleteMany({ where: { id: { in: rivales.slice(1).map((r) => r.id) } } });
    const arena = await yo.browser.call('GET', `/api/brutes/${yo.slug}/opponents`);
    expect(arena.body.opponents).toEqual([
      expect.objectContaining({ slug: rivales[0]!.slug, cinta: 'oro' }),
    ]);
    const rec = await yo.browser.call('GET', `/api/brutes/${yo.slug}/recomendadas`);
    expect(rec.body.recomendadas[0].rival).toMatchObject({ slug: rivales[0]!.slug, cinta: 'oro' });
  });

  it('las tablas traen la cinta de cada uno y quien gano ayer en cada tramo', async () => {
    const [a, b] = [await crear('a'), await crear('b')];
    await podioDe(a, b);
    await gana(b, 1, new Date());
    const r = await tablas(a);
    const [bajo, alto] = r.tramos;
    const { name, appearance } = await ficha(a);
    expect(bajo!.ganoAyer).toEqual({ name, slug: a.slug, appearance });
    expect(alto!.ganoAyer).toBeNull();
    expect(bajo!.filas).toEqual([expect.objectContaining({ slug: b.slug, cinta: 'plata' })]);
    expect(r.mios).toEqual([expect.objectContaining({ slug: a.slug, cinta: 'oro' })]);
  });

  it('si el que gano ayer se borro, no gana el segundo', async () => {
    const [a, b] = [await crear('a'), await crear('b')];
    await podioDe(a, b);
    await prisma.brute.delete({ where: { id: a.id } });
    const r = await tablas(b);
    expect(r.tramos.map((t) => t.ganoAyer)).toEqual([null, null]);
    expect(r.mios[0]).toMatchObject({ cinta: 'plata' });
  });
});
