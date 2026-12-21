/**
 * La portada de quien ya juega: quien gana mas hoy, las peleas de hoy que hay
 * que ver y cuando se cierra el dia. Solo consulta: no decide nada del juego.
 * No crea guardian: sin cookie, `mios` va vacio.
 */
import type { FastifyInstance } from 'fastify';
import { appearanceSchema, type Hoy } from '@camorra/shared';
import { gameDay, inicioDelDia, nextReset, prisma } from './db.js';
import { contarDestacables, elegirDestacadas, type PeleaDelDia } from './destacadas.js';
import { currentKeeperId } from './keeper.js';

/** Filas de la tabla del dia. */
export const HOY_MAX = 10;

interface FilaSql {
  slug: string;
  name: string;
  level: number;
  keeperId: string | null;
  wins: number;
  losses: number;
  rank: number;
  vencioRival: boolean;
  appearance: unknown;
}

interface PeleaSql {
  id: string;
  createdAt: Date;
  ganoA: boolean;
  rachaAntesA: number;
  rachaAntesB: number;
  nivelA: number;
  nivelB: number;
  nameA: string;
  slugA: string;
  botA: boolean;
  nameB: string;
  slugB: string;
  botB: boolean;
}

/**
 * La tabla del dia entera: todos los que no son bots y han peleado hoy, con su puesto.
 * Cada pelea cuenta para los dos lados: defender y ganar tambien es ganar.
 * El orden es el de la tabla; el slug solo deshace empates para que sea estable.
 */
export function tablaDelDia(): Promise<FilaSql[]> {
  const desde = inicioDelDia();
  const hoy = gameDay();
  return prisma.$queryRaw<FilaSql[]>`
        WITH lados AS (
          SELECT "bruteAId" AS id, "winnerId" = "bruteAId" AS gano
          FROM "Fight" WHERE "createdAt" >= ${desde}
          UNION ALL
          SELECT "bruteBId", "winnerId" = "bruteBId"
          FROM "Fight" WHERE "createdAt" >= ${desde}
        ),
        tabla AS (
          SELECT b.slug, b.name, b.level, b."keeperId", b.appearance,
            (COUNT(*) FILTER (WHERE l.gano))::int AS wins,
            (COUNT(*) FILTER (WHERE NOT l.gano))::int AS losses,
            -- Le gano hoy al rival del dia que tenia elegido hoy.
            (b."rivalDia" = ${hoy} AND EXISTS (
              SELECT 1 FROM "Fight" f
              WHERE f."bruteAId" = b.id AND f."bruteBId" = b."rivalDiaId"
                AND f."winnerId" = b.id AND f."createdAt" >= ${desde}
            )) IS TRUE AS "vencioRival"
          FROM lados l JOIN "Brute" b ON b.id = l.id
          WHERE NOT b."isBot"
          GROUP BY b.id
        )
        SELECT *, (ROW_NUMBER() OVER (ORDER BY wins DESC, losses ASC, level ASC, slug ASC))::int AS rank
        FROM tabla ORDER BY rank`;
}

export function registerHoy(app: FastifyInstance): void {
  app.get('/api/hoy', async (request): Promise<Hoy> => {
    const desde = inicioDelDia();
    const keeperId = await currentKeeperId(request);

    const [tabla, peleas] = await Promise.all([
      tablaDelDia(),
      // Los niveles, los de la pelea: los snapshots, no el nivel de hoy.
      // ponytail: una fila por pelea de hoy en memoria; con mucho trafico, guardar las
      // destacadas y las cifras al terminar cada pelea.
      prisma.$queryRaw<PeleaSql[]>`
        SELECT f.id, f."createdAt", f."winnerId" = f."bruteAId" AS "ganoA",
          f."rachaAntesA", f."rachaAntesB",
          (f."snapshotA"->>'level')::int AS "nivelA", (f."snapshotB"->>'level')::int AS "nivelB",
          a.name AS "nameA", a.slug AS "slugA", a."isBot" AS "botA",
          b.name AS "nameB", b.slug AS "slugB", b."isBot" AS "botB"
        FROM "Fight" f
        JOIN "Brute" a ON a.id = f."bruteAId"
        JOIN "Brute" b ON b.id = f."bruteBId"
        WHERE f."createdAt" >= ${desde}
        ORDER BY f."createdAt" DESC`,
    ]);

    const fila = ({ rank, name, slug, level, wins, losses, vencioRival, appearance }: FilaSql) => ({
      rank,
      name,
      slug,
      level,
      wins,
      losses,
      vencioRival,
      appearance: appearanceSchema.parse(appearance),
    });
    const delDia = peleas.map(aPeleaDelDia);

    return {
      ranking: tabla
        .filter((f) => f.wins > 0)
        .slice(0, HOY_MAX)
        .map(fila),
      participantes: tabla.length,
      mios: keeperId === null ? [] : tabla.filter((f) => f.keeperId === keeperId).map(fila),
      destacadas: elegirDestacadas(delDia),
      cifras: { peleas: delDia.length, ...contarDestacables(delDia) },
      cierraA: nextReset().toISOString(),
    };
  });
}

function aPeleaDelDia(p: PeleaSql): PeleaDelDia {
  return {
    id: p.id,
    createdAt: p.createdAt,
    ganoA: p.ganoA,
    a: { name: p.nameA, slug: p.slugA, level: p.nivelA, isBot: p.botA },
    b: { name: p.nameB, slug: p.slugB, level: p.nivelB, isBot: p.botB },
    rachaAntesA: p.rachaAntesA,
    rachaAntesB: p.rachaAntesB,
  };
}
