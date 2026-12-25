import { prisma } from './db.js';
import { bloquearInscripciones } from './torneo.js';

/**
 * Convierte peleones de jugador en bots sin dueno: salen de la cuenta de su guardian,
 * nadie puede reclamarlos y pasan a ser rivales como los demas bots. El seed no los
 * toca, porque su slug no es de bot.
 *
 * Todo o nada: si algun slug no existe o ya es bot, no cambia ninguno.
 */
export async function botificar(slugs: string[]): Promise<string[]> {
  if (slugs.length === 0) throw new Error('uso: botificar <slug> [<slug> ...]');

  const unicos = [...new Set(slugs)];
  return prisma.$transaction(async (tx) => {
    await bloquearInscripciones(tx);
    const filas = await tx.brute.findMany({
      where: { slug: { in: unicos } },
      select: { slug: true, isBot: true },
    });
    const encontrados = new Set(filas.map((f) => f.slug));
    const faltan = unicos.filter((s) => !encontrados.has(s));
    if (faltan.length > 0) throw new Error(`no existen: ${faltan.join(', ')}`);
    const yaBots = filas.filter((f) => f.isBot).map((f) => f.slug);
    if (yaBots.length > 0) throw new Error(`ya son bots: ${yaBots.join(', ')}`);

    await tx.brute.updateMany({
      where: { slug: { in: unicos } },
      data: { isBot: true, keeperId: null, claimTokenHash: null },
    });
    // Al torneo no van bots.
    await tx.torneoInscripcion.deleteMany({ where: { brute: { slug: { in: unicos } } } });
    return unicos;
  });
}
