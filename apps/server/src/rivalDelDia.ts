/**
 * El rival del dia de cada peleon: uno de su nivel, elegido por el motor con
 * una semilla del peleon y del dia. Se guarda al verse por primera vez para que
 * no cambie aunque suban o bajen niveles; si se va de su rango, se elige otro.
 * Ganarle no da nada mas que la marca en la tabla del dia: no toca las reglas.
 */
import type { FastifyInstance } from 'fastify';
import { elegirRivalDelDia, NIVELES_ABAJO, NIVELES_ARRIBA, puedeAtacar } from '@camorra/engine';
import type { RivalDelDia } from '@camorra/shared';
import { gameDay, inicioDelDia, prisma, rowToProfile } from './db.js';
import { bruteInclude, loadOwnBrute } from './routes.js';
import { z } from 'zod';

const slugParams = z.object({ slug: z.string().min(1) });

/** Los slugs que puede atacar: primero gente; si no hay, bots. */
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
      status: 'ACTIVE',
      id: { not: row.id },
      // Con NULL, un `not: keeperId` a secas descartaria a los que no tienen guardian.
      OR: [{ keeperId: null }, { keeperId: { not: row.keeperId ?? '' } }],
    },
    select: { slug: true },
  });
  if (gente.length > 0) return gente.map((b) => b.slug);
  const bots = await prisma.brute.findMany({
    where: { level: rango, isBot: true, status: 'ACTIVE' },
    select: { slug: true },
  });
  return bots.map((b) => b.slug);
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
      if (elegido === null) return { rival: null, vencido: false };
      rival = await prisma.brute.findUnique({ where: { slug: elegido }, include: bruteInclude });
      if (rival === null) return { rival: null, vencido: false };
      await prisma.brute.update({
        where: { id: row.id },
        data: { rivalDiaId: rival.id, rivalDia: hoy },
      });
    }

    const victoria = await prisma.fight.findFirst({
      where: {
        bruteAId: row.id,
        bruteBId: rival.id,
        winnerId: row.id,
        createdAt: { gte: inicioDelDia() },
      },
      select: { id: true },
    });
    return { rival: rowToProfile(rival), vencido: victoria !== null };
  });
}
