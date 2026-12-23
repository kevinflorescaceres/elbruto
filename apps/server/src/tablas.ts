/** Las tablas de la competencia de un dia, a partir de sus ataques. Las reglas son del motor. */
import {
  TRAMOS,
  tablasDelDia,
  tramoDeNivel,
  type AtaqueDelDia,
  type FilaTabla,
  type TramoId,
} from '@camorra/engine';
import type { Prisma } from '@prisma/client';
import { gameDay, limitesDelDia, prisma } from './db.js';

export type Tablas = Record<TramoId, FilaTabla[]>;

/**
 * Las de los ataques desde `desde` y antes de `hasta`. En las filas, `peleon` es el id.
 * ponytail: lee los ataques del dia en cada visita; con mucho trafico, guardar la tabla al
 * terminar cada pelea.
 */
export async function tablasEntre(
  desde: Date,
  hasta: Date,
  db: Pick<Prisma.TransactionClient, '$queryRaw'> = prisma,
): Promise<Tablas> {
  // Los niveles, los de la pelea. Sin traer los snapshots enteros ni el log.
  const ataques = await db.$queryRaw<AtaqueDelDia[]>`
    SELECT f."bruteAId" AS peleon, a."keeperId" AS dueno, f."bruteBId" AS rival,
      (f."snapshotA"->>'level')::int AS nivel, (f."snapshotB"->>'level')::int AS "nivelRival",
      f."winnerId" = f."bruteAId" AS gano, f."rivalDelDia" AS gratis
    FROM "Fight" f JOIN "Brute" a ON a.id = f."bruteAId"
    WHERE f."createdAt" >= ${desde} AND f."createdAt" < ${hasta} AND NOT a."isBot"
    ORDER BY f."createdAt", f.id`;
  return tablasDelDia(ataques);
}

/** Con los mismos limites que el cierre: el podio que se guarda es el que se estaba viendo. */
export function tablasDeHoy(): Promise<Tablas> {
  const { desde, hasta } = limitesDelDia(gameDay());
  return tablasEntre(desde, hasta);
}

/** La tabla de un peleon: donde ya ataco hoy o, si no, la de su nivel. */
export function tramoDe(tablas: Tablas, { id, level }: { id: string; level: number }): TramoId {
  return TRAMOS.find((t) => tablas[t.id].some((f) => f.peleon === id))?.id ?? tramoDeNivel(level);
}
