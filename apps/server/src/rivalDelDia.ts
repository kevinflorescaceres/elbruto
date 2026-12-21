/**
 * El rival del dia de cada peleon: uno de su nivel, elegido por el motor con
 * una semilla del peleon y del dia. Se guarda al verse por primera vez para que
 * no cambie aunque suban o bajen niveles; si se va de su rango, se elige otro.
 * Se busca entre los de su nivel y los de uno por delante; si no hay, en todo su
 * rango. La primera pelea del dia contra el no gasta pelea del dia y, si la pierde,
 * da 1 de XP de mas (`xpExtraRivalDelDia`); ganarle deja la marca en la tabla del dia.
 */
import type { FastifyInstance } from 'fastify';
import {
  elegirRivalDelDia,
  encajaRivalDelDia,
  NIVELES_ABAJO,
  NIVELES_ARRIBA,
  puedeAtacar,
} from '@camorra/engine';
import type { RivalDelDia } from '@camorra/shared';
import { gameDay, gratisUsadaHoy, inicioDelDia, prisma, rowToProfile } from './db.js';
import { bruteInclude, loadOwnBrute } from './routes.js';
import { z } from 'zod';

const slugParams = z.object({ slug: z.string().min(1) });

/**
 * Los slugs entre los que se elige: primero gente, luego bots, y en cada caso
 * primero los de su nivel o uno por delante; si no hay, cualquiera que pueda atacar.
 */
async function candidatos(row: {
  id: string;
  level: number;
  keeperId: string | null;
}): Promise<string[]> {
  const rango = { gte: row.level - NIVELES_ABAJO, lte: row.level + NIVELES_ARRIBA };
  const gente = await prisma.brute.findMany({
    where: {
      level: rango,
      isBot: false,
      id: { not: row.id },
      // Con NULL, un `not: keeperId` a secas descartaria a los que no tienen guardian.
      OR: [{ keeperId: null }, { keeperId: { not: row.keeperId ?? '' } }],
    },
    select: { slug: true, level: true },
  });
  const bots = await prisma.brute.findMany({
    where: { level: rango, isBot: true },
    select: { slug: true, level: true },
  });
  const encajan = (lista: { slug: string; level: number }[]) =>
    lista.filter((b) => encajaRivalDelDia(row.level, b.level));
  for (const lista of [encajan(gente), encajan(bots), gente, bots]) {
    if (lista.length > 0) return lista.map((b) => b.slug);
  }
  return [];
}

export function registerRivalDelDia(app: FastifyInstance): void {
  app.get('/api/brutes/:slug/rival-del-dia', async (request): Promise<RivalDelDia> => {
    const { slug } = slugParams.parse(request.params);
    const row = await loadOwnBrute(request, slug);
    const hoy = gameDay();

    let rival =
      row.rivalDia === hoy && row.rivalDiaId !== null
        ? await prisma.brute.findUnique({ where: { id: row.rivalDiaId }, include: bruteInclude })
        : null;
    if (rival !== null && !puedeAtacar(row.level, rival.level)) rival = null;

    if (rival === null) {
      const elegido = elegirRivalDelDia(await candidatos(row), `${row.slug}|${hoy}`);
      if (elegido === null) return { rival: null, vencido: false, gratis: false };
      rival = await prisma.brute.findUnique({ where: { slug: elegido }, include: bruteInclude });
      if (rival === null) return { rival: null, vencido: false, gratis: false };
      await prisma.brute.update({
        where: { id: row.id },
        data: { rivalDiaId: rival.id, rivalDia: hoy },
      });
    }

    const [victoria, usada] = await Promise.all([
      prisma.fight.findFirst({
        where: {
          bruteAId: row.id,
          bruteBId: rival.id,
          winnerId: row.id,
          createdAt: { gte: inicioDelDia() },
        },
        select: { id: true },
      }),
      gratisUsadaHoy(prisma, row.id),
    ]);
    return { rival: rowToProfile(rival), vencido: victoria !== null, gratis: !usada };
  });
}
