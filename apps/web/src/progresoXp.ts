/**
 * Lo que dibuja el medidor del final: de donde venia la barra de experiencia, adonde
 * llega y si se completo el nivel. La regla (cuanta experiencia pide cada nivel) es
 * del motor; aqui solo se deshace la suma con lo que el servidor devolvio al pelear.
 */
import { xpForLevel } from '@camorra/engine';

export interface ProgresoXp {
  /** El nivel en el que se peleo. */
  nivel: number;
  antes: number;
  despues: number;
  requerida: number;
  ganada: number;
  sube: boolean;
}

export function progresoXp(
  peleon: { level: number; xp: number; xpToNextLevel: number },
  resultado: { xpGained: number; leveledUp: boolean },
): ProgresoXp {
  const ganada = resultado.xpGained;
  if (resultado.leveledUp) {
    // La ficha ya viene con el nivel nuevo y lo que sobro de experiencia.
    const nivel = Math.max(1, peleon.level - 1);
    const requerida = xpForLevel(nivel);
    const antes = Math.min(requerida, Math.max(0, requerida - (ganada - peleon.xp)));
    return { nivel, antes, despues: requerida, requerida, ganada, sube: true };
  }
  const requerida = peleon.xpToNextLevel;
  const despues = Math.min(peleon.xp, requerida);
  return {
    nivel: peleon.level,
    antes: Math.max(0, despues - ganada),
    despues,
    requerida,
    ganada,
    sube: false,
  };
}
