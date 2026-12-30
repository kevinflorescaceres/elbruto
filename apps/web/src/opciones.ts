/**
 * Opciones del jugador, sin cuenta: viven en este navegador. Si el almacen no
 * existe, lanza o trae algo raro, mandan las de por defecto.
 */
import { z } from 'zod/mini';
import { almacenPorDefecto, type Almacen } from './almacen.js';

export interface Opciones {
  /** Abrir el modal de novedades al entrar si hay alguna sin ver. */
  novedadesAlEntrar: boolean;
  /** Abrir el aviso de las peleas que otros empezaron contra mis peleones. */
  peleasAlEntrar: boolean;
  /** En el movil, elegir rival en el carrusel de tarjetas grandes; sin el, la lista. */
  carruselRivales: boolean;
}

export const OPCIONES_POR_DEFECTO: Opciones = {
  novedadesAlEntrar: true,
  peleasAlEntrar: true,
  carruselRivales: true,
};

const CLAVE = 'camorra:opciones';

// Cada campo con su valor por defecto: lo guardado antes de una opcion nueva sigue valiendo.
const esquema = z.object({
  novedadesAlEntrar: z._default(z.boolean(), true),
  peleasAlEntrar: z._default(z.boolean(), true),
  carruselRivales: z._default(z.boolean(), true),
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
