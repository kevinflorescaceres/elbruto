/** La velocidad a la que se ven las peleas: la ultima elegida, guardada en este navegador. */
import { almacenPorDefecto, type Almacen } from './almacen.js';

const VELOCIDADES = [1, 2, 4] as const;
export type Velocidad = (typeof VELOCIDADES)[number];

const CLAVE = 'camorra:velocidad';

/** La que toca al pulsar el boton: ×1, ×2, ×4 y vuelta. */
export const siguienteVelocidad = (v: Velocidad): Velocidad =>
  VELOCIDADES[(VELOCIDADES.indexOf(v) + 1) % VELOCIDADES.length] ?? 1;

export function leerVelocidad(almacen: Almacen | null = almacenPorDefecto()): Velocidad {
  try {
    const guardada = almacen?.getItem(CLAVE);
    return VELOCIDADES.find((v) => String(v) === guardada) ?? 1;
  } catch {
    return 1;
  }
}

export function guardarVelocidad(
  velocidad: Velocidad,
  almacen: Almacen | null = almacenPorDefecto(),
): void {
  try {
    almacen?.setItem(CLAVE, String(velocidad));
  } catch {
    // Sin almacen dura lo que la pagina.
  }
}
