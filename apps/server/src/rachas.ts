/** Reconstruye todas las rachas desde el historial de peleas (pnpm admin recalcular-rachas). */
import { Prisma } from '@prisma/client';
import { reproducirRachas, type PeleaHistorica } from '@camorra/engine';
import { prisma } from './db.js';

const LOTE = 1000;

function lotes<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += LOTE) out.push(items.slice(i, i + LOTE));
  return out;
}

function nivelDe(snapshot: unknown): number {
  const level = (snapshot as { level?: unknown } | null)?.level;
  if (typeof level !== 'number') throw new Error('snapshot sin nivel');
  return level;
}

export async function recalcularRachas(): Promise<{ peleas: number; peleones: number }> {
  return prisma.$transaction(
    async (tx) => {
      // Brute primero: una pelea en vivo bloquea filas de Brute y luego inserta en Fight,
      // asi que tomar Fight antes podria dejar a las dos esperandose (deadlock).
      await tx.$executeRaw`LOCK TABLE "Brute" IN EXCLUSIVE MODE`;
      // Ninguna pelea en vivo puede colarse mientras se recalcula.
      await tx.$executeRaw`LOCK TABLE "Fight" IN SHARE ROW EXCLUSIVE MODE`;

      const filas = await tx.fight.findMany({
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          bruteAId: true,
          bruteBId: true,
          winnerId: true,
          snapshotA: true,
          snapshotB: true,
        },
      });
      const historial: PeleaHistorica[] = filas.map((f) => ({
        id: f.id,
        a: f.bruteAId,
        b: f.bruteBId,
        nivelA: nivelDe(f.snapshotA),
        nivelB: nivelDe(f.snapshotB),
        ganoA: f.winnerId === f.bruteAId,
      }));
      const { peleones, rivales, antes } = reproducirRachas(historial);

      await tx.brute.updateMany({
        data: { racha: 0, mejorRacha: 0, matagigantes: 0, mejorMatagigantes: 0, defensas: 0 },
      });
      await tx.rachaRival.deleteMany();

      for (const lote of lotes([...peleones])) {
        const valores = lote.map(
          ([id, r]) =>
            Prisma.sql`(${id}::text, ${r.racha}::int, ${r.mejorRacha}::int, ${r.matagigantes}::int, ${r.mejorMatagigantes}::int, ${r.defensas}::int)`,
        );
        await tx.$executeRaw`
          UPDATE "Brute" AS b
          SET "racha" = v.racha, "mejorRacha" = v.mejor, "matagigantes" = v.mata,
              "mejorMatagigantes" = v.mejor_mata, "defensas" = v.defensas
          FROM (VALUES ${Prisma.join(valores)}) AS v(id, racha, mejor, mata, mejor_mata, defensas)
          WHERE b."id" = v.id`;
      }

      for (const lote of lotes(historial)) {
        const valores = lote.map((p) => {
          const a = antes.get(p.id)!;
          return Prisma.sql`(${p.id}::text, ${a.a.racha}::int, ${a.b.racha}::int, ${a.a.matagigantes}::int, ${a.b.matagigantes}::int, ${a.rivalAB}::int)`;
        });
        await tx.$executeRaw`
          UPDATE "Fight" AS f
          SET "rachaAntesA" = v.ra, "rachaAntesB" = v.rb, "matagigantesAntesA" = v.ma,
              "matagigantesAntesB" = v.mb, "rivalAntesAB" = v.riv
          FROM (VALUES ${Prisma.join(valores)}) AS v(id, ra, rb, ma, mb, riv)
          WHERE f."id" = v.id`;
      }

      const datos = [...rivales].map(([clave, racha]) => {
        const [desdeId, contraId] = clave.split('|') as [string, string];
        return { desdeId, contraId, racha };
      });
      for (const lote of lotes(datos)) await tx.rachaRival.createMany({ data: lote });

      return { peleas: historial.length, peleones: peleones.size };
    },
    { timeout: 600_000, maxWait: 60_000 },
  );
}
