/**
 * Las tablas del dia, una por tramo de nivel. Quien va en cual, que cuenta y en que
 * orden lo decide el motor; aqui solo se leen los ataques de hoy.
 */
import type { FastifyInstance } from 'fastify';
import {
  ataquesQueQuedan,
  faltanParaPodio,
  TRAMOS,
  tablasDelDia,
  tramoDeNivel,
  type AtaqueDelDia,
  type FilaTabla,
  type TramoId,
} from '@camorra/engine';
import { appearanceSchema, type FilaTramo, type Rankings } from '@camorra/shared';
import { inicioDelDia, nextReset, prisma } from './db.js';
import { currentKeeperId } from './keeper.js';

/** Filas de cada tabla. */
export const RANKINGS_MAX = 10;

export type Tablas = Record<TramoId, FilaTabla[]>;

/**
 * En las filas, `peleon` es el id.
 * ponytail: lee los ataques de hoy en cada visita; con mucho trafico, guardar la tabla al
 * terminar cada pelea.
 */
export async function tablasDeHoy(): Promise<Tablas> {
  // Los niveles, los de la pelea. Sin traer los snapshots enteros ni el log.
  const ataques = await prisma.$queryRaw<AtaqueDelDia[]>`
    SELECT f."bruteAId" AS peleon, a."keeperId" AS dueno, f."bruteBId" AS rival,
      (f."snapshotA"->>'level')::int AS nivel, (f."snapshotB"->>'level')::int AS "nivelRival",
      f."winnerId" = f."bruteAId" AS gano, f."rivalDelDia" AS gratis
    FROM "Fight" f JOIN "Brute" a ON a.id = f."bruteAId"
    WHERE f."createdAt" >= ${inicioDelDia()} AND NOT a."isBot"
    ORDER BY f."createdAt", f.id`;
  return tablasDelDia(ataques);
}

/** La tabla de un peleon: donde ya ataco hoy o, si no, la de su nivel. */
export function tramoDe(tablas: Tablas, { id, level }: { id: string; level: number }): TramoId {
  return TRAMOS.find((t) => tablas[t.id].some((f) => f.peleon === id))?.id ?? tramoDeNivel(level);
}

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

const aFila = (b: Peleon, f: FilaTabla | undefined): FilaTramo => ({
  rank: f?.rank ?? null,
  name: b.name,
  slug: b.slug,
  level: b.level,
  wins: f?.wins ?? 0,
  losses: f?.losses ?? 0,
  appearance: appearanceSchema.parse(b.appearance),
});

export function registerRankings(app: FastifyInstance): void {
  app.get('/api/rankings', async (request): Promise<Rankings> => {
    const keeperId = await currentKeeperId(request);
    const tablas = await tablasDeHoy();
    const primeras = (id: TramoId) =>
      tablas[id].filter((f) => f.rank !== null).slice(0, RANKINGS_MAX);
    const [enTabla, mios] = await Promise.all([
      prisma.brute.findMany({
        where: { id: { in: TRAMOS.flatMap((t) => primeras(t.id)).map((f) => f.peleon) } },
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

    return {
      tramos: TRAMOS.map((t) => ({
        ...t,
        participantes: tablas[t.id].length,
        filas: primeras(t.id).flatMap((f) => {
          const b = porId.get(f.peleon);
          return b === undefined ? [] : [aFila(b, f)];
        }),
      })),
      // Primero los que tienen puesto; los demas quedan por nivel.
      mios: mios
        .map((b) => {
          const tramo = tramoDe(tablas, b);
          const fila = tablas[tramo].find((f) => f.peleon === b.id);
          return {
            ...aFila(b, fila),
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
