/**
 * Endpoints de PLAN.md §8. Aqui no hay ninguna regla de juego: todo lo que
 * decide viene de `@camorra/engine`.
 */
import { randomInt } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { FastifyError, FastifyInstance, FastifyRequest } from 'fastify';
import {
  actualizarRachas,
  addXp,
  applyLevelUpOption,
  chooseOutfit,
  RACHA_VISIBLE,
  rachaCortada,
  createBrute,
  ENGINE_VERSION,
  GIGANTE_DESDE,
  NIVELES_ABAJO,
  NIVELES_ARRIBA,
  outfitPending,
  puedeAtacar,
  rollLevelUpOptions,
  simulate,
  type LevelUpOption,
} from '@camorra/engine';
import {
  ARENA_RIVALES,
  banBruteBody,
  claimBody,
  createBruteBody,
  disableBruteBody,
  feedbackBody,
  levelUpBody,
  levelUpOptionSchema,
  outfitBody,
  reclutasSchema,
  type Reclutas,
  opponentsQuery,
  reportBody,
  startFightBody,
} from '@camorra/shared';
import { z } from 'zod';
import {
  asJson,
  fightsLeftToday,
  gameDay,
  prisma,
  rowToProfile,
  snapshotToProfile,
  toEngineBrute,
} from './db.js';
import { currentKeeperId, hashToken, newToken, requireKeeperId } from './keeper.js';
import { checkName } from './names.js';
import { proponerNombre } from './nombresPropuestos.js';
import { sumarDiaJugado } from './diasSeguidos.js';
import { avisarReporte } from './notify.js';
import { redactarEnTexto, redactarTokens } from './redact.js';
import { soltarReclutasPropios } from './reclutas.js';

const slugParams = z.object({ slug: z.string().min(1) });
const idParams = z.object({ id: z.string().min(1) });

export const bruteInclude = {
  levelUpChoice: true,
  // El recuento de pupilos decide cuantas peleas diarias tiene.
  _count: { select: { pupils: true } },
  master: { select: { name: true, slug: true } },
  statusHistory: {
    orderBy: { createdAt: 'asc' },
    take: 50,
  },
} as const;

/** Primero el nivel, luego las victorias, y a igualdad el mas veterano. */
const ORDEN_RANKING = [
  { level: 'desc' },
  { wins: 'desc' },
  { createdAt: 'asc' },
] satisfies Prisma.BruteOrderByWithRelationInput[];

/**
 * Cuantos van por delante, mas uno. Es una consulta extra por ficha vista.
 * ponytail: cuenta sobre el indice (isBot, level); si algun dia hay muchos
 * jugadores, guardar el puesto y recalcularlo al terminar un combate.
 */
async function puestoDe(row: { level: number; wins: number; createdAt: Date }): Promise<number> {
  // Mismo orden que ORDEN_RANKING, desempate incluido. Sin el, la ficha daba un
  // puesto mejor que el de la lista a quien empataba con otros mas veteranos.
  const porDelante = await prisma.brute.count({
    where: {
      isBot: false,
      OR: [
        { level: { gt: row.level } },
        { level: row.level, wins: { gt: row.wins } },
        { level: row.level, wins: row.wins, createdAt: { lt: row.createdAt } },
      ],
    },
  });
  return porDelante + 1;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Las rachas con detalle de la ficha: contra quien gana o pierde seguido (solo personas). */
async function detalleRachas(row: {
  id: string;
  mejorRacha: number;
  matagigantes: number;
  mejorMatagigantes: number;
}) {
  const contra = (racha: Prisma.IntFilter, orden: 'asc' | 'desc') =>
    prisma.rachaRival
      .findMany({
        where: { desdeId: row.id, racha, contra: { isBot: false } },
        orderBy: { racha: orden },
        take: 5,
        include: { contra: { select: { name: true, slug: true } } },
      })
      .then((filas) =>
        filas.map((f) => ({ name: f.contra.name, slug: f.contra.slug, racha: f.racha })),
      );
  const [domina, bestiaNegra] = await Promise.all([
    contra({ gte: RACHA_VISIBLE }, 'desc'),
    contra({ lte: -RACHA_VISIBLE }, 'asc'),
  ]);
  return {
    mejorRacha: row.mejorRacha,
    matagigantes: row.matagigantes,
    mejorMatagigantes: row.mejorMatagigantes,
    domina,
    bestiaNegra,
  };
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
    if (error instanceof z.ZodError) {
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
    const { name, gender, masterSlug } = createBruteBody.parse(request.body);
    const check = checkName(name);
    if (!check.ok) throw new HttpError(400, check.reason);

    const COGIDO = 'Ese nombre ya está cogido. Prueba con otro o añádele un mote.';
    const taken = await prisma.brute.findUnique({ where: { slug: check.slug } });
    if (taken !== null) throw new HttpError(409, COGIDO);

    const keeperId = await requireKeeperId(request, reply);
    const brute = createBrute(name.trim(), gender);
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
        },
        include: bruteInclude,
      })
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, COGIDO);
        throw error;
      });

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
    return { brute: rowToProfile(row), tuyo, enCuenta: !tuyo && (await enCuenta(row.keeperId)) };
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
    if (row.keeperId === keeperId) return { brute: rowToProfile(row), claimUrl: null };
    // Con cuenta, el peleon se juega entrando en ella: un enlace viejo, guardado o
    // filtrado, no lo saca de alli.
    if (await enCuenta(row.keeperId)) {
      throw new HttpError(409, 'Ese peleón está en una cuenta. Entra en ella para jugarlo.');
    }

    // El enlace cambia al reclamar: quien tuviera el viejo no puede llevarselo de
    // vuelta. Condicionado al enlace viejo: con dos a la vez, solo uno lo gasta.
    const nuevo = newToken();
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.brute.updateMany({
        where: { id: row.id, claimTokenHash: hashToken(token) },
        data: { keeperId, claimTokenHash: hashToken(nuevo) },
      });
      if (count !== 1) throw new HttpError(404, 'Ese enlace no vale');
      await soltarReclutasPropios(tx, keeperId);
    });
    const updated = await prisma.brute.findUniqueOrThrow({
      where: { id: row.id },
      include: bruteInclude,
    });
    return { brute: rowToProfile(updated), claimUrl: `/claim/${nuevo}` };
  });

  /** Quienes entraron con el enlace de alguno de los peleones de este guardian. */
  app.get('/api/reclutas', async (request): Promise<Reclutas> => {
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return { reclutas: [] };
    const filas = await prisma.brute.findMany({
      where: { master: { keeperId }, status: 'ACTIVE' },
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
    const row = await loadBrute(slug);
    // Los bots no compiten en el ranking ni llevan rachas: sin puesto ni detalle.
    if (row.isBot) return rowToProfile(row);
    const [rank, rachas] = await Promise.all([puestoDe(row), detalleRachas(row)]);
    return rowToProfile(row, { rank, rachas });
  });

  app.get('/api/ranking', async (request) => {
    const { limit } = z
      .object({ limit: z.coerce.number().int().min(1).max(100).default(50) })
      .parse(request.query);

    const [brutes, total] = await Promise.all([
      prisma.brute.findMany({
        where: { isBot: false, status: 'ACTIVE' },
        orderBy: ORDEN_RANKING,
        take: limit,
      }),
      prisma.brute.count({ where: { isBot: false, status: 'ACTIVE' } }),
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
      })),
      total,
    };
  });

  app.get('/api/brutes/:slug/fights', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { cursor, limit } = z
      .object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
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
    const fights = await prisma.fight.findMany({
      where: { OR: [{ bruteAId: row.id }, { bruteBId: row.id }] },
      include: { bruteA: true, bruteB: true },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
    });

    const page = fights.slice(0, limit);
    return {
      fights: page.map((fight) => {
        const atacaste = fight.bruteAId === row.id;
        const opponent = atacaste ? fight.bruteB : fight.bruteA;
        const won = fight.winnerId === row.id;
        return {
          id: fight.id,
          createdAt: fight.createdAt.toISOString(),
          opponent: { name: opponent.name, slug: opponent.slug, level: opponent.level },
          won,
          atacaste,
          rachaCortada: rachaCortada(won, atacaste ? fight.rachaAntesA : fight.rachaAntesB),
        };
      }),
      nextCursor: fights.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  });

  app.get('/api/fights/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const fight = await prisma.fight.findUnique({
      where: { id },
      include: { bruteA: { select: { isBot: true } }, bruteB: { select: { isBot: true } } },
    });
    if (fight === null) throw new HttpError(404, 'Combate no encontrado');

    return {
      id: fight.id,
      createdAt: fight.createdAt.toISOString(),
      seed: fight.seed,
      engineVersion: fight.engineVersion,
      winner: fight.winnerId === fight.bruteAId ? 'A' : 'B',
      snapshotA: snapshotToProfile(toEngineBrute(fight.snapshotA as never)),
      snapshotB: snapshotToProfile(toEngineBrute(fight.snapshotB as never)),
      rachas: {
        antesA: fight.rachaAntesA,
        antesB: fight.rachaAntesB,
        matagigantesAntesA: fight.matagigantesAntesA,
        matagigantesAntesB: fight.matagigantesAntesB,
        rivalAntesAB: fight.rivalAntesAB,
      },
      botA: fight.bruteA.isBot,
      botB: fight.bruteB.isBot,
      log: fight.log,
    };
  });

  // --- Acciones del duenio ---

  app.get('/api/brutes/:slug/opponents', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { solo, excluir } = opponentsQuery.parse(request.query);
    const row = await loadOwnBrute(request, slug);

    // ponytail: ORDER BY random() escanea los candidatos; con muchos luchadores
    // por nivel, cambiar a un salto por offset aleatorio.
    // Primero la gente, luego bots para rellenar: el juego es pelear con otros
    // jugadores y los bots estan para que nunca falte rival. Con `solo=bots`,
    // solo bots: es la pestana para entrenar.
    const buscar = (desde: number, hasta: number, limite: number) =>
      solo === 'bots'
        ? prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Brute"
      WHERE level BETWEEN ${desde} AND ${hasta}
        AND "isBot" = true
        AND "status" = 'ACTIVE'
        AND slug <> ALL(${excluir}::text[])
      ORDER BY random() LIMIT ${limite}`
        : prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Brute"
      WHERE level BETWEEN ${desde} AND ${hasta}
        AND id <> ${row.id}
        AND ("keeperId" IS NULL OR "keeperId" <> ${row.keeperId ?? ''})
        AND "status" = 'ACTIVE'
        AND slug <> ALL(${excluir}::text[])
      ORDER BY "isBot" ASC, random() LIMIT ${limite}`;

    // El ultimo hueco es para un gigante, si lo hay: un riesgo que se elige, no
    // algo que llene la arena. Sin gigante, seis rivales de tu nivel. Las tandas
    // de "Mostrar mas" (con `excluir`) no traen gigante: uno por visita basta.
    const otraTanda = excluir.length > 0;
    const gigante = otraTanda
      ? []
      : await buscar(row.level + GIGANTE_DESDE, row.level + NIVELES_ARRIBA, 1);
    const normales = await buscar(
      row.level - NIVELES_ABAJO,
      row.level + GIGANTE_DESDE - 1,
      ARENA_RIVALES - gigante.length,
    );
    const opponents = [...normales, ...gigante];

    const rows = await prisma.brute.findMany({
      where: { id: { in: opponents.map((o) => o.id) } },
      include: bruteInclude,
    });
    // findMany no conserva el orden del IN, y ese orden es el que pone delante
    // a los jugadores.
    const porId = new Map(rows.map((r) => [r.id, r]));
    return {
      opponents: opponents
        .map((o) => porId.get(o.id))
        .filter((r) => r !== undefined)
        .map((row) => rowToProfile(row)),
    };
  });

  app.post('/api/brutes/:slug/fights', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { opponentSlug } = startFightBody.parse(request.body);
    await loadOwnBrute(request, slug);

    // Todo dentro de la transaccion: los limites se comprueban sobre lo que se escribe.
    return prisma.$transaction(async (tx) => {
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
      if (fightsLeftToday(me, me._count.pupils) <= 0) {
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

      const snapshotA = toEngineBrute(me);
      const snapshotB = toEngineBrute(rival);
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
        },
      });

      // XP solo para quien ataca; el record se apunta a los dos. Si el defensor
      // ganase XP acabaria con mejoras pendientes que bloquean sus propias peleas.
      const xpGained = won ? 2 : 1;
      const grown = addXp(snapshotA, xpGained);
      const today = gameDay();

      await tx.brute.update({
        where: { id: me.id },
        data: {
          xp: grown.brute.xp,
          level: grown.brute.level,
          wins: won ? { increment: 1 } : undefined,
          losses: won ? undefined : { increment: 1 },
          fightsToday: me.lastFightDay === today ? { increment: 1 } : 1,
          lastFightDay: today,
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
      if (me.keeperId !== null) await sumarDiaJugado(tx, me.keeperId, today);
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
        await tx.levelUpChoice.create({
          data: {
            bruteId: me.id,
            level: grown.brute.level,
            options: asJson(rollLevelUpOptions(grown.brute)),
          },
        });
      }

      return {
        fightId: fight.id,
        won,
        xpGained,
        leveledUp: grown.levelsGained > 0,
      };
    });
  });

  app.get('/api/brutes/:slug/level-up', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const row = await loadOwnBrute(request, slug);
    if (row.levelUpChoice === null) throw new HttpError(404, 'No tienes ninguna mejora pendiente');
    return { level: row.levelUpChoice.level, options: parseOptions(row.levelUpChoice.options) };
  });

  app.post('/api/brutes/:slug/level-up', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { choiceIndex } = levelUpBody.parse(request.body);
    await loadOwnBrute(request, slug);

    return prisma.$transaction(async (tx) => {
      const row = await tx.brute.findUnique({ where: { slug }, include: bruteInclude });
      if (row?.levelUpChoice == null)
        throw new HttpError(404, 'No tienes ninguna mejora pendiente');

      const chosen = parseOptions(row.levelUpChoice.options)[choiceIndex];
      const updated = applyLevelUpOption(toEngineBrute(row), chosen);

      await tx.levelUpChoice.delete({ where: { id: row.levelUpChoice.id } });
      const saved = await tx.brute.update({
        where: { id: row.id },
        data: {
          endurance: updated.endurance,
          strength: updated.strength,
          agility: updated.agility,
          speed: updated.speed,
          weapons: updated.weapons,
          skills: updated.skills,
          pets: updated.pets,
        },
        include: bruteInclude,
      });
      return { brute: rowToProfile(saved) };
    });
  });

  // --- Atuendos: la eleccion unica de los peleones de antes ---

  app.post('/api/brutes/:slug/outfit', async (request) => {
    const { slug } = slugParams.parse(request.params);
    const { keep } = outfitBody.parse(request.body);
    await loadOwnBrute(request, slug);

    return prisma.$transaction(async (tx) => {
      // Se relee dentro: dos pestanas que eligen a la vez no pisan la primera eleccion.
      const row = await tx.brute.findUnique({ where: { slug }, include: bruteInclude });
      if (row === null) throw new HttpError(404, 'No hay nadie con ese nombre');
      const brute = toEngineBrute(row);
      if (row.isBot || !outfitPending(brute.appearance, brute.slug))
        throw new HttpError(409, 'Este peleón ya tiene su ropa elegida');

      const saved = await tx.brute.update({
        where: { id: row.id },
        data: { appearance: asJson(chooseOutfit(brute.appearance, brute.slug, keep)) },
        include: bruteInclude,
      });
      return { brute: rowToProfile(saved) };
    });
  });

  // --- Deshabilitar / Habilitar (usuario) ---

  app.post('/api/brutes/:slug/disable', async (request, reply) => {
    const { slug } = slugParams.parse(request.params);
    const { reason } = disableBruteBody.parse(request.body);
    const row = await loadOwnBrute(request, slug);

    if (row.status === 'DISABLED') throw new HttpError(409, 'Este peleón ya está deshabilitado');
    if (row.status === 'BANNED') throw new HttpError(409, 'Este peleón está baneado; solo un admin puede restaurarlo');
    if (row.levelUpChoice !== null) throw new HttpError(409, 'Tienes una mejora pendiente; elige antes de deshabilitar');

    const saved = await prisma.$transaction(async (tx) => {
      const updated = await tx.brute.update({
        where: { id: row.id },
        data: { status: 'DISABLED' },
        include: bruteInclude,
      });
      await tx.bruteStatusHistory.create({
        data: {
          bruteId: row.id,
          status: 'DISABLED',
          initiator: 'USER',
          reason: reason ?? null,
        },
      });
      return updated;
    });

    return reply.code(200).send({ brute: rowToProfile(saved) });
  });

  app.post('/api/brutes/:slug/enable', async (request, reply) => {
    const { slug } = slugParams.parse(request.params);
    const row = await loadOwnBrute(request, slug);

    if (row.status === 'ACTIVE') throw new HttpError(409, 'Este peleón ya está activo');
    if (row.status === 'BANNED') throw new HttpError(409, 'Este peleón está baneado; solo un admin puede restaurarlo');

    const saved = await prisma.$transaction(async (tx) => {
      const updated = await tx.brute.update({
        where: { id: row.id },
        data: { status: 'ACTIVE' },
        include: bruteInclude,
      });
      await tx.bruteStatusHistory.create({
        data: {
          bruteId: row.id,
          status: 'ACTIVE',
          initiator: 'USER',
          reason: null,
        },
      });
      return updated;
    });

    return reply.code(200).send({ brute: rowToProfile(saved) });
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

  // --- Admin: Ban / Unban ---

  app.post('/api/admin/brutes/:slug/ban', async (request, reply) => {
    const { slug } = slugParams.parse(request.params);
    const { reason } = banBruteBody.parse(request.body);
    const row = await loadBrute(slug);

    if (row.status === 'BANNED') throw new HttpError(409, 'Este peleón ya está baneado');

    const saved = await prisma.$transaction(async (tx) => {
      const updated = await tx.brute.update({
        where: { id: row.id },
        data: { status: 'BANNED' },
        include: bruteInclude,
      });
      await tx.bruteStatusHistory.create({
        data: {
          bruteId: row.id,
          status: 'BANNED',
          initiator: 'ADMIN',
          reason,
        },
      });
      return updated;
    });

    return reply.code(200).send({ brute: rowToProfile(saved) });
  });

  app.post('/api/admin/brutes/:slug/unban', async (request, reply) => {
    const { slug } = slugParams.parse(request.params);
    const row = await loadBrute(slug);

    if (row.status !== 'BANNED') throw new HttpError(409, 'Este peleón no está baneado');

    const saved = await prisma.$transaction(async (tx) => {
      const updated = await tx.brute.update({
        where: { id: row.id },
        data: { status: 'ACTIVE' },
        include: bruteInclude,
      });
      await tx.bruteStatusHistory.create({
        data: {
          bruteId: row.id,
          status: 'ACTIVE',
          initiator: 'ADMIN',
          reason: null,
        },
      });
      return updated;
    });

    return reply.code(200).send({ brute: rowToProfile(saved) });
  });

  app.get('/api/admin/brutes/:slug/status-history', async (request) => {
    const { slug } = slugParams.parse(request.params);
    await loadBrute(slug); // valida que existe
    const history = await prisma.bruteStatusHistory.findMany({
      where: { brute: { slug } },
      orderBy: { createdAt: 'asc' },
    });
    return history.map((h) => ({
      status: h.status,
      initiator: h.initiator,
      reason: h.reason,
      createdAt: h.createdAt.toISOString(),
    }));
  });
}
