import { campoDeApariencia, RANGOS_POR_SEMILLA, type CampoPorSemilla } from '@camorra/engine';
import type { Appearance, FightEvent } from '@camorra/engine';
import type { Prisma } from '@prisma/client';
import { asJson, prisma } from './db.js';
import { bloquearInscripciones } from './torneo.js';

const NOMBRE_BORRADO = 'Peleón borrado';
/** Con guion bajo, que `slugify` nunca pone: «borrado» a secas lo puede tener el peleon de alguien. */
export const SLUG_BORRADO = '_borrado';

const CAMPOS = Object.keys(RANGOS_POR_SEMILLA) as CampoPorSemilla[];

/** La copia sin su nombre. Lo que el dibujo sacaba del slug se deja escrito: conserva la cara. */
function sinNombre(snapshot: Prisma.JsonValue): Prisma.InputJsonValue {
  const copia = snapshot as unknown as { slug: string; appearance: Appearance };
  const appearance = { ...copia.appearance };
  for (const campo of CAMPOS) appearance[campo] ??= campoDeApariencia(copia.slug, campo);
  return asJson({ ...copia, appearance, name: NOMBRE_BORRADO, slug: SLUG_BORRADO });
}

/**
 * Borra un peleon a peticion. Sus peleas 1v1 se van con el; las del torneo se quedan, porque
 * el cuadro es de todos, pero sin su nombre, ni el de ahora ni el que tenia al jugarlas.
 */
export async function borrar(slug: string): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      // Que no se cierre un torneo a la vez: guardaria copias nuevas con su nombre.
      await bloquearInscripciones(tx);
      const { id } = await tx.brute.findUniqueOrThrow({ where: { slug }, select: { id: true } });
      const peleas = await tx.torneoPelea.findMany({
        where: { OR: [{ bruteAId: id }, { bruteBId: id }] },
        select: { id: true, bruteAId: true, snapshotA: true, snapshotB: true, log: true },
      });
      for (const p of peleas) {
        const lado = p.bruteAId === id ? 'A' : 'B';
        const log = p.log as unknown as FightEvent[] | null;
        await tx.torneoPelea.update({
          where: { id: p.id },
          data: {
            ...(lado === 'A'
              ? { snapshotA: sinNombre(p.snapshotA) }
              : { snapshotB: sinNombre(p.snapshotB) }),
            ...(log !== null && {
              log: asJson(
                log.map((e) =>
                  e.type === 'spawn' && !e.isPet && e.side === lado
                    ? { ...e, name: NOMBRE_BORRADO }
                    : e,
                ),
              ),
            }),
          },
        });
      }
      await tx.brute.delete({ where: { id } });
    },
    // Quien lleva meses jugando torneos tiene muchas peleas que limpiar.
    { timeout: 60_000 },
  );
}
