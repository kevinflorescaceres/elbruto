/** Las tablas de la competencia de un dia, a partir de sus ataques. Las reglas son del motor. */
import {
  preciosPara,
  tablasDelDia,
  type AtaqueDelDia,
  type FilaTabla,
  type Precio,
  type TramoId,
} from '@camorra/engine';
import type { Prisma } from '@prisma/client';
import { gameDay, limitesDelDia, prisma } from './db.js';

export type Tablas = Record<TramoId, FilaTabla[]>;

type Lector = Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * Los ataques desde `desde` y antes de `hasta`, en orden. `peleon` y `rival` son ids.
 * ponytail: se leen en cada visita y en cada pelea; con mucho trafico, tener los de hoy en
 * memoria y anadir cada pelea al guardarla.
 */
export function ataquesEntre(
  desde: Date,
  hasta: Date,
  db: Lector = prisma,
): Promise<AtaqueDelDia[]> {
  // El nivel de la pelea y el de ahora, que dice en que tabla va. Sin traer los snapshots enteros ni el log.
  return db.$queryRaw<AtaqueDelDia[]>`
    SELECT f."bruteAId" AS peleon, a."keeperId" AS dueno, f."bruteBId" AS rival,
      (f."snapshotA"->>'level')::int AS nivel, (f."snapshotB"->>'level')::int AS "nivelRival",
      a.level AS "nivelActual",
      f."winnerId" = f."bruteAId" AS gano, f."rivalDelDia" AS gratis, f.precio
    FROM "Fight" f JOIN "Brute" a ON a.id = f."bruteAId"
    WHERE f."createdAt" >= ${desde} AND f."createdAt" < ${hasta} AND NOT a."isBot"
    ORDER BY f."createdAt", f.id`;
}

export async function tablasEntre(desde: Date, hasta: Date, db?: Lector): Promise<Tablas> {
  return tablasDelDia(await ataquesEntre(desde, hasta, db));
}

export function ataquesDeHoy(db?: Lector): Promise<AtaqueDelDia[]> {
  const { desde, hasta } = limitesDelDia(gameDay());
  return ataquesEntre(desde, hasta, db);
}

/** Con los mismos limites que el cierre: el podio que se guarda es el que se estaba viendo. */
export async function tablasDeHoy(): Promise<Tablas> {
  return tablasDelDia(await ataquesDeHoy());
}

/** Los rivales con precio para un peleon, por id. `gratis`: el id de su rival del dia. */
export function preciosDe(
  ataques: readonly AtaqueDelDia[],
  podioAyer: readonly { bruteId: string }[],
  { id, gratis }: { id: string; gratis: string | null },
): Map<string, Precio> {
  return preciosPara(ataques, new Set(podioAyer.map((p) => p.bruteId)), {
    peleon: id,
    // Una al dia: usada, su rival vale como cualquiera.
    gratis: ataques.some((a) => a.peleon === id && a.gratis) ? null : gratis,
  });
}
