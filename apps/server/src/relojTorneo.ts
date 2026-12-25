/**
 * El reloj del torneo: cierra el dia a medianoche y despierta en cada ronda. Si el
 * proceso estaba apagado, la primera visita cierra lo pendiente (torneoRutas.ts).
 */
import { nombreDeRonda } from '@camorra/engine';
import type { FastifyBaseLogger } from 'fastify';
import { gameDay, nextReset, prisma } from './db.js';
import { enviarAvisos, prepararPush, type EnviarPush } from './push.js';
import { cerrarTorneos } from './torneo.js';

const REINTENTO_MS = 60_000;
const HORA_MS = 60 * 60 * 1000;
/** Mas tarde ya se jugaron otras rondas. */
const TTL_RONDA_S = 3 * 60 * 60;

/** La proxima ronda de hoy o la proxima medianoche, lo que llegue antes. */
export async function proximoToque(ahora: Date): Promise<Date> {
  const ronda = await prisma.torneoPelea.findFirst({
    where: { dia: gameDay(ahora), visibleDesde: { gt: ahora } },
    orderBy: { visibleDesde: 'asc' },
    select: { visibleDesde: true },
  });
  return ronda?.visibleDesde ?? nextReset(ahora);
}

/** Sin decir quien gano: eso se ve al entrar. */
function textoDeAviso(ronda: number, rondas: number): string {
  if (ronda === rondas) return 'Ya se jugó tu final. Entra a verla.';
  const nombre = nombreDeRonda(ronda, rondas).toLowerCase();
  return `Ya se jugó tu pelea de ${nombre.startsWith('ronda') ? 'la ' : ''}${nombre}. Entra a verla.`;
}

/**
 * Un aviso por suscripcion a cada guardian con algun peleon que peleo la ultima ronda jugada
 * hoy. Nulo: nada que avisar.
 */
export async function avisarRonda(
  ahora: Date,
  enviar: EnviarPush,
  log?: FastifyBaseLogger,
): Promise<{ enviados: number; borrados: number } | null> {
  const ultima = await prisma.torneoPelea.findFirst({
    where: { dia: gameDay(ahora), visibleDesde: { lte: ahora } },
    orderBy: { visibleDesde: 'desc' },
    select: {
      dia: true,
      ronda: true,
      visibleDesde: true,
      torneo: { select: { rondas: true, rondasAvisadas: true } },
    },
  });
  if (ultima === null) return null;
  const { dia, ronda, visibleDesde } = ultima;
  const { rondas, rondasAvisadas } = ultima.torneo;
  if (ronda <= rondasAvisadas) return null;

  // Antes de enviar: es mejor perder un aviso que repetirlo. Con dos a la vez, solo sigue uno.
  const { count } = await prisma.torneo.updateMany({
    where: { dia, rondasAvisadas },
    data: { rondasAvisadas: ronda },
  });
  if (count === 0 || ahora.getTime() - visibleDesde.getTime() >= HORA_MS) return null;

  const guardian = { select: { keeperId: true } } as const;
  const peleas = await prisma.torneoPelea.findMany({
    // Sin semilla no hubo pelea: paso directo.
    where: { dia, ronda, seed: { not: null } },
    select: { id: true, bruteA: guardian, bruteB: guardian },
  });
  const suyas = new Map<string, Set<string>>();
  for (const { id, bruteA, bruteB } of peleas) {
    for (const keeperId of [bruteA?.keeperId, bruteB?.keeperId]) {
      if (keeperId) suyas.set(keeperId, (suyas.get(keeperId) ?? new Set()).add(id));
    }
  }

  const cuerpo = textoDeAviso(ronda, rondas);
  const subs = await prisma.pushSubscription.findMany({
    where: { keeperId: { in: [...suyas.keys()] } },
  });
  const envios = subs.map((sub) => {
    const [pelea, otra] = suyas.get(sub.keeperId) ?? [];
    const url = otra === undefined ? `/torneo/pelea/${pelea}` : '/torneo';
    return { sub, payload: JSON.stringify({ titulo: 'Torneo', cuerpo, url }) };
  });
  return enviarAvisos(envios, enviar, log);
}

export function programarTorneo(log: FastifyBaseLogger): void {
  const enviar = prepararPush(TTL_RONDA_S);

  const avisar = (ahora: Date): void => {
    if (enviar === null) return;
    avisarRonda(ahora, enviar, log)
      .then((r) => r !== null && log.info(r, 'Aviso del torneo enviado'))
      .catch((error: unknown) => log.error({ err: error }, 'Aviso del torneo fallido'));
  };

  const vuelta = async (): Promise<void> => {
    let espera = REINTENTO_MS;
    try {
      const ahora = new Date();
      await cerrarTorneos(ahora);
      // Sin esperarlo: un envio lento o fallido no atrasa la ronda siguiente.
      avisar(ahora);
      // Un segundo de margen, por si el temporizador se adelanta.
      espera = (await proximoToque(ahora)).getTime() + 1000 - Date.now();
    } catch (error) {
      log.error({ err: error }, 'Vuelta del torneo fallida');
    }
    setTimeout(() => void vuelta(), Math.max(0, espera)).unref();
  };
  void vuelta();
}
