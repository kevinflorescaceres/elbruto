/**
 * Quien puede entrar al 2v2 y contra quien. El servidor solo consulta: las
 * reglas viven aqui, junto al combate.
 */

/** Nivel minimo de cada peleon para formar equipo, como retador o como retado. */
export const NIVEL_MINIMO_2V2 = 3;

/** Cuanto pueden separarse las sumas de niveles de los dos equipos. */
export const MARGEN_NIVEL_2V2 = 2;

/** Un peleon entra si tiene el nivel y no le espera una mejora sin elegir. */
export const puedeIrAl2v2 = (level: number, mejoraPendiente: boolean): boolean =>
  level >= NIVEL_MINIMO_2V2 && !mejoraPendiente;

/** Si dos equipos, por la suma de sus niveles, son rivales parejos. */
export const sumasParejas = (mia: number, suya: number): boolean =>
  Math.abs(mia - suya) <= MARGEN_NIVEL_2V2;

/**
 * Las parejas posibles entre estos peleones cuya suma de niveles es pareja con
 * `suma`. El que retan pelea con una de ellas, sorteada.
 */
export function parejasParejas<T extends { level: number }>(
  suma: number,
  peleones: readonly T[],
): [T, T][] {
  const parejas: [T, T][] = [];
  for (let i = 0; i < peleones.length; i++) {
    for (let j = i + 1; j < peleones.length; j++) {
      const a = peleones[i];
      const b = peleones[j];
      if (a !== undefined && b !== undefined && sumasParejas(suma, a.level + b.level)) {
        parejas.push([a, b]);
      }
    }
  }
  return parejas;
}
