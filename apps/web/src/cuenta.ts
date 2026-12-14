/**
 * Lo que decide la pagina de cuenta sin React: el modo de la URL, los mensajes
 * de error y el aviso de que los peleones del navegador se van con la cuenta.
 */
import { ApiError } from './api.js';

export type Modo = 'entrar' | 'crear' | 'enlace';

/** `/cuenta?modo=crear` abre directamente el formulario al que se invita. */
export function modoDesdeUrl(valor: string | null): Modo {
  return valor === 'crear' || valor === 'enlace' ? valor : 'entrar';
}

/** El del servidor ya viene en espanol; el del navegador ("Failed to fetch") no. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429)
      return 'Demasiados intentos seguidos. Espera un rato y vuelve a probar.';
    return error.message;
  }
  return 'No se ha podido contactar con el servidor. Revisa la conexión y vuelve a probar.';
}

export interface TextosAdopcion {
  pregunta: string;
  pasar: string;
  dejar: string;
  ayuda: string;
  falta: string;
}

/**
 * La pregunta de que hacer con los peleones sin cuenta de este navegador al entrar.
 * Sin respuesta por defecto: marcada, quien entra con el enlace o la clave de otro
 * (o en un movil prestado) le regala los suyos; sin marcar, el que no la lee pierde
 * los suyos de vista (le paso a uno en prod el 2026-12-10).
 */
export function textosAdopcion(
  me: { brutes: { name: string }[]; account: { email: string } | null } | undefined,
): TextosAdopcion | null {
  if (me === undefined || me.account !== null) return null;
  const [unico] = me.brutes;
  if (unico === undefined) return null;
  if (me.brutes.length === 1)
    return {
      pregunta: `${unico.name} está en este navegador, fuera de cualquier cuenta.`,
      pasar: `Pasar a ${unico.name} a esta cuenta`,
      dejar: `Dejar a ${unico.name} fuera de la cuenta`,
      ayuda: 'Fuera de la cuenta, solo vuelve con su enlace de recuperación.',
      falta: `Elige qué hacer con ${unico.name} antes de entrar.`,
    };
  const n = me.brutes.length;
  return {
    pregunta: `Hay ${n} peleones en este navegador, fuera de cualquier cuenta.`,
    pasar: `Pasar los ${n} a esta cuenta`,
    dejar: 'Dejarlos fuera de la cuenta',
    ayuda: 'Fuera de la cuenta, solo vuelven con su enlace de recuperación.',
    falta: `Elige qué hacer con los ${n} peleones antes de entrar.`,
  };
}
