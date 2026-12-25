/** Las rutas del torneo. Aparte de `torneo.ts`, que lo usa `routes.ts` y no puede importarlo. */
import type { FastifyInstance } from 'fastify';
import { TORNEO_POR_PERSONA } from '@camorra/engine';
import { torneoInscripcionBody, type Torneo } from '@camorra/shared';
import { z } from 'zod';
import { prisma, snapshotToProfile } from './db.js';
import { currentKeeperId } from './keeper.js';
import { HttpError, loadOwnBrute } from './routes.js';
import {
  bloquearInscripciones,
  cerrarTorneos,
  copiaConNombre,
  diaDeInscripcion,
  leerTorneo,
  peleaVisible,
} from './torneo.js';

const idParams = z.object({ id: z.string().min(1) });

/** Apunta un peleon al torneo de `dia`. Repetirlo no hace nada. */
export async function inscribir(
  bruteId: string,
  keeperId: string,
  dia: string,
  ahora: Date,
): Promise<void> {
  const cambio = new HttpError(409, 'El día cambió. Inscríbete otra vez.');
  if (dia !== diaDeInscripcion(ahora)) throw cambio;
  await prisma.$transaction(async (tx) => {
    await bloquearInscripciones(tx);
    if ((await tx.torneo.findUnique({ where: { dia } })) !== null) throw cambio;
    // Bloqueado hasta terminar: dos a la vez no pasan los dos el tope.
    await tx.$queryRaw`SELECT "id" FROM "Keeper" WHERE "id" = ${keeperId} FOR UPDATE`;
    // Pudo cambiar de guardian mientras se esperaba.
    const mio = await tx.brute.count({ where: { id: bruteId, keeperId, isBot: false } });
    if (mio === 0) throw new HttpError(403, 'Este luchador no es tuyo');
    const otros = await tx.torneoInscripcion.count({
      where: { dia, bruteId: { not: bruteId }, brute: { keeperId } },
    });
    const ya = await tx.torneoInscripcion.count({ where: { dia, bruteId } });
    if (ya > 0) return;
    if (otros >= TORNEO_POR_PERSONA) {
      throw new HttpError(
        409,
        `Ya tienes ${TORNEO_POR_PERSONA} peleones inscritos. Quita uno para inscribir a otro.`,
      );
    }
    await tx.torneoInscripcion.createMany({ data: [{ dia, bruteId }], skipDuplicates: true });
  });
}

async function quitar(bruteId: string, dia: string, ahora: Date): Promise<void> {
  const cambio = new HttpError(409, 'El día cambió.');
  if (dia !== diaDeInscripcion(ahora)) throw cambio;
  await prisma.$transaction(async (tx) => {
    await bloquearInscripciones(tx);
    if ((await tx.torneo.findUnique({ where: { dia } })) !== null) throw cambio;
    await tx.torneoInscripcion.deleteMany({ where: { dia, bruteId } });
  });
}

export function registerTorneo(app: FastifyInstance): void {
  /** Un fallo al cerrar no tumba la lectura: se registra, y la siguiente visita lo reintenta. */
  const cerrar = async (ahora: Date): Promise<void> => {
    try {
      await cerrarTorneos(ahora);
    } catch (error) {
      app.log.error(error, 'No se ha podido cerrar el torneo');
    }
  };

  app.get('/api/torneo', async (request): Promise<Torneo> => {
    const ahora = new Date();
    await cerrar(ahora);
    return leerTorneo(ahora, await currentKeeperId(request));
  });

  app.post('/api/torneo/inscripcion', async (request): Promise<Torneo> => {
    const ahora = new Date();
    await cerrar(ahora);
    const { slug, dia } = torneoInscripcionBody.parse(request.body);
    const { id, keeperId } = await loadOwnBrute(request, slug);
    // loadOwnBrute ya exige que sea el guardian de la cookie.
    await inscribir(id, keeperId as string, dia, ahora);
    return leerTorneo(ahora, keeperId);
  });

  app.post('/api/torneo/inscripcion/quitar', async (request): Promise<Torneo> => {
    const ahora = new Date();
    await cerrar(ahora);
    const { slug, dia } = torneoInscripcionBody.parse(request.body);
    const { id, keeperId } = await loadOwnBrute(request, slug);
    await quitar(id, dia, ahora);
    return leerTorneo(ahora, keeperId);
  });

  app.get('/api/torneo/peleas/:id', async (request) => {
    const ahora = new Date();
    await cerrar(ahora);
    const { id } = idParams.parse(request.params);
    const pelea = await peleaVisible(id, ahora);
    // El mismo cuerpo si no existe que si aun no es su hora.
    if (pelea === null) throw new HttpError(404, 'Combate no encontrado');

    return {
      id: pelea.id,
      dia: pelea.dia,
      ronda: pelea.ronda,
      rondas: pelea.torneo.rondas,
      createdAt: pelea.visibleDesde.toISOString(),
      seed: pelea.seed,
      engineVersion: pelea.engineVersion,
      winner: pelea.gana === 'B' ? 'B' : 'A',
      snapshotA: snapshotToProfile(copiaConNombre(pelea.snapshotA, pelea.bruteA)),
      snapshotB: snapshotToProfile(copiaConNombre(pelea.snapshotB, pelea.bruteB)),
      // El torneo ni usa ni mueve las rachas.
      rachas: {
        antesA: 0,
        antesB: 0,
        matagigantesAntesA: 0,
        matagigantesAntesB: 0,
        rivalAntesAB: 0,
      },
      botA: false,
      botB: false,
      log: pelea.log,
    };
  });
}
