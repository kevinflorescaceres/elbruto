/**
 * Endpoints de PLAN.md §8. Aqui no hay ninguna regla de juego: todo lo que
 * decide viene de `@camorra/engine`.
 */
import { randomInt } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { FastifyError, FastifyInstance, FastifyRequest } from 'fastify';
import {
  dejarManas,
  actualizarRachas,
  addXp,
  avancesDeVictoria,
  applyLevelUpOption,
  armasAElegir,
  RACHA_VISIBLE,
  createBrute,
  ENGINE_VERSION,
  GIGANTE_DESDE,
  NIVEL_DEL_RECLUTA,
  NIVELES_ABAJO,
  NIVELES_ARRIBA,
  normalizarManejo,
  conArmaDeCampeon,
  precioDe,
  llevaArmaDeCampeon,
  puedeAtacar,
  puntosDe,
  puntuarArma,
  rollLevelUpOptions,
  simulate,
  slugify,
  STATS,
  vencidosDelDia,
  xpPorPelea,
  type Brute,
  type LevelUpOption,
  xpExtraRivalDelDia,
  tablasDelDia,
} from '@camorra/engine';
import {
  appearanceSchema,
  ARENA_RIVALES,
  claimBody,
  createBruteBody,
  feedbackBody,
  levelUpBody,
  levelUpOptionSchema,
  manasBody,
  manejoSchema,
  reclutasSchema,
  type Reclutas,
  opponentsQuery,
  aspectoBody,
  puntosBody,
  reportBody,
  startFightBody,
} from '@camorra/shared';
import { z } from 'zod';
import {
  asJson,
  bruteInclude,
  fightsLeftToday,
  gameDay,
  gratisUsadaHoy,
  limitesDelDia,
  prisma,
  rowToProfile,
  toEngineBrute,
} from './db.js';
import { historialDe, PELEAS_POR_TANDA, perfilDe } from './ficha.js';
import { currentKeeperId, hashToken, newToken, requireKeeperId } from './keeper.js';
import { cintasDe, perfilMio, podioDeAyer } from './podios.js';
import { ataquesDeHoy, preciosDe } from './tablas.js';
import { anotarMejora } from './logMejoras.js';
import { apuntarLogros, registrarLogros, type Avance } from './logros.js';
import { checkName } from './names.js';
import { proponerNombre } from './nombresPropuestos.js';
import { sumarDiaJugado } from './diasSeguidos.js';
import { avisarReporte } from './notify.js';
import { redactarEnTexto, redactarTokens } from './redact.js';
import { repeticion } from './repeticion.js';
import { soltarReclutasPropios } from './reclutas.js';

const slugParams = z.object({ slug: z.string().min(1) });
const idParams = z.object({ id: z.string().min(1) });

/** Manda quien ha ganado mas; a igualdad, el nivel y despues el mas veterano. */
const ORDEN_RANKING = [
  { wins: 'desc' },
  { level: 'desc' },
  { createdAt: 'asc' },
] satisfies Prisma.BruteOrderByWithRelationInput[];

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function loadBrute(slug: string) {
  const row = await prisma.brute.findUnique({ where: { slug }, include: bruteInclude });
  if (row === null) throw new HttpError(404, 'Luchador no encontrado');
  return row;
}

/** Carga el luchador y exige que la cookie sea la de su duenio. */
export async function loadOwnBrute(request: FastifyRequest, slug: string) {
  const row = await loadBrute(slug);
  const keeperId = await currentKeeperId(request);
  if (keeperId === null || row.keeperId !== keeperId) {
    throw new HttpError(403, 'Este luchador no es tuyo');
  }
  return row;
}

const parseOptions = (value: unknown): [LevelUpOption, LevelUpOption] =>
  z.tuple([levelUpOptionSchema, levelUpOptionSchema]).parse(value);

/** Lo que cambia una mejora, para guardarlo. */
const fuerzaYEquipo = ({
  endurance,
  strength,
  agility,
  speed,
  weapons,
  skills,
  pets,
}: Brute): Pick<
  Brute,
  'endurance' | 'strength' | 'agility' | 'speed' | 'weapons' | 'skills' | 'pets'
> => ({ endurance, strength, agility, speed, weapons, skills, pets });

/**
 * Tope de denuncias y de opiniones por hora entre todos los jugadores. Cada una
 * puede llegar al movil por ntfy y se lee a mano: sin tope, unas cuantas IPs
 * llenarian la tabla y el movil.
 */
export const REPORTES_POR_HORA = 200;
export const FEEDBACK_POR_HORA = 100;

export function registerRoutes(
  app: FastifyInstance,
  { createLimit }: { createLimit: number },
): void {
  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error instanceof HttpError) return reply.code(error.status).send({ error: error.message });
    if (error instanceof z.core.$ZodError) {
      // El mensaje del primer fallo, no el volcado de Zod: esto se ensena al jugador.
      return reply.code(400).send({ error: error.issues[0]?.message ?? 'Datos no válidos' });
    }
    app.log.error(error);
    const status = typeof error.statusCode === 'number' ? error.statusCode : 500;
    return reply.code(status).send({ error: status === 500 ? 'Error interno' : error.message });
  });

  app.get('/api/health', () => ({ ok: true as const, engineVersion: ENGINE_VERSION }));

  // --- Identidad ---

  // /api/me vive en account.ts: dice tambien si hay cuenta.

  const HORA_MS = 60 * 60 * 1000;
  const DIA_MS = 24 * HORA_MS;
  const strictLimit = { config: { rateLimit: { max: createLimit, timeWindow: '1 hour' } } };

  // Sin tope propio: se pulsa varias veces seguidas, y el global ya protege.
  app.get('/api/nombres/propuesto', async () => {
    const name = await proponerNombre(
      (nombre) => {
        const check = checkName(nombre);
        return check.ok ? check.slug : null;
      },
      async (slugs) => {
        const filas = await prisma.brute.findMany({
          where: { slug: { in: slugs } },
          select: { slug: true },
        });
        return new Set(filas.map((f) => f.slug));
      },
    );
    if (name === null) throw new HttpError(503, 'No quedan nombres que proponer. Escribe el tuyo.');
    return { name };
  });

  app.post('/api/brutes', strictLimit, async (request, reply) => {
    const { name, gender, appearance, masterSlug } = createBruteBody.parse(request.body);
    const check = checkName(name);
    if (!check.ok) throw new HttpError(400, check.reason);

    const COGIDO = 'Ese nombre ya está ocupado. Prueba con otro o añádele un mote.';
    const taken = await prisma.brute.findUnique({ where: { slug: check.slug } });
    if (taken !== null) throw new HttpError(409, COGIDO);

    const keeperId = await requireKeeperId(request, reply);
    const brute = createBrute(name.trim(), gender, appearance);
    const claimToken = newToken();

    // Reclutarte a ti mismo no cuenta: el maestro tiene que ser de otro.
    const maestro =
      masterSlug === undefined
        ? null
        : await prisma.brute.findUnique({ where: { slug: masterSlug } });
    const masterId =
      maestro !== null && maestro.keeperId !== keeperId && !maestro.isBot ? maestro.id : null;

    // Dos peticiones con el mismo nombre a la vez pasan las dos la comprobacion de
    // arriba: la unicidad del slug decide, y la que pierde es un 409, no un 500.
    const row = await prisma.brute
      .create({
        data: {
          name: brute.name,
          slug: brute.slug,
          keeperId,
          masterId,
          claimTokenHash: hashToken(claimToken),
          level: brute.level,
          xp: brute.xp,
          endurance: brute.endurance,
          strength: brute.strength,
          agility: brute.agility,
          speed: brute.speed,
          weapons: brute.weapons,
          skills: brute.skills,
          pets: brute.pets,
          appearance: asJson(brute.appearance),
          cambioAspecto: appearance === undefined,
        },
        include: bruteInclude,
      })
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, COGIDO);
        throw error;
      });

    const nivel: Avance = { keeperId, logro: 'nivel', valor: brute.level, dia: gameDay() };
    await apuntarLogros(prisma, [nivel]);

    if (appearance !== undefined) {
      await anotarMejora(request.log, {
        tipo: 'aspecto',
        slug: brute.slug,
        alCrear: true,
        antes: createBrute(name.trim(), gender).appearance,
        despues: brute.appearance,
      });
    }

    // Se muestra una sola vez: no hay endpoint para volver a pedirlo.
    return reply.code(201).send({
      brute: rowToProfile(row),
      claimUrl: `/claim/${claimToken}`,
    });
  });

  // Solo ensena el peleon. Antes la pagina reclamaba al abrirse, y abrir el
  // enlace en otro navegador (otro movil, el navegador de WhatsApp) se lo
  // llevaba alli sin preguntar: desaparecia de donde se jugaba.
  app.get('/api/claim/:token', async (request) => {
    const { token } = claimBody.parse(request.params);
    const row = await prisma.brute.findUnique({
      where: { claimTokenHash: hashToken(token) },
      include: bruteInclude,
    });
    if (row === null) throw new HttpError(404, 'Ese enlace no vale');
    const keeperId = await currentKeeperId(request);
    const tuyo = keeperId !== null && row.keeperId === keeperId;
    return { brute: await perfilMio(row), tuyo, enCuenta: !tuyo && (await enCuenta(row.keeperId)) };
  });

  const enCuenta = async (keeperId: string | null): Promise<boolean> =>
    keeperId !== null &&
    (await prisma.keeper.count({ where: { id: keeperId, email: { not: null } } })) > 0;

  app.post('/api/claim', async (request, reply) => {
    const { token } = claimBody.parse(request.body);
    const row = await prisma.brute.findUnique({
      where: { claimTokenHash: hashToken(token) },
      include: bruteInclude,
    });
    if (row === null) throw new HttpError(404, 'Ese enlace no vale');

    const keeperId = await requireKeeperId(request, reply);
    if (row.keeperId === keeperId) return { brute: await perfilMio(row), claimUrl: null };
    // Con cuenta, el peleon se juega entrando en ella: un enlace viejo, guardado o
    // filtrado, no lo saca de alli.
    if (await enCuenta(row.keeperId)) {
      throw new HttpError(409, 'Ese peleón está en una cuenta. Entra en ella para jugarlo.');
    }

    // El enlace cambia al reclamar: quien tuviera el viejo no puede llevarselo de
    // vuelta. Condicionado al enlace viejo: con dos a la vez, solo uno lo gasta.
    const nuevo = newToken();
    const nuevos = await prisma.$transaction(async (tx) => {
      const { count } = await tx.brute.updateMany({
        where: { id: row.id, claimTokenHash: hashToken(token) },
        data: { keeperId, claimTokenHash: hashToken(nuevo) },
      });
      if (count !== 1) throw new HttpError(404, 'Ese enlace no vale');
      await soltarReclutasPropios(tx, keeperId);
      const nivel: Avance = { keeperId, logro: 'nivel', valor: row.level, dia: gameDay() };
      return apuntarLogros(tx, [nivel]);
    });
    registrarLogros(nuevos);
    const updated = await prisma.brute.findUniqueOrThrow({
      where: { id: row.id },
      include: bruteInclude,
    });
    return { brute: await perfilMio(updated), claimUrl: `/claim/${nuevo}` };
  });

  /** Quienes entraron con el enlace de alguno de los peleones de este guardian. */
  app.get('/api/reclutas', async (request): Promise<Reclutas> => {
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return { reclutas: [] };
    const filas = await prisma.brute.findMany({
      where: { master: { keeperId } },
      orderBy: { createdAt: 'desc' },
      select: {
        name: true,
        slug: true,
        level: true,
        wins: true,
        losses: true,
        weapons: true,
        appearance: true,
        master: { select: { name: true, slug: true } },
      },
    });
    return reclutasSchema.parse({ reclutas: filas });
  });

  // --- Consulta publica ---

  app.get('/api/brutes/:slug', async (request) => {
    const { slug } = slugParams.parse(request.params);
    return perfilDe(await loadBrute(slug));
  });

  app.get('/api/ranking', async (request) => {
    const { limit } = z
      .object({ limit: z.coerce.number().int().min(1).max(100).default(50) })
      .parse(request.query);

    const [brutes, total] = await Promise.all([
      prisma.brute.findMany({
        where: { isBot: false },
        orderBy: ORDEN_RANKING,
        take: limit,
      }),
      prisma.brute.count({ where: { isBot: false } }),
    ]);

    return {
      brutes: brutes.map((row, i) => ({
        rank: i + 1,
        name: row.name,
        slug: row.slug,
        level: row.level,
        wins: row.wins,
        losses: row.losses,
        racha: row.racha >= RACHA_VISIBLE ? row.racha : null,
        appearance: appearanceSchema.parse(row.appearance),
      })),
      total,
    };
  });

  app.get('/api/brutes/:slug/fights', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { cursor, limit } = z
      .object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(PELEAS_POR_TANDA),
      })
      .parse(request.query);

    const row = await loadBrute(slug);
    // Un cursor que no es una pelea de este peleon haria fallar a Prisma con un 500.
    if (cursor !== undefined) {
      const desde = await prisma.fight.findFirst({
        where: { id: cursor, OR: [{ bruteAId: row.id }, { bruteBId: row.id }] },
        select: { id: true },
      });
      if (desde === null) throw new HttpError(400, 'Ese cursor no vale');
    }
    return historialDe(row.id, limit, cursor);
  });

  app.get('/api/fights/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const fight = await repeticion(id);
    if (fight === null) throw new HttpError(404, 'Combate no encontrado');
    return fight;
  });

  // --- Acciones del duenio ---

  app.get('/api/brutes/:slug/opponents', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { solo, excluir, buscar } = opponentsQuery.parse(request.query);
    const row = await loadOwnBrute(request, slug);
    // El slug ya va sin tildes ni mayusculas, y solo con letras, cifras y guiones: nada que
    // escapar en el LIKE. Sin ninguna letra no se busca a nadie.
    const trozo = buscar === undefined ? '' : slugify(buscar);
    if (buscar !== undefined && trozo === '') return { opponents: [] };

    // ponytail: ORDER BY random() escanea los candidatos; con muchos luchadores
    // por nivel, cambiar a un salto por offset aleatorio.
    // Primero la gente, luego bots para rellenar: el juego es pelear con otros
    // jugadores y los bots estan para que nunca falte rival. Con `solo=bots`,
    // solo bots: es la pestana para entrenar. Los gigantes van en la suya, un riesgo que
    // se elige: ni llenan la arena ni hay que pasar por todos para llegar a uno.
    const [desde, hasta] =
      solo === 'gigantes'
        ? [row.level + GIGANTE_DESDE, row.level + NIVELES_ARRIBA]
        : [row.level - NIVELES_ABAJO, row.level + GIGANTE_DESDE - 1];
    const opponents =
      buscar !== undefined
        ? // Por nombre, en todo su rango: primero los que empiezan asi, y la gente antes que los bots.
          await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Brute"
      WHERE level BETWEEN ${row.level - NIVELES_ABAJO} AND ${row.level + NIVELES_ARRIBA}
        AND id <> ${row.id}
        AND ("keeperId" IS NULL OR "keeperId" <> ${row.keeperId ?? ''})
        AND slug LIKE ${`%${trozo}%`}
        AND slug <> ALL(${excluir}::text[])
      ORDER BY slug LIKE ${`${trozo}%`} DESC, "isBot" ASC, slug LIMIT ${ARENA_RIVALES}`
        : solo === 'bots'
          ? await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Brute"
      WHERE level BETWEEN ${desde} AND ${hasta}
        AND "isBot" = true
        AND slug <> ALL(${excluir}::text[])
      ORDER BY random() LIMIT ${ARENA_RIVALES}`
          : await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Brute"
      WHERE level BETWEEN ${desde} AND ${hasta}
        AND id <> ${row.id}
        AND ("keeperId" IS NULL OR "keeperId" <> ${row.keeperId ?? ''})
        AND slug <> ALL(${excluir}::text[])
      ORDER BY "isBot" ASC, random() LIMIT ${ARENA_RIVALES}`;

    const ids = opponents.map((o) => o.id);
    const [rows, ataques, rachas, podio] = await Promise.all([
      prisma.brute.findMany({ where: { id: { in: ids } }, include: bruteInclude }),
      ataquesDeHoy(),
      prisma.rachaRival.findMany({ where: { desdeId: row.id, contraId: { in: ids } } }),
      podioDeAyer(),
    ]);
    const tablas = tablasDelDia(ataques);
    const cintas = cintasDe(podio);
    const precios = preciosDe(ataques, podio, {
      id: row.id,
      gratis: row.rivalDia === gameDay() ? row.rivalDiaId : null,
    });
    // El puesto de cada uno en su propia tabla, la de su tramo.
    const puestoPorId = new Map([...tablas.bajo, ...tablas.alto].map((f) => [f.peleon, f.rank]));
    const vencidos = vencidosDelDia(tablas, row.id);
    // Una racha a 0 no dice nada: se muestra igual que no haberse cruzado nunca.
    const rachaPorId = new Map(
      rachas.filter((r) => r.racha !== 0).map((r) => [r.contraId, r.racha]),
    );
    // findMany no conserva el orden del IN, y ese orden es el que pone delante
    // a los jugadores.
    const porId = new Map(rows.map((r) => [r.id, r]));
    return {
      opponents: opponents
        .map((o) => porId.get(o.id))
        .filter((r) => r !== undefined)
        .map((rival) => ({
          ...rowToProfile(rival, { cinta: cintas.get(rival.id) }),
          puestoHoy: puestoPorId.get(rival.id) ?? null,
          rachaContigo: rachaPorId.get(rival.id) ?? null,
          vencidoHoy: vencidos.has(rival.id),
          precio: precios.get(rival.id) ?? null,
        })),
    };
  });

  app.post('/api/brutes/:slug/fights', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { opponentSlug } = startFightBody.parse(request.body);
    await loadOwnBrute(request, slug);
    // Fuera de la transaccion: el podio de ayer abre la suya la primera vez del dia, y asi las
    // dos filas pasan menos rato bloqueadas. Y antes de que nadie suba de nivel hoy: ayer se
    // cierra con el nivel que tenian ayer, que es el que dice en que tabla van.
    const dia = gameDay();
    const [podioAyer, leidos] = await Promise.all([podioDeAyer(), ataquesDeHoy()]);
    const cintas = cintasDe(podioAyer);

    // Todo dentro de la transaccion: los limites se comprueban sobre lo que se escribe.
    const { nuevos, ...resultado } = await prisma.$transaction(async (tx) => {
      // Las filas de los dos, bloqueadas hasta el final y en orden de id (si A ataca a B
      // mientras B ataca a A no se esperan en cruz). Sin esto, peticiones en paralelo
      // leian todas "quedan peleas" y pasaban todas del limite diario, la XP escrita por
      // una pisaba la de otra y la racha del defensor (que se lee y se reescribe) perdia
      // actualizaciones. Los ids se resuelven antes; las filas se releen ya bloqueadas.
      const ids = await tx.brute.findMany({
        where: { slug: { in: [slug, opponentSlug] } },
        select: { id: true, slug: true },
      });
      const meId = ids.find((r) => r.slug === slug)?.id;
      if (meId === undefined) throw new HttpError(404, 'Luchador no encontrado');
      const rivalId = ids.find((r) => r.slug === opponentSlug)?.id;
      if (rivalId === undefined) throw new HttpError(404, 'Ese oponente no existe');
      if (rivalId === meId) throw new HttpError(400, 'No puedes pelear contigo mismo');
      await tx.$queryRaw`SELECT "id" FROM "Brute" WHERE "id" IN (${meId}, ${rivalId}) ORDER BY "id" FOR UPDATE`;
      const me = await tx.brute.findUnique({ where: { id: meId }, include: bruteInclude });
      if (me === null) throw new HttpError(404, 'Luchador no encontrado');
      if (me.levelUpChoice !== null) throw new HttpError(409, 'Tienes una mejora pendiente');
      const today = gameDay();
      // Medianoche entre la lectura y aqui: el podio y la tabla leidos ya son de otro dia.
      if (today !== dia) throw new HttpError(409, 'Acaba de empezar otro día. Prueba otra vez.');
      // La primera pelea del dia contra su rival del dia es gratis: no gasta pelea del dia.
      const gratis =
        me.rivalDia === today && me.rivalDiaId === rivalId && !(await gratisUsadaHoy(tx, me.id));
      if (!gratis && fightsLeftToday(me, me._count.pupils, cintas.get(me.id)) <= 0) {
        throw new HttpError(429, 'No te quedan peleas hoy');
      }

      const rival = await tx.brute.findUnique({ where: { id: rivalId } });
      if (rival === null) throw new HttpError(404, 'Ese oponente no existe');
      // Dos peleones del mismo dueno: uno se dejaria ganar para subir al otro.
      if (rival.keeperId !== null && rival.keeperId === me.keeperId) {
        throw new HttpError(400, 'No puedes pelear contra tus propios peleones');
      }
      if (!puedeAtacar(me.level, rival.level)) {
        throw new HttpError(400, 'Ese oponente no es de tu nivel');
      }

      // Si otra pelea suya entro mientras esperaba el turno, lo leido ya no vale: podria
      // cobrar dos veces el mismo precio o pasarse de los ataques que cuentan.
      const suyos = await tx.fight.count({
        where: { bruteAId: me.id, createdAt: { gte: limitesDelDia(today).desde } },
      });
      const alDia = suyos === leidos.filter((a) => a.peleon === me.id).length;
      const ataques = alDia ? leidos : await ataquesDeHoy(tx);
      const precio = precioDe(ataques, new Set(podioAyer.map((p) => p.bruteId)), {
        peleon: me.id,
        rival: rival.id,
        gratis,
      });

      const snapshotA = toEngineBrute(me);
      // El primero de ayer se defiende con la Defensora. Va en la copia: verla despues no
      // depende de quien sea campeon entonces.
      const defensor = toEngineBrute(rival);
      const snapshotB = llevaArmaDeCampeon(cintas.get(rival.id))
        ? conArmaDeCampeon(defensor)
        : defensor;
      const seed = randomInt(0, 2 ** 31 - 1);
      const result = simulate(snapshotA, snapshotB, seed);
      const won = result.winner === 'A';

      // Los niveles son los de la pelea (antes de sumar XP).
      const [rivalAB, rivalBA] = await Promise.all([
        tx.rachaRival.findUnique({
          where: { desdeId_contraId: { desdeId: me.id, contraId: rival.id } },
        }),
        tx.rachaRival.findUnique({
          where: { desdeId_contraId: { desdeId: rival.id, contraId: me.id } },
        }),
      ]);
      const antesRivalAB = rivalAB?.racha ?? 0;
      const antesRivalBA = rivalBA?.racha ?? 0;
      const rachas = actualizarRachas({
        a: me,
        b: rival,
        nivelA: me.level,
        nivelB: rival.level,
        rivalAB: antesRivalAB,
        rivalBA: antesRivalBA,
        ganoA: won,
      });

      const fight = await tx.fight.create({
        data: {
          bruteAId: me.id,
          bruteBId: rival.id,
          winnerId: won ? me.id : rival.id,
          seed,
          engineVersion: result.engineVersion,
          snapshotA: asJson(snapshotA),
          snapshotB: asJson(snapshotB),
          log: asJson(result.log),
          rachaAntesA: me.racha,
          rachaAntesB: rival.racha,
          matagigantesAntesA: me.matagigantes,
          matagigantesAntesB: rival.matagigantes,
          rivalAntesAB: antesRivalAB,
          rivalDelDia: gratis,
          precio,
        },
      });

      // XP solo para quien ataca; el record se apunta a los dos. Si el defensor
      // ganase XP acabaria con mejoras pendientes que bloquean sus propias peleas.
      const xpExtra = xpExtraRivalDelDia(won, gratis);
      const xpGained = xpPorPelea(me.level, rival.level, won) + xpExtra;
      const grown = addXp(snapshotA, xpGained);
      // La gratis no suma, pero si es la primera del dia pone el contador a cero.
      const fightsToday =
        me.lastFightDay === today ? (gratis ? undefined : { increment: 1 }) : gratis ? 0 : 1;

      await tx.brute.update({
        where: { id: me.id },
        data: {
          xp: grown.brute.xp,
          level: grown.brute.level,
          wins: won ? { increment: 1 } : undefined,
          losses: won ? undefined : { increment: 1 },
          fightsToday,
          lastFightDay: today,
          // Al subir de nivel toca otro rival del dia: `rivalDeHoy` lo elige sin repetir a este.
          rivalDia: grown.levelsGained > 0 ? null : undefined,
          // El arma por sorpresa del nivel 3 entra ya; sus puntos, al elegir la mejora.
          ...(grown.arma !== null && { weapons: grown.brute.weapons }),
          ...rachas.a,
        },
      });
      await tx.brute.update({
        where: { id: rival.id },
        data: {
          ...(won ? { losses: { increment: 1 } } : { wins: { increment: 1 } }),
          ...rachas.b,
        },
      });
      const avances: Avance[] = [];
      if (me.keeperId !== null) {
        const dias = await sumarDiaJugado(tx, me.keeperId, today);
        avances.push(
          { keeperId: me.keeperId, logro: 'dias', valor: dias, dia: today },
          { keeperId: me.keeperId, logro: 'nivel', valor: grown.brute.level, dia: today },
        );
      }
      const ganador = won ? me : rival;
      const deQuien = ganador.keeperId;
      if (deQuien !== null) {
        const victoria = avancesDeVictoria({
          lado: result.winner,
          nivel: ganador.level,
          nivelRival: (won ? rival : me).level,
          racha: (won ? rachas.a : rachas.b).racha,
          rachaDelRival: (won ? rival : me).racha,
          contraElRival: won ? antesRivalAB : antesRivalBA,
          log: result.log,
        });
        avances.push(...victoria.map((v) => ({ ...v, keeperId: deQuien, dia: today })));
      }
      // El nivel nunca baja: cada recluta llega una sola vez.
      if (
        grown.levelsGained > 0 &&
        grown.brute.level === NIVEL_DEL_RECLUTA &&
        me.masterId !== null
      ) {
        const maestro = await tx.brute.findUnique({ where: { id: me.masterId } });
        if (maestro !== null && maestro.keeperId !== null && maestro.keeperId !== me.keeperId)
          avances.push({ keeperId: maestro.keeperId, logro: 'reclutas', valor: 1, dia: today });
      }
      const logros = await apuntarLogros(tx, avances);
      await tx.rachaRival.upsert({
        where: { desdeId_contraId: { desdeId: me.id, contraId: rival.id } },
        create: { desdeId: me.id, contraId: rival.id, racha: rachas.rivalAB },
        update: { racha: rachas.rivalAB },
      });
      await tx.rachaRival.upsert({
        where: { desdeId_contraId: { desdeId: rival.id, contraId: me.id } },
        create: { desdeId: rival.id, contraId: me.id, racha: rachas.rivalBA },
        update: { racha: rachas.rivalBA },
      });

      if (grown.levelsGained > 0) {
        // addXp sube como mucho un nivel por pelea: nunca hay dos mejoras pendientes.
        const armas = armasAElegir(grown.brute) ?? [];
        await tx.levelUpChoice.create({
          data: {
            bruteId: me.id,
            level: grown.brute.level,
            options: asJson(rollLevelUpOptions(grown.brute, armas)),
            armas,
            recibida: grown.arma,
          },
        });
      }

      const puntos = puntosDe(ataques, {
        peleon: me.id,
        dueno: me.keeperId,
        rival: rival.id,
        nivel: me.level,
        nivelActual: me.level,
        nivelRival: rival.level,
        gano: won,
        gratis,
        precio,
      });
      return {
        fightId: fight.id,
        won,
        xpGained,
        xpExtra,
        puntos,
        precio,
        leveledUp: grown.levelsGained > 0,
        logros: logros
          .filter((l) => l.keeperId === me.keeperId)
          .map(({ logro, nivel }) => ({ logro, nivel })),
        nuevos: logros,
      };
    });
    registrarLogros(nuevos);
    return resultado;
  });

  app.get('/api/brutes/:slug/level-up', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const row = await loadOwnBrute(request, slug);
    if (row.levelUpChoice === null) throw new HttpError(404, 'No tienes ninguna mejora pendiente');
    if (row.levelUpChoice.dejarManas) return { dejarManas: true };
    const { level, options, armas, recibida } = row.levelUpChoice;
    return { level, options: parseOptions(options), armas, recibida };
  });

  app.post('/api/brutes/:slug/level-up', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { choiceIndex, armaIndex, puntoArma, puntoMejora } = levelUpBody.parse(request.body);
    await loadOwnBrute(request, slug);

    const { saved, anotar } = await prisma.$transaction(async (tx) => {
      const row = await tx.brute.findUnique({ where: { slug }, include: bruteInclude });
      if (row?.levelUpChoice == null)
        throw new HttpError(404, 'No tienes ninguna mejora pendiente');

      if (row.levelUpChoice.dejarManas)
        throw new HttpError(409, 'Antes tienes que elegir qué mañas se quedan. Recarga la página.');

      const { armas, recibida } = row.levelUpChoice;
      const arma = armaIndex === undefined ? undefined : armas[armaIndex];
      // Tambien una pagina abierta de antes de que hubiera armas que elegir.
      if (armas.length > 0 && arma === undefined)
        throw new HttpError(400, 'Falta elegir el arma. Recarga la página y vuelve a probar.');

      const opciones = parseOptions(row.levelUpChoice.options);
      const chosen = opciones[choiceIndex];
      const deArma = arma !== undefined || recibida !== null;
      if ((deArma && puntoArma === undefined) || (chosen.type === 'weapon' && !puntoMejora))
        throw new HttpError(400, 'Falta elegir qué sube el arma. Recarga la página.');

      const brute = toEngineBrute(row);
      // Primero el arma: si la mejora es otra, cuenta como una mas y trae los puntos que toca.
      const armado =
        puntoArma === undefined
          ? brute
          : arma !== undefined
            ? applyLevelUpOption(brute, { type: 'weapon', id: arma }, puntoArma)
            : recibida !== null
              ? puntuarArma(brute, recibida, puntoArma)
              : brute;
      const updated = applyLevelUpOption(armado, chosen, puntoMejora);

      await tx.levelUpChoice.delete({ where: { id: row.levelUpChoice.id } });
      const saved = await tx.brute.update({
        where: { id: row.id },
        data: fuerzaYEquipo(updated),
        include: bruteInclude,
      });
      return {
        saved,
        anotar: {
          tipo: 'mejora',
          slug,
          nivel: row.levelUpChoice.level,
          motor: ENGINE_VERSION,
          opciones,
          elegida: chosen,
          puntoMejora,
          armas,
          arma,
          recibida,
          puntoArma,
          antes: fuerzaYEquipo(brute),
        },
      };
    });
    // Fuera de la transaccion: solo se anota lo que ha quedado guardado.
    await anotarMejora(request.log, anotar);
    return { brute: await perfilMio(saved) };
  });

  // --- Mañas: la eleccion unica de quien tenia mas de las que caben ---

  app.post('/api/brutes/:slug/manas', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { quedan } = manasBody.parse(request.body);
    const { id } = await loadOwnBrute(request, slug);

    const { saved, anotar } = await prisma.$transaction(async (tx) => {
      // Quita la marca lo primero: dos pestanas a la vez no cobran los puntos dos veces.
      const { count } = await tx.levelUpChoice.updateMany({
        where: { bruteId: id, dejarManas: true },
        data: { dejarManas: false },
      });
      if (count === 0) throw new HttpError(409, 'Este peleón ya eligió sus mañas');

      const row = await tx.brute.findUniqueOrThrow({ where: { id }, include: bruteInclude });
      const antes = toEngineBrute(row);
      const elegido = dejarManas(antes, quedan);
      if (elegido === null) throw new HttpError(400, 'Elige justo las mañas que caben');

      // Detras puede haber una mejora de verdad: esa se queda esperando.
      await tx.levelUpChoice.deleteMany({ where: { bruteId: id, options: { equals: [] } } });
      const saved = await tx.brute.update({
        where: { id },
        data: {
          ...fuerzaYEquipo(elegido),
          ...(elegido.manejo && { manejo: asJson(elegido.manejo) }),
        },
        include: bruteInclude,
      });
      return {
        saved,
        anotar: {
          tipo: 'manas',
          slug,
          nivel: row.level,
          motor: ENGINE_VERSION,
          quedan,
          soltadas: antes.skills.filter((m) => !quedan.includes(m)),
          antes: fuerzaYEquipo(antes),
        },
      };
    });
    await anotarMejora(request.log, anotar);
    return { brute: await perfilMio(saved) };
  });

  // --- Puntos: los de las armas que ya tenia al salir el motor 9 ---

  app.post('/api/brutes/:slug/puntos', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const reparto = puntosBody.parse(request.body);
    const row = await loadOwnBrute(request, slug);
    const { id, puntosPorRepartir } = row;
    if (puntosPorRepartir === 0) throw new HttpError(409, 'Este peleón ya repartió sus puntos');
    const total = STATS.reduce((suma, stat) => suma + reparto[stat], 0);
    if (total !== puntosPorRepartir) throw new HttpError(400, 'Reparte todos los puntos');

    // De una sola vez y solo si siguen ahi: dos pestanas no los cobran dos veces.
    const { count } = await prisma.brute.updateMany({
      where: { id, puntosPorRepartir: total },
      data: {
        puntosPorRepartir: 0,
        endurance: { increment: reparto.endurance },
        strength: { increment: reparto.strength },
        agility: { increment: reparto.agility },
        speed: { increment: reparto.speed },
      },
    });
    if (count === 0) throw new HttpError(409, 'Este peleón ya repartió sus puntos');
    await anotarMejora(request.log, {
      tipo: 'puntos',
      slug,
      nivel: row.level,
      motor: ENGINE_VERSION,
      reparto,
      antes: fuerzaYEquipo(toEngineBrute(row)),
    });
    return {
      brute: await perfilMio(
        await prisma.brute.findUniqueOrThrow({ where: { id }, include: bruteInclude }),
      ),
    };
  });

  // --- Aspecto: un solo cambio, para siempre ---

  app.post('/api/brutes/:slug/appearance', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const aspecto = aspectoBody.parse(request.body);
    const { id, appearance: antes } = await loadOwnBrute(request, slug);

    // De una vez y solo si sigue ahi: dos pestanas no lo gastan dos veces.
    const { count } = await prisma.brute.updateMany({
      where: { id, cambioAspecto: true, isBot: false },
      data: { appearance: asJson(aspecto), cambioAspecto: false },
    });
    if (count === 0) throw new HttpError(409, 'Este peleón ya cambió de aspecto');
    await anotarMejora(request.log, {
      tipo: 'aspecto',
      slug,
      alCrear: false,
      antes,
      despues: aspecto,
    });
    return {
      brute: await perfilMio(
        await prisma.brute.findUniqueOrThrow({ where: { id }, include: bruteInclude }),
      ),
    };
  });

  // --- Manejo de armas: solo lo ve y lo cambia su dueno ---

  app.get('/api/brutes/:slug/manejo', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const brute = toEngineBrute(await loadOwnBrute(request, slug));
    return normalizarManejo(brute, brute.manejo ?? manejoSchema.parse({}));
  });

  app.post('/api/brutes/:slug/manejo', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const pedido = manejoSchema.parse(request.body);
    const row = await loadOwnBrute(request, slug);
    const manejo = normalizarManejo(row, pedido);
    // Solo su columna: una pelea a la vez escribe las demas.
    await prisma.brute.update({ where: { id: row.id }, data: { manejo: asJson(manejo) } });
    return manejo;
  });

  // --- Moderacion (PLAN.md §11) ---

  app.post('/api/reports', strictLimit, async (request, reply) => {
    const { slug, reason } = reportBody.parse(request.body);
    const row = await loadBrute(slug);
    const haceUnaHora = new Date(Date.now() - HORA_MS);
    // Repetir la denuncia no la hace pesar mas: se responde igual y no se guarda.
    const repetida = await prisma.report.count({
      where: { bruteId: row.id, ip: request.ip, createdAt: { gt: new Date(Date.now() - DIA_MS) } },
    });
    if (repetida > 0) return reply.code(201).send({ ok: true });
    // El limite por IP no para a quien reparte entre muchas: un tope entre todos.
    if (
      (await prisma.report.count({ where: { createdAt: { gt: haceUnaHora } } })) >=
      REPORTES_POR_HORA
    ) {
      throw new HttpError(429, 'Ahora mismo no podemos recibir más denuncias. Prueba más tarde.');
    }
    await prisma.report.create({ data: { bruteId: row.id, reason, ip: request.ip } });
    return reply.code(201).send({ ok: true });
  });

  // --- Reportes de la beta ---

  app.post('/api/feedback', strictLimit, async (request, reply) => {
    const parsed = feedbackBody.parse(request.body);
    // /claim/<token> y /entrar/<token> llevan una llave: no se guarda ni viaja a ntfy,
    // ni en la pagina ni pegada en el texto.
    const body = {
      ...parsed,
      page: redactarTokens(parsed.page),
      message: redactarEnTexto(parsed.message),
      ...(parsed.contact === undefined ? {} : { contact: redactarEnTexto(parsed.contact) }),
    };
    const keeperId = await currentKeeperId(request);
    const haceUnaHora = new Date(Date.now() - HORA_MS);
    // El mismo mensaje dos veces (doble clic, reintento) se guarda y se avisa una vez.
    const repetido = await prisma.feedback.count({
      where: {
        message: body.message,
        createdAt: { gt: haceUnaHora },
        ...(keeperId === null ? { ip: request.ip } : { keeperId }),
      },
    });
    if (repetido > 0) return reply.code(201).send({ ok: true });
    if (
      (await prisma.feedback.count({ where: { createdAt: { gt: haceUnaHora } } })) >=
      FEEDBACK_POR_HORA
    ) {
      throw new HttpError(429, 'Ahora mismo no podemos recibir más opiniones. Prueba más tarde.');
    }
    await prisma.feedback.create({
      data: {
        ...body,
        userAgent: request.headers['user-agent']?.slice(0, 300) ?? null,
        keeperId,
        ip: request.ip,
      },
    });
    // Sin esperar: el reporte ya esta guardado y ntfy no debe frenar la respuesta.
    avisarReporte(body).catch((err: unknown) => {
      request.log.warn({ err }, 'no se pudo avisar del reporte por ntfy');
    });
    return reply.code(201).send({ ok: true });
  });
}
