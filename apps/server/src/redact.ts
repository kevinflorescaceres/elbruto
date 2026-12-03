/**
 * Los enlaces de recuperacion (/claim/<token>) y de acceso (/entrar/<token>, y su
 * vista previa /api/account/link/<token>) llevan una llave en la ruta. No deben
 * quedar en los reportes, ni en ntfy, ni en el log del servidor.
 */
export function redactarTokens(ruta: string): string {
  return ruta
    .replace(/^(\/api)?\/(claim|entrar)\/[^/?#]+/, '$1/$2/…')
    .replace(/^\/api\/account\/link\/(?!use(?:[/?#]|$))[^/?#]+/, '/api/account/link/…');
}

/**
 * Lo mismo, en cualquier parte de un texto libre: el jugador pega el enlace en el
 * mensaje de un reporte para explicar que no le va.
 */
export function redactarEnTexto(texto: string): string {
  return texto.replace(/\/(claim|entrar)\/[\w-]+/g, '/$1/…');
}
