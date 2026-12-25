/**
 * La Navidad de 2026: el saludo al entrar y las luces de la barra. Se apagan solos por fecha.
 * Pasado el 6 de enero se puede borrar todo: `navidad`, `SaludoNavidad`, `art/Gorro` y `.luces`.
 *
 * Puro salvo el almacen y el reloj, que se inyectan para poder probarlo.
 */
import { almacenPorDefecto, type Almacen } from './almacen.js';
import { leerVista } from './novedadesVista.js';

const CLAVE = 'camorra:saludo-navidad-2026';

const DESDE = new Date(2026, 11, 24);
/** El primer dia sin saludo y el primero sin luces, en la hora del jugador. */
const SIN_SALUDO = new Date(2026, 11, 29);
const SIN_LUCES = new Date(2027, 0, 7);

export const hayLuces = (ahora = new Date()): boolean => ahora >= DESDE && ahora < SIN_LUCES;

/** A quien ya ha jugado aqui, una vez. En la primera visita no, como las novedades. */
export function haySaludo(
  ahora = new Date(),
  almacen: Almacen | null = almacenPorDefecto(),
): boolean {
  if (ahora < DESDE || ahora >= SIN_SALUDO || leerVista(almacen) === null) return false;
  try {
    return almacen?.getItem(CLAVE) == null;
  } catch {
    return false;
  }
}

export function marcarSaludo(almacen: Almacen | null = almacenPorDefecto()): void {
  try {
    almacen?.setItem(CLAVE, '1');
  } catch {
    // Sin almacen no hay vista guardada, asi que tampoco hay saludo.
  }
}
