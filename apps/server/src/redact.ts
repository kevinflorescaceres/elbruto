/**
 * Los enlaces de recuperacion (/claim/<token>) y de acceso (/entrar/<token>)
 * llevan una llave en la ruta. No deben quedar en los reportes, ni en ntfy, ni en
 * el log del servidor.
 */
export function redactarTokens(ruta: string): string {
  return ruta.replace(/^(\/api)?\/(claim|entrar)\/[^/?#]+/, '$1/$2/…');
}
