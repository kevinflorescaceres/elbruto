/** El aviso para todos que este navegador ya cerro. Solo el ultimo: sale uno a la vez. */
import { almacenPorDefecto, type Almacen } from './almacen.js';

const CLAVE = 'camorra:aviso-cerrado';
/** Sin almacen (modo privado), al menos no vuelve al cambiar de pagina. */
let enMemoria: string | null = null;

export function avisoCerrado(almacen: Almacen | null = almacenPorDefecto()): string | null {
  try {
    return almacen?.getItem(CLAVE) ?? enMemoria;
  } catch {
    return enMemoria;
  }
}

export function cerrarAviso(id: string, almacen: Almacen | null = almacenPorDefecto()): void {
  enMemoria = id;
  try {
    almacen?.setItem(CLAVE, id);
  } catch {
    // Sin sitio donde guardarlo: queda en memoria.
  }
}
