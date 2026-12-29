/**
 * Combates 2v2. No cuentan para el limite diario ni dan XP ni record, y se
 * guardan aparte (TeamFight): no salen en la ficha de cada peleon. Las reglas
 * de quien entra y contra quien vienen de `@camorra/engine`.
 */
import { randomInt } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  MARGEN_NIVEL_2V2,
  NIVEL_MINIMO_2V2,
  parejasParejas,
  puedeIrAl2v2,
  simulateTeams,
  sumasParejas,
  type Brute,
} from '@camorra/engine';
import { startDuoBody, type DuoBrute, type DuoRival } from '@camorra/shared';
import { z } from 'zod';
import { asJson, prisma, snapshotToProfile, toEngineBrute } from './db.js';
import { currentKeeperId } from './keeper.js';
import { HttpError, loadOwnBrute } from './routes.js';

const idParams = z.object({ id: z.string().min(1) });
const MAX_RIVALES = 6;

interface FilaPeleon {
  id: string;
  name: string;
  slug: string;
  level: number;
  appearance: unknown;
  levelUpChoice: unknown;
}

const conMejora = { levelUpChoice: { select: { id: true } } } as const;

/** Los dos de un lado, por puesto, ya convertidos. Un 2v2 siempre tiene cuatro. */
function pareja<T>(
  fight: { id: string; members: { side: string; slot: number; snapshot: unknown }[] },
  side: string,
  convertir: (brute: Brute) => T,
): [T, T] {
  const [a, b] = fight.members
    .filter((m) => m.side === side)
    .sort((x, y) => x.slot - y.slot)
    .map((m) => convertir(toEngineBrute(m.snapshot as never)));
  if (a === undefined || b === undefined) throw new Error(`2v2 ${fight.id} sin pareja`);
  return [a, b];
}

/** Un 2v2 guardado, listo para verlo; nulo si no existe. Como `repeticion` en el 1v1. */
export async function repeticionDuo(id: string) {
  const fight = await prisma.teamFight.findUnique({
    where: { id },
    include: { members: true },
  });
  if (fight === null) return null;

  return {
    id: fight.id,
    createdAt: fight.createdAt.toISOString(),
    seed: fight.seed,
    engineVersion: fight.engineVersion,
    winner: fight.winner === 'B' ? 'B' : 'A',
    teamA: pareja(fight, 'A', snapshotToProfile),
    teamB: pareja(fight, 'B', snapshotToProfile),
    log: fight.log,
  };
}

const resumen = (brute: Brute) => ({ name: brute.name, slug: brute.slug, level: brute.level });

function aDuoBrute(row: FilaPeleon): DuoBrute {
  const pendiente = row.levelUpChoice != null;
  const brute = toEngineBrute(row as never);
  return {
    name: row.name,
    slug: row.slug,
    level: row.level,
    appearance: brute.appearance,
    pendingLevelUp: pendiente,
    elegible: puedeIrAl2v2(row.level, pendiente),
  };
}

/** Los dos peleones propios del equipo, comprobados: son tuyos y pueden entrar. */
async function cargarEquipo(request: FastifyRequest, slugs: readonly [string, string]) {
  if (slugs[0] === slugs[1]) throw new HttpError(400, 'Elige dos peleones distintos');
  const equipo = await Promise.all(slugs.map((s) => loadOwnBrute(request, s)));
  for (const row of equipo) {
    if (row.level < NIVEL_MINIMO_2V2) {
      throw new HttpError(400, `${row.name} necesita nivel ${NIVEL_MINIMO_2V2} para el 2v2`);
    }
    if (row.levelUpChoice !== null) {
      throw new HttpError(409, `${row.name} tiene una mejora pendiente`);
    }
  }
  const [a, b] = equipo;
  if (a === undefined || b === undefined) throw new HttpError(400, 'Faltan peleones');
  // Los dos de la misma cookie: loadOwnBrute ya lo exige.
  return { equipo: [a, b] as const, keeperId: a.keeperId as string };
}

/** Peleones elegibles de un guardian, con lo que hace falta para ensenarlos. */
async function elegiblesDe(keeperId: string) {
  const rows = await prisma.brute.findMany({
    where: { keeperId, isBot: false, level: { gte: NIVEL_MINIMO_2V2 }, levelUpChoice: null },
    include: conMejora,
    orderBy: { createdAt: 'asc' },
  });
  return rows;
}

export function registerDuos(app: FastifyInstance, { duoLimit }: { duoLimit: number }): void {
  app.get('/api/2v2/me', async (request) => {
    const keeperId = await currentKeeperId(request);
    const rows =
      keeperId === null
        ? []
        : await prisma.brute.findMany({
            where: { keeperId },
            include: conMejora,
            orderBy: { createdAt: 'asc' },
          });
    const peleones = rows.map(aDuoBrute);
    const elegibles = peleones.filter((p) => p.elegible).length;
    return {
      elegible: elegibles >= 2,
      faltan: Math.max(0, 2 - elegibles),
      nivelMinimo: NIVEL_MINIMO_2V2,
      peleones,
    };
  });

  app.get('/api/2v2/rivals', async (request) => {
    const { team } = z
      .object({
        team: z
          .string()
          .transform((v) => v.split(','))
          .pipe(z.tuple([z.string().min(1), z.string().min(1)])),
      })
      .parse(request.query);
    const { equipo, keeperId } = await cargarEquipo(request, team);
    const suma = equipo[0].level + equipo[1].level;
    const desde = suma - MARGEN_NIVEL_2V2;
    const hasta = suma + MARGEN_NIVEL_2V2;

    // Guardianes con alguna pareja elegible de su nivel. Primero la gente: los
    // bots solo rellenan, como en el 1v1.
    // ponytail: el cruce de peleones de un mismo guardian crece con el cuadrado
    // de los que tiene; con muchos jugadores, precalcular el nivel por guardian.
    const guardianes = await prisma.$queryRaw<{ keeperId: string }[]>`
      SELECT b1."keeperId" FROM "Brute" b1
      JOIN "Brute" b2 ON b2."keeperId" = b1."keeperId" AND b2.id > b1.id
      WHERE b1."keeperId" IS NOT NULL AND b1."keeperId" <> ${keeperId}
        AND NOT b1."isBot" AND NOT b2."isBot"
        AND b1.level >= ${NIVEL_MINIMO_2V2} AND b2.level >= ${NIVEL_MINIMO_2V2}
        AND b1.level + b2.level BETWEEN ${desde} AND ${hasta}
        AND NOT EXISTS (
          SELECT 1 FROM "LevelUpChoice" c WHERE c."bruteId" IN (b1.id, b2.id))
      GROUP BY b1."keeperId"
      ORDER BY random() LIMIT ${MAX_RIVALES}`;

    const rivals: DuoRival[] = [];
    for (const { keeperId: suyo } of guardianes) {
      const peleones = await elegiblesDe(suyo);
      const ref = peleones[0];
      if (ref === undefined) continue;
      rivals.push({ rival: { ref: ref.slug }, bots: false, peleones: peleones.map(aDuoBrute) });
    }

    const faltan = MAX_RIVALES - rivals.length;
    if (faltan > 0) {
      // Parejas de bots distintas: cada bot sale una vez como mucho.
      const parejas = await prisma.$queryRaw<{ a: string; b: string }[]>`
        SELECT b1.id AS a, b2.id AS b FROM "Brute" b1
        JOIN "Brute" b2 ON b2.id > b1.id
        WHERE b1."isBot" AND b2."isBot"
          AND b1.level >= ${NIVEL_MINIMO_2V2} AND b2.level >= ${NIVEL_MINIMO_2V2}
          AND b1.level + b2.level BETWEEN ${desde} AND ${hasta}
        ORDER BY random() LIMIT ${faltan * 4}`;
      const usados = new Set<string>();
      const elegidas = parejas
        .filter((p) => {
          if (usados.has(p.a) || usados.has(p.b)) return false;
          usados.add(p.a);
          usados.add(p.b);
          return true;
        })
        .slice(0, faltan);
      const bots = await prisma.brute.findMany({
        where: { id: { in: [...usados] } },
        include: conMejora,
      });
      const porId = new Map(bots.map((b) => [b.id, b]));
      for (const { a, b } of elegidas) {
        const ba = porId.get(a);
        const bb = porId.get(b);
        if (ba === undefined || bb === undefined) continue;
        rivals.push({
          rival: { bots: [ba.slug, bb.slug] },
          bots: true,
          peleones: [aDuoBrute(ba), aDuoBrute(bb)],
        });
      }
    }

    return { rivals };
  });

  app.post(
    '/api/2v2',
    { config: { rateLimit: { max: duoLimit, timeWindow: '1 minute' } } },
    async (request) => {
      const { team, rival } = startDuoBody.parse(request.body);
      const { equipo, keeperId } = await cargarEquipo(request, team);
      const suma = equipo[0].level + equipo[1].level;

      let rivales: [Brute, Brute];
      let rivalKeeperId: string | null;
      let rivalesIds: [string, string];
      if ('ref' in rival) {
        const ref = await prisma.brute.findUnique({ where: { slug: rival.ref } });
        if (ref === null || ref.keeperId === null || ref.isBot) {
          throw new HttpError(404, 'Ese rival no existe');
        }
        if (ref.keeperId === keeperId) throw new HttpError(400, 'No puedes retarte a ti mismo');
        const parejas = parejasParejas(suma, await elegiblesDe(ref.keeperId));
        const pareja = parejas[randomInt(0, Math.max(1, parejas.length))];
        if (pareja === undefined) {
          throw new HttpError(400, 'Ese rival ya no tiene una pareja de tu nivel');
        }
        rivales = [toEngineBrute(pareja[0]), toEngineBrute(pareja[1])];
        rivalesIds = [pareja[0].id, pareja[1].id];
        rivalKeeperId = ref.keeperId;
      } else {
        const [sa, sb] = rival.bots;
        if (sa === sb) throw new HttpError(400, 'Elige dos rivales distintos');
        const bots = await prisma.brute.findMany({ where: { slug: { in: [sa, sb] } } });
        const ba = bots.find((b) => b.slug === sa);
        const bb = bots.find((b) => b.slug === sb);
        if (ba === undefined || bb === undefined || !ba.isBot || !bb.isBot) {
          throw new HttpError(404, 'Ese rival no existe');
        }
        if (
          !puedeIrAl2v2(ba.level, false) ||
          !puedeIrAl2v2(bb.level, false) ||
          !sumasParejas(suma, ba.level + bb.level)
        ) {
          throw new HttpError(400, 'Esos rivales no son de tu nivel');
        }
        rivales = [toEngineBrute(ba), toEngineBrute(bb)];
        rivalesIds = [ba.id, bb.id];
        rivalKeeperId = null;
      }

      const mios: [Brute, Brute] = [toEngineBrute(equipo[0]), toEngineBrute(equipo[1])];
      const seed = randomInt(0, 2 ** 31 - 1);
      const result = simulateTeams(mios, rivales, seed);

      // Una sola escritura: nada de XP, record ni peleas del dia.
      const fight = await prisma.teamFight.create({
        data: {
          challengerKeeperId: keeperId,
          rivalKeeperId,
          winner: result.winner,
          seed,
          engineVersion: result.engineVersion,
          log: asJson(result.log),
          members: {
            create: [
              { bruteId: equipo[0].id, side: 'A', slot: 0, snapshot: asJson(mios[0]) },
              { bruteId: equipo[1].id, side: 'A', slot: 1, snapshot: asJson(mios[1]) },
              { bruteId: rivalesIds[0], side: 'B', slot: 0, snapshot: asJson(rivales[0]) },
              { bruteId: rivalesIds[1], side: 'B', slot: 1, snapshot: asJson(rivales[1]) },
            ],
          },
        },
      });
      return { id: fight.id, won: result.winner === 'A' };
    },
  );

  app.get('/api/2v2', async (request) => {
    const { cursor, limit } = z
      .object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .parse(request.query);
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return { fights: [], nextCursor: null };

    const fights = await prisma.teamFight.findMany({
      where: { OR: [{ challengerKeeperId: keeperId }, { rivalKeeperId: keeperId }] },
      include: { members: true },
      // Pesa varios KB por combate y solo lo usa la repeticion.
      omit: { log: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
    });

    const page = fights.slice(0, limit);
    return {
      fights: page.map((fight) => {
        const retado = fight.challengerKeeperId !== keeperId;
        const miLado = retado ? 'B' : 'A';
        return {
          id: fight.id,
          createdAt: fight.createdAt.toISOString(),
          retado,
          won: fight.winner === miLado,
          mios: pareja(fight, miLado, resumen),
          rivales: pareja(fight, miLado === 'A' ? 'B' : 'A', resumen),
        };
      }),
      nextCursor: fights.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  });

  app.get('/api/2v2/:id', async (request) => {
    const { id } = idParams.parse(request.params);
    const fight = await repeticionDuo(id);
    if (fight === null) throw new HttpError(404, 'Combate no encontrado');
    return fight;
  });
}
