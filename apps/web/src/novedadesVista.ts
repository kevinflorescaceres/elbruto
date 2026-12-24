/**
 * Que novedad vio por ultima vez este navegador. Es lo unico de las novedades que se
 * baja al arrancar, para el punto de la barra: los textos (novedades.ts) van aparte.
 *
 * Puro salvo el almacen, que se inyecta para poder probarlo.
 */
import { almacenPorDefecto, type Almacen } from './almacen.js';

/** La fecha de la primera entrada de `NOVEDADES`. novedades.test.ts falla si no coincide. */
export const ULTIMA_NOVEDAD = '2026-12-25';

const CLAVE = 'camorra:novedades-vista';

/**
 * Sin vista guardada es la primera visita: no hay nada "nuevo" para quien no
 * conocia lo de antes. `estrenarVista` la guarda para que el siguiente cambio si avise.
 */
export const hayNovedad = (vista: string | null): boolean =>
  vista !== null && vista !== ULTIMA_NOVEDAD;

export function leerVista(almacen: Almacen | null = almacenPorDefecto()): string | null {
  try {
    return almacen?.getItem(CLAVE) ?? null;
  } catch {
    return null;
  }
}

export function marcarVista(almacen: Almacen | null = almacenPorDefecto()): void {
  try {
    almacen?.setItem(CLAVE, ULTIMA_NOVEDAD);
  } catch {
    // Sin almacen todo es primera visita: ni punto ni modal, y no rompe nada.
  }
}

/** En la primera visita, da por vista la ultima entrada; despues no toca nada. */
export function estrenarVista(almacen: Almacen | null = almacenPorDefecto()): void {
  if (leerVista(almacen) === null) marcarVista(almacen);
}
