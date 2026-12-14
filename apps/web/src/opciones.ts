/**
 * Opciones del jugador, sin cuenta: viven en este navegador. Si el almacen no
 * existe, lanza o trae algo raro, mandan las de por defecto.
 */
import { z } from 'zod';
import { almacenPorDefecto, type Almacen } from './almacen.js';

export interface Opciones {
  /** Abrir el modal de novedades al entrar si hay alguna sin ver. */
  novedadesAlEntrar: boolean;
  /** Abrir el aviso de las peleas que otros empezaron contra mis peleones. */
  peleasAlEntrar: boolean;
  /** El fondo de la pagina quieto (el muro) en vez de seguir la hora. */
  fondoFijo: boolean;
}

export const OPCIONES_POR_DEFECTO: Opciones = {
  novedadesAlEntrar: true,
  peleasAlEntrar: true,
  fondoFijo: false,
};

const CLAVE = 'camorra:opciones';

// Cada campo con su valor por defecto: lo guardado antes de una opcion nueva sigue valiendo.
const esquema = z.object({
  novedadesAlEntrar: z.boolean().default(true),
  peleasAlEntrar: z.boolean().default(true),
  fondoFijo: z.boolean().default(false),
});

export function leerOpciones(almacen: Almacen | null = almacenPorDefecto()): Opciones {
  try {
    const crudo = almacen?.getItem(CLAVE);
    if (crudo === null || crudo === undefined) return OPCIONES_POR_DEFECTO;
    const leido = esquema.safeParse(JSON.parse(crudo));
    return leido.success ? leido.data : OPCIONES_POR_DEFECTO;
  } catch {
    return OPCIONES_POR_DEFECTO;
  }
}

export function guardarOpciones(
  opciones: Opciones,
  almacen: Almacen | null = almacenPorDefecto(),
): void {
  try {
    almacen?.setItem(CLAVE, JSON.stringify(opciones));
  } catch {
    // Sin almacen la opcion dura lo que la pagina: no rompe nada.
  }
}
