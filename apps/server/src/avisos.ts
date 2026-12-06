/**
 * Aviso al entrar: las peleas 1v1 que otros jugadores empezaron contra mis
 * peleones desde la ultima vez que lo vi. Solo consulta: no decide nada del juego.
 * Ninguna de las dos rutas crea guardian; sin cookie no hay nada que avisar.
 */
import type { FastifyInstance } from 'fastify';
import { peleasVistasBody, type AvisoPeleas } from '@camorra/shared';
import { rachaCortada } from '@camorra/engine';
import { prisma } from './db.js';
import { currentKeeperId } from './keeper.js';

/** Las filas del modal son compactas: caben 10 sin que se haga largo. */
export const AVISO_MAX = 10;
/** Quien nunca ha visto el aviso (p.ej. al desplegarlo) no recibe su historial entero. */
export const VENTANA_PRIMERA_VEZ_MS = 7 * 24 * 60 * 60 * 1000;

const VACIO: AvisoPeleas = { peleas: [], total: 0, hasta: null };

export function registerAvisos(app: FastifyInstance): void {
  app.get('/api/avisos/peleas', async (request): Promise<AvisoPeleas> => {
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return VACIO;

    const keeper = await prisma.keeper.findUnique({
      where: { id: keeperId },
      select: { peleasVistasHasta: true },
    });
    const desde = keeper?.peleasVistasHasta ?? new Date(Date.now() - VENTANA_PRIMERA_VEZ_MS);
    const where = {
      createdAt: { gt: desde },
      bruteB: { keeperId },
      // Con NULL, un `not: keeperId` a secas descartaria al atacante sin guardian.
      bruteA: { OR: [{ keeperId: null }, { keeperId: { not: keeperId } }] },
    };

    const [total, fights] = await Promise.all([
      prisma.fight.count({ where }),
      prisma.fight.findMany({
        where,
        include: { bruteA: true, bruteB: true },
        orderBy: { createdAt: 'desc' },
        take: AVISO_MAX,
      }),
    ]);

    return {
      peleas: fights.map((fight) => ({
        id: fight.id,
        createdAt: fight.createdAt.toISOString(),
        mio: { name: fight.bruteB.name, slug: fight.bruteB.slug },
        rival: { name: fight.bruteA.name, slug: fight.bruteA.slug, level: fight.bruteA.level },
        gane: fight.winnerId === fight.bruteBId,
        rachaCortada: rachaCortada(fight.winnerId === fight.bruteBId, fight.rachaAntesB),
      })),
      total,
      hasta: fights[0]?.createdAt.toISOString() ?? null,
    };
  });

  app.post('/api/avisos/peleas/vistas', async (request) => {
    const { hasta } = peleasVistasBody.parse(request.body);
    const keeperId = await currentKeeperId(request);
    if (keeperId !== null) {
      const corte = new Date(hasta);
      // Solo avanza: un corte viejo (otra pestana, otro dispositivo) no hace volver nada.
      await prisma.keeper.updateMany({
        where: {
          id: keeperId,
          OR: [{ peleasVistasHasta: null }, { peleasVistasHasta: { lt: corte } }],
        },
        data: { peleasVistasHasta: corte },
      });
    }
    return { ok: true as const };
  });
}
