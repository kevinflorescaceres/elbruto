import type { Page } from '@playwright/test';

/**
 * Las violaciones de CSP no rompen la pagina: solo dejan un error en la consola
 * y algo deja de funcionar en silencio. Se recogen para que la prueba las vea.
 */
export function vigilarCSP(page: Page): string[] {
  const violaciones: string[] = [];
  page.on('console', (msg) => {
    const texto = msg.text();
    if (/Content Security Policy|unsafe-eval|Refused to/i.test(texto)) {
      violaciones.push(texto);
    }
  });
  // Un eval bloqueado no sale por la consola: es una excepcion de la pagina.
  page.on('pageerror', (error) => {
    if (/Content Security Policy|unsafe-eval|Refused to/i.test(error.message)) {
      violaciones.push(error.message);
    }
  });
  return violaciones;
}
