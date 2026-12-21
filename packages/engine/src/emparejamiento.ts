import { hashString, mulberry32, pick } from './prng.js';

// A quien se puede atacar. El rango solo se abre hacia arriba: atacar a alguien
// dos niveles por detras seria abusar de los debiles, pero buscar a uno que va
// por delante es un riesgo que el jugador elige.

/** Niveles por debajo del atacante que aun se pueden atacar. */
export const NIVELES_ABAJO = 1;
/** Niveles por encima del atacante que aun se pueden atacar. */
export const NIVELES_ARRIBA = 3;
/** Diferencia desde la que un rival cuenta como gigante. */
export const GIGANTE_DESDE = 2;

export function puedeAtacar(miNivel: number, nivelRival: number): boolean {
  const diferencia = nivelRival - miNivel;
  return diferencia >= -NIVELES_ABAJO && diferencia <= NIVELES_ARRIBA;
}

/**
 * Lo que se busca para rival del dia: uno de tu nivel o uno por delante. Ni el de
 * -1, que es el facil, ni un gigante, al que casi nunca se le gana.
 */
export function encajaRivalDelDia(miNivel: number, nivelRival: number): boolean {
  const diferencia = nivelRival - miNivel;
  return diferencia === 0 || diferencia === 1;
}

export function esGigante(miNivel: number, nivelRival: number): boolean {
  return nivelRival - miNivel >= GIGANTE_DESDE;
}

/**
 * El rival del dia: uno de los candidatos, el mismo para el mismo peleon y el
 * mismo dia (la semilla es slug + dia). Se ordenan antes para que no dependa del
 * orden en que llegan. Sin candidatos, nadie.
 */
export function elegirRivalDelDia(candidatos: readonly string[], semilla: string): string | null {
  if (candidatos.length === 0) return null;
  const orden = [...candidatos].sort();
  return pick(mulberry32(hashString(semilla)), orden);
}
