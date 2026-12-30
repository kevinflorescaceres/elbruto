/**
 * Las tablas del dia, una por tramo de nivel. Quien va en cual, que cuenta y en que
 * orden lo decide el motor; los ataques se leen en `tablas.ts`.
 */
import type { FastifyInstance } from 'fastify';
import {
  ataquesQueQuedan,
  DIAS_SIN_PELEAR,
  faltanParaPodio,
  PELDANOS,
  PELEAS_PARA_TEMIDO,
  RACHA_VISIBLE,
  TRAMOS,
  tramoDeNivel,
  type Cinta,
  type FilaTabla,
  type TramoId,
} from '@camorra/engine';
import {
  appearanceSchema,
  type Altos,
  type Buscados,
  type Defensas,
  type FilaTramo,
  type RankingHoy,
  type Rankings,
  type Temidos,
} from '@camorra/shared';
import { gameDay, limitesDelDia, nextReset, prisma } from './db.js';
import { currentKeeperId } from './keeper.js';
import { cintasDe, podioDeAyer } from './podios.js';
import { tablasDeHoy } from './tablas.js';

/** Filas de cada tabla. */
export const RANKINGS_MAX = 10;
/** Filas del ranking de hoy, como el historico. */
export const RANKING_HOY_MAX = 50;
/** Caras de cada peldano de los mas altos. */
export const PELDANO_MAX = 24;

const DATOS_FILA = {
  id: true,
  name: true,
  slug: true,
  level: true,
  keeperId: true,
  appearance: true,
} as const;

interface Peleon {
  id: string;
  name: string;
  slug: string;
  level: number;
  keeperId: string | null;
  appearance: unknown;
}

const aFila = (
  b: Peleon,
  f: FilaTabla | undefined,
  cintas: ReadonlyMap<string, Cinta>,
): FilaTramo => ({
  rank: f?.rank ?? null,
  name: b.name,
  slug: b.slug,
  level: b.level,
  wins: f?.wins ?? 0,
  losses: f?.losses ?? 0,
  puntos: f?.puntos ?? 0,
  bajoAlPrimero: f?.bajoAlPrimero ?? false,
  appearance: appearanceSchema.parse(b.appearance),
  cinta: cintas.get(b.id) ?? null,
});

interface Puesto extends Peleon {
  rank: number;
  total: number;
}

interface FilaHoy extends Puesto {
  wins: number;
  losses: number;
}

interface FilaBuscado extends FilaHoy {
  rivales: number;
}

interface FilaDefensas extends Puesto {
  defensas: number;
}

/** Los primeros de hoy y todos los de `keeperId`, con su puesto entre todos. */
function filasDeHoy(keeperId: string | null): Promise<FilaHoy[]> {
  const { desde, hasta } = limitesDelDia(gameDay());
  return prisma.$queryRaw<FilaHoy[]>`
    WITH lados AS (
      SELECT "bruteAId" AS id, "winnerId" = "bruteAId" AS gano FROM "Fight"
      WHERE "createdAt" >= ${desde} AND "createdAt" < ${hasta}
      UNION ALL
      SELECT "bruteBId", "winnerId" = "bruteBId" FROM "Fight"
      WHERE "createdAt" >= ${desde} AND "createdAt" < ${hasta}
    ), cuentas AS (
      SELECT id, (COUNT(*) FILTER (WHERE gano))::int AS wins,
        (COUNT(*) FILTER (WHERE NOT gano))::int AS losses
      FROM lados GROUP BY id
    ), tabla AS (
      SELECT b.id, b.name, b.slug, b.level, b."keeperId", b.appearance, c.wins, c.losses,
        (ROW_NUMBER() OVER (ORDER BY c.wins DESC, c.losses, b."createdAt", b.id))::int AS rank,
        (COUNT(*) OVER ())::int AS total
      FROM cuentas c JOIN "Brute" b ON b.id = c.id
      WHERE c.wins > 0 AND NOT b."isBot"
    )
    SELECT * FROM tabla WHERE rank <= ${RANKING_HOY_MAX} OR "keeperId" = ${keeperId} ORDER BY rank`;
}

/** A quienes han atacado hoy. Repetir contra el mismo no lo hace mas buscado. */
function filasBuscados(keeperId: string | null): Promise<FilaBuscado[]> {
  const { desde, hasta } = limitesDelDia(gameDay());
  return prisma.$queryRaw<FilaBuscado[]>`
    WITH cuentas AS (
      SELECT "bruteBId" AS id, COUNT(DISTINCT "bruteAId")::int AS rivales,
        (COUNT(*) FILTER (WHERE "winnerId" = "bruteBId"))::int AS wins,
        (COUNT(*) FILTER (WHERE "winnerId" <> "bruteBId"))::int AS losses
      FROM "Fight" WHERE "createdAt" >= ${desde} AND "createdAt" < ${hasta}
      GROUP BY "bruteBId"
    ), tabla AS (
      SELECT b.id, b.name, b.slug, b.level, b."keeperId", b.appearance, c.rivales, c.wins, c.losses,
        (ROW_NUMBER() OVER (
          ORDER BY c.rivales DESC, c.wins + c.losses DESC, b."createdAt", b.id
        ))::int AS rank,
        (COUNT(*) OVER ())::int AS total
      FROM cuentas c JOIN "Brute" b ON b.id = c.id
      WHERE NOT b."isBot"
    )
    SELECT * FROM tabla WHERE rank <= ${RANKING_HOY_MAX} OR "keeperId" = ${keeperId} ORDER BY rank`;
}

const haceUnosDias = (): Date => new Date(Date.now() - DIAS_SIN_PELEAR * 24 * 60 * 60 * 1000);

/** Quienes ganan mayor parte de sus peleas. Hay que seguir atacando: si no, quieto no se pierde el puesto. */
function filasTemidos(keeperId: string | null): Promise<FilaHoy[]> {
  return prisma.$queryRaw<FilaHoy[]>`
    WITH tabla AS (
      SELECT b.id, b.name, b.slug, b.level, b."keeperId", b.appearance, b.wins, b.losses,
        (ROW_NUMBER() OVER (
          ORDER BY b.wins::float / (b.wins + b.losses) DESC, b.wins DESC, b."createdAt", b.id
        ))::int AS rank,
        (COUNT(*) OVER ())::int AS total
      FROM "Brute" b
      WHERE b.wins + b.losses >= ${PELEAS_PARA_TEMIDO} AND NOT b."isBot" AND EXISTS (
        SELECT 1 FROM "Fight" f WHERE f."bruteAId" = b.id AND f."createdAt" >= ${haceUnosDias()}
      )
    )
    SELECT * FROM tabla WHERE rank <= ${RANKING_HOY_MAX} OR "keeperId" = ${keeperId} ORDER BY rank`;
}

/** Quienes llevan una racha de defensas que ya se nota, si todavia hay quien los ataque. */
function filasDefensas(keeperId: string | null): Promise<FilaDefensas[]> {
  return prisma.$queryRaw<FilaDefensas[]>`
    WITH tabla AS (
      SELECT b.id, b.name, b.slug, b.level, b."keeperId", b.appearance, b.defensas,
        (ROW_NUMBER() OVER (
          ORDER BY b.defensas DESC, b.level DESC, b."createdAt", b.id
        ))::int AS rank,
        (COUNT(*) OVER ())::int AS total
      FROM "Brute" b
      WHERE b.defensas >= ${RACHA_VISIBLE} AND NOT b."isBot" AND EXISTS (
        SELECT 1 FROM "Fight" f WHERE f."bruteBId" = b.id AND f."createdAt" >= ${haceUnosDias()}
      )
    )
    SELECT * FROM tabla WHERE rank <= ${RANKING_HOY_MAX} OR "keeperId" = ${keeperId} ORDER BY rank`;
}

interface FilaAlto extends Peleon {
  createdAt: Date;
  /** 1, el nivel mas alto con gente. */
  escalon: number;
  puesto: number;
  total: number;
}

/** Los niveles mas altos con gente y todos los de `keeperId`. El mas nuevo subio en menos tiempo. */
function filasAltos(keeperId: string | null): Promise<FilaAlto[]> {
  return prisma.$queryRaw<FilaAlto[]>`
    WITH tabla AS (
      SELECT b.id, b.name, b.slug, b.level, b."keeperId", b.appearance, b."createdAt",
        (DENSE_RANK() OVER (ORDER BY b.level DESC))::int AS escalon,
        (ROW_NUMBER() OVER (
          PARTITION BY b.level ORDER BY b."createdAt" DESC, b.id
        ))::int AS puesto,
        (COUNT(*) OVER (PARTITION BY b.level))::int AS total
      FROM "Brute" b WHERE NOT b."isBot"
    )
    SELECT * FROM tabla
    WHERE (escalon <= ${PELDANOS} AND puesto <= ${PELDANO_MAX}) OR "keeperId" = ${keeperId}
    ORDER BY escalon, puesto`;
}

/** Los que caben, cuantos hay y el mejor de quien pregunta, este o no entre ellos. */
function enTabla<F extends Puesto, S>(filas: F[], keeperId: string | null, fila: (f: F) => S) {
  const mio = keeperId === null ? undefined : filas.find((f) => f.keeperId === keeperId);
  return {
    brutes: filas.filter((f) => f.rank <= RANKING_HOY_MAX).map(fila),
    total: filas[0]?.total ?? 0,
    mio: mio === undefined ? null : fila(mio),
  };
}

const quien = ({ rank, name, slug, level, appearance }: Puesto) => ({
  rank,
  name,
  slug,
  level,
  appearance: appearanceSchema.parse(appearance),
});

const cara = ({ name, slug, appearance }: Peleon) => ({
  name,
  slug,
  appearance: appearanceSchema.parse(appearance),
});

export function registerRankings(app: FastifyInstance): void {
  app.get('/api/ranking/hoy', async (request): Promise<RankingHoy> => {
    const keeperId = await currentKeeperId(request);
    const filas = await filasDeHoy(keeperId);
    return {
      ...enTabla(filas, keeperId, (f) => ({ ...quien(f), wins: f.wins, losses: f.losses })),
      cierraA: nextReset().toISOString(),
    };
  });

  app.get('/api/ranking/buscados', async (request): Promise<Buscados> => {
    const keeperId = await currentKeeperId(request);
    const filas = await filasBuscados(keeperId);
    return {
      ...enTabla(filas, keeperId, (f) => ({
        ...quien(f),
        rivales: f.rivales,
        wins: f.wins,
        losses: f.losses,
      })),
      cierraA: nextReset().toISOString(),
    };
  });

  app.get('/api/ranking/temidos', async (request): Promise<Temidos> => {
    const keeperId = await currentKeeperId(request);
    const filas = await filasTemidos(keeperId);
    return enTabla(filas, keeperId, (f) => ({ ...quien(f), wins: f.wins, losses: f.losses }));
  });

  app.get('/api/ranking/defensas', async (request): Promise<Defensas> => {
    const keeperId = await currentKeeperId(request);
    const filas = await filasDefensas(keeperId);
    return enTabla(filas, keeperId, (f) => ({ ...quien(f), defensas: f.defensas }));
  });

  app.get('/api/ranking/altos', async (request): Promise<Altos> => {
    const keeperId = await currentKeeperId(request);
    const filas = await filasAltos(keeperId);
    const peldanos = new Map<number, Altos['peldanos'][number]>();
    for (const f of filas) {
      if (f.escalon > PELDANOS || f.puesto > PELDANO_MAX) continue;
      const peldano = peldanos.get(f.level) ?? { level: f.level, total: f.total, brutes: [] };
      peldanos.set(f.level, peldano);
      peldano.brutes.push({ ...cara(f), creado: gameDay(f.createdAt) });
    }
    const ultimo = Math.min(...peldanos.keys());
    const mio = keeperId === null ? undefined : filas.find((f) => f.keeperId === keeperId);
    return {
      peldanos: [...peldanos.values()],
      mio:
        mio === undefined
          ? null
          : { ...cara(mio), level: mio.level, faltan: Math.max(0, ultimo - mio.level) },
    };
  });

  app.get('/api/rankings', async (request): Promise<Rankings> => {
    const keeperId = await currentKeeperId(request);
    const [tablas, podio] = await Promise.all([tablasDeHoy(), podioDeAyer()]);
    const cintas = cintasDe(podio);
    const ganadores = podio.filter((p) => p.puesto === 1);
    const primeras = (id: TramoId) =>
      tablas[id].filter((f) => f.rank !== null).slice(0, RANKINGS_MAX);
    const [enTabla, mios] = await Promise.all([
      prisma.brute.findMany({
        where: {
          id: {
            in: [
              ...TRAMOS.flatMap((t) => primeras(t.id)).map((f) => f.peleon),
              ...ganadores.map((g) => g.bruteId),
            ],
          },
        },
        select: DATOS_FILA,
      }),
      keeperId === null
        ? []
        : prisma.brute.findMany({
            where: { keeperId },
            select: DATOS_FILA,
            orderBy: [{ level: 'desc' }, { createdAt: 'asc' }],
          }),
    ]);
    const porId = new Map(enTabla.map((b) => [b.id, b]));

    const ganoAyer = (tramo: TramoId) => {
      const b = porId.get(ganadores.find((g) => g.tramo === tramo)?.bruteId ?? '');
      if (b === undefined) return null;
      return { name: b.name, slug: b.slug, appearance: appearanceSchema.parse(b.appearance) };
    };

    return {
      tramos: TRAMOS.map((t) => ({
        ...t,
        participantes: tablas[t.id].length,
        ganoAyer: ganoAyer(t.id),
        filas: primeras(t.id).flatMap((f) => {
          const b = porId.get(f.peleon);
          return b === undefined ? [] : [aFila(b, f, cintas)];
        }),
      })),
      // Primero los que tienen puesto; los demas quedan por nivel.
      mios: mios
        .map((b) => {
          const tramo = tramoDeNivel(b.level);
          const fila = tablas[tramo].find((f) => f.peleon === b.id);
          return {
            ...aFila(b, fila, cintas),
            tramo,
            faltan: faltanParaPodio(tablas[tramo], b.id, b.keeperId),
            ...ataquesQueQuedan(tablas[tramo], b.id),
          };
        })
        .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0),
      cierraA: nextReset().toISOString(),
    };
  });
}
