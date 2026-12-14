/**
 * La racha de dias seguidos peleando, del guardian. La regla vive en el motor;
 * aqui solo se lee y se escribe.
 */
import type { Prisma } from '@prisma/client';
import { diasSeguidosVivos, siguientesDiasSeguidos } from '@camorra/engine';
import type { Me } from '@camorra/shared';
import { ayerDeJuego, gameDay } from './db.js';

type Fila = { diasSeguidos: number; mejorDiasSeguidos: number; ultimoDiaJugado: string | null };

/**
 * Apunta que el guardian ha peleado hoy. Sin bloquear la fila del guardian (las
 * cuentas la bloquean antes que a los peleones, y la pelea al reves): se escribe
 * solo si nadie la ha cambiado desde que se leyo. Si otra pelea suya se adelanta,
 * ya ha dejado hoy apuntado y no queda nada que hacer.
 */
export async function sumarDiaJugado(
  tx: Prisma.TransactionClient,
  keeperId: string,
  hoy: string,
): Promise<void> {
  const fila = await tx.keeper.findUnique({ where: { id: keeperId } });
  if (fila === null || fila.ultimoDiaJugado === hoy) return;
  const dias = siguientesDiasSeguidos(fila.diasSeguidos, fila.ultimoDiaJugado, hoy, ayerDeJuego());
  await tx.keeper.updateMany({
    where: { id: keeperId, ultimoDiaJugado: fila.ultimoDiaJugado },
    data: {
      diasSeguidos: dias,
      mejorDiasSeguidos: Math.max(dias, fila.mejorDiasSeguidos),
      ultimoDiaJugado: hoy,
    },
  });
}

export const SIN_DIAS: Me['dias'] = { seguidos: 0, mejor: 0, jugoHoy: false };

/** Lo que ve el jugador: la racha si sigue viva, la mejor y si hoy ya cuenta. */
export function diasDe(fila: Fila): Me['dias'] {
  const hoy = gameDay();
  return {
    seguidos: diasSeguidosVivos(fila.diasSeguidos, fila.ultimoDiaJugado, hoy, ayerDeJuego()),
    mejor: fila.mejorDiasSeguidos,
    jugoHoy: fila.ultimoDiaJugado === hoy,
  };
}
