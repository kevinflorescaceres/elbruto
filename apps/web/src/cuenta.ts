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

/**
 * La casilla para llevar a la cuenta los peleones sin cuenta de este navegador.
 * Sin marcar por defecto: quien entra con el enlace o la clave de otro (o en un
 * movil prestado) no debe regalarle los suyos sin darse cuenta.
 */
export function textoAdopcion(
  me: { brutes: { name: string }[]; account: { email: string } | null } | undefined,
): string | null {
  if (me === undefined || me.account !== null) return null;
  const [unico] = me.brutes;
  if (unico === undefined) return null;
  if (me.brutes.length === 1)
    return `Pasar a ${unico.name}, que está en este navegador, a esta cuenta`;
  return `Pasar a esta cuenta los ${me.brutes.length} peleones de este navegador`;
}
