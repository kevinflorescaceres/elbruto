/**
 * Cuanto gana quien ataca, segun lo que le saca el rival: `pnpm admin tasas-victoria`.
 * Solo atacantes de jugadores (los bots no atacan) y la diferencia de nivel de la
 * pelea, sacada de los snapshots, no del nivel de hoy. Solo lee: corre en una
 * transaccion READ ONLY, asi que se puede lanzar contra produccion sin miedo.
 */
import { ENGINE_VERSION } from '@camorra/engine';
import { Prisma } from '@prisma/client';
import { prisma } from './db.js';

export interface FiltroTasas {
  /** Version del motor; por defecto la actual. */
  motor?: number;
  /** Solo peleas desde este dia (YYYY-MM-DD, UTC). */
  desde?: string;
  /** Peleas minimas de un atacante para salir en la lista por atacante. */
  minPeleas?: number;
}

export interface TasasVictoria {
  total: { peleas: number; atacantes: number; gana: number | null };
  porDiferencia: {
    d: number;
    peleas: number;
    pctPeleas: number;
    gana: number;
    ganaVsBot: number | null;
    ganaVsGente: number | null;
  }[];
  /** Atacantes agrupados por cuanto ganan contra los de su nivel (8 peleas o mas a su nivel). */
  porGrupo: {
    grupo: string;
    peleones: number;
    peleas: number;
    pctMenos1: number;
    pctMas1: number;
    pctGigantes: number;
    ganaMenos1: number | null;
    gana0: number | null;
    ganaMas1: number | null;
    ganaGigantes: number | null;
  }[];
  porAtacante: {
    slug: string;
    nivel: number;
    peleas: number;
    gana: number;
    gana0: number | null;
    peleas0: number;
    ganaMenos1: number | null;
    peleasMenos1: number;
    pctArriba: number;
  }[];
}

/** Limites de los grupos, en tanto por uno de victorias contra los de su nivel. */
export const GRUPO_FLOJO = 0.4;
export const GRUPO_FUERTE = 0.6;
const MIN_PELEAS_A_SU_NIVEL = 8;

export async function tasasVictoria(filtro: FiltroTasas = {}): Promise<TasasVictoria> {
  const motor = filtro.motor ?? ENGINE_VERSION;
  const desde = new Date(`${filtro.desde ?? '1970-01-01'}T00:00:00Z`);
  if (Number.isNaN(desde.getTime())) throw new Error(`fecha no valida: ${filtro.desde}`);
  const minPeleas = filtro.minPeleas ?? 15;

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    // Una CTE por consulta: en una transaccion de solo lectura no caben vistas temporales.

    const [total] = await tx.$queryRaw<TasasVictoria['total'][]>`
      WITH p AS (${peleas(motor, desde)})
      SELECT count(*)::int peleas, count(DISTINCT a)::int atacantes,
             round(100.0 * avg(gano::int), 1)::float8 gana
      FROM p`;

    const porDiferencia = await tx.$queryRaw<TasasVictoria['porDiferencia']>`
      WITH p AS (${peleas(motor, desde)})
      SELECT d, count(*)::int peleas,
             round(100.0 * count(*) / sum(count(*)) OVER (), 1)::float8 "pctPeleas",
             round(100.0 * avg(gano::int), 1)::float8 gana,
             round(100.0 * avg(gano::int) FILTER (WHERE b_bot), 1)::float8 "ganaVsBot",
             round(100.0 * avg(gano::int) FILTER (WHERE NOT b_bot), 1)::float8 "ganaVsGente"
      FROM p GROUP BY d ORDER BY d`;

    const porGrupo = await tx.$queryRaw<TasasVictoria['porGrupo']>`
      WITH p AS (${peleas(motor, desde)}),
      x AS (
        SELECT a, avg(gano::int) FILTER (WHERE d = 0) g0, count(*) FILTER (WHERE d = 0) n0
        FROM p GROUP BY a)
      SELECT CASE WHEN g0 < ${GRUPO_FLOJO} THEN '1 flojos'
                  WHEN g0 <= ${GRUPO_FUERTE} THEN '2 medios'
                  ELSE '3 fuertes' END grupo,
             count(DISTINCT a)::int peleones, count(*)::int peleas,
             round(100.0 * avg((d = -1)::int))::float8 "pctMenos1",
             round(100.0 * avg((d = 1)::int))::float8 "pctMas1",
             round(100.0 * avg((d >= 2)::int))::float8 "pctGigantes",
             round(100.0 * avg(gano::int) FILTER (WHERE d = -1))::float8 "ganaMenos1",
             round(100.0 * avg(gano::int) FILTER (WHERE d = 0))::float8 "gana0",
             round(100.0 * avg(gano::int) FILTER (WHERE d = 1))::float8 "ganaMas1",
             round(100.0 * avg(gano::int) FILTER (WHERE d >= 2))::float8 "ganaGigantes"
      FROM p JOIN x USING (a)
      WHERE x.n0 >= ${MIN_PELEAS_A_SU_NIVEL}
      GROUP BY 1 ORDER BY 1`;

    const porAtacante = await tx.$queryRaw<TasasVictoria['porAtacante']>`
      WITH p AS (${peleas(motor, desde)})
      SELECT br.slug, br.level nivel, count(*)::int peleas,
             round(100.0 * avg(gano::int))::float8 gana,
             round(100.0 * avg(gano::int) FILTER (WHERE d = 0))::float8 gana0,
             (count(*) FILTER (WHERE d = 0))::int peleas0,
             round(100.0 * avg(gano::int) FILTER (WHERE d = -1))::float8 "ganaMenos1",
             (count(*) FILTER (WHERE d = -1))::int "peleasMenos1",
             round(100.0 * count(*) FILTER (WHERE d >= 1) / count(*))::float8 "pctArriba"
      FROM p JOIN "Brute" br ON br.id = p.a
      GROUP BY br.id HAVING count(*) >= ${minPeleas}
      ORDER BY count(*) FILTER (WHERE d = -1)::float8 / count(*) DESC, count(*) DESC`;

    return { total: total!, porDiferencia, porGrupo, porAtacante };
  });
}

/** Las peleas de jugadores del motor pedido, con la diferencia de nivel de cuando se pelearon. */
const peleas = (motor: number, desde: Date) => Prisma.sql`
  SELECT f."bruteAId" a, (f."winnerId" = f."bruteAId") gano,
         (f."snapshotB"->>'level')::int - (f."snapshotA"->>'level')::int d,
         rb."isBot" b_bot
  FROM "Fight" f
  JOIN "Brute" ra ON ra.id = f."bruteAId"
  JOIN "Brute" rb ON rb.id = f."bruteBId"
  WHERE f."engineVersion" = ${motor} AND f."createdAt" >= ${desde} AND NOT ra."isBot"`;
