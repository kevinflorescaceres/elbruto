/**
 * Un combate guardado, listo para verlo. Es publico: el enlace se comparte. Lo piden la API y
 * el HTML de la pelea, que lo lleva dentro (`web.ts`).
 */
import { prisma, snapshotToProfile, toEngineBrute } from './db.js';

/** Nulo si no existe. */
export async function repeticion(id: string) {
  const fight = await prisma.fight.findUnique({
    where: { id },
    include: { bruteA: { select: { isBot: true } }, bruteB: { select: { isBot: true } } },
  });
  if (fight === null) return null;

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
}
