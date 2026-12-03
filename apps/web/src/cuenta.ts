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
    if (error.status === 429) return 'Demasiados intentos seguidos. Espera un rato y vuelve a probar.';
    return error.message;
  }
  return 'No se ha podido contactar con el servidor. Revisa la conexión y vuelve a probar.';
}

/**
 * Al entrar, los peleones de un navegador sin cuenta pasan a la cuenta. En un
 * movil prestado eso se lleva los del dueno: se dice antes de pulsar.
 */
export function avisoAdopcion(
  me: { brutes: { name: string }[]; account: { email: string } | null } | undefined,
): string | null {
  if (me === undefined || me.account !== null) return null;
  const [unico] = me.brutes;
  if (unico === undefined) return null;
  if (me.brutes.length === 1) return `${unico.name}, que está en este navegador, pasará a tu cuenta.`;
  return `Los ${me.brutes.length} peleones de este navegador pasarán a tu cuenta.`;
}
