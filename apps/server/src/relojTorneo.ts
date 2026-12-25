/**
 * El reloj del torneo: cierra el dia a medianoche y despierta en cada ronda. Si el
 * proceso estaba apagado, la primera visita cierra lo pendiente (torneoRutas.ts).
 */
import type { FastifyBaseLogger } from 'fastify';
import { gameDay, nextReset, prisma } from './db.js';
import { cerrarTorneos } from './torneo.js';

const REINTENTO_MS = 60_000;

/** La proxima ronda de hoy o la proxima medianoche, lo que llegue antes. */
export async function proximoToque(ahora: Date): Promise<Date> {
  const ronda = await prisma.torneoPelea.findFirst({
    where: { dia: gameDay(ahora), visibleDesde: { gt: ahora } },
    orderBy: { visibleDesde: 'asc' },
    select: { visibleDesde: true },
  });
  return ronda?.visibleDesde ?? nextReset(ahora);
}

export function programarTorneo(log: FastifyBaseLogger): void {
  const vuelta = async (): Promise<void> => {
    let espera = REINTENTO_MS;
    try {
      const ahora = new Date();
      await cerrarTorneos(ahora);
      // Un segundo de margen, por si el temporizador se adelanta.
      espera = (await proximoToque(ahora)).getTime() + 1000 - Date.now();
    } catch (error) {
      log.error({ err: error }, 'Vuelta del torneo fallida');
    }
    setTimeout(() => void vuelta(), Math.max(0, espera)).unref();
  };
  void vuelta();
}
