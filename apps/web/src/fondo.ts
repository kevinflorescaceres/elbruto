/**
 * El fondo de la pagina sigue la hora del telefono (DESIGN.md, Fondos de la hora):
 * amanecer de 6 a 11, azulejo de 11 a 17, atardecer de 17 a 21 y noche de puerto
 * el resto. Con la opcion de fondo fijo, el muro descascarado. La hoja de estilos
 * pinta cada uno segun `data-fondo` en <html>.
 */
import { leerOpciones } from './opciones.js';

export type Fondo = 'amanecer' | 'azulejo' | 'atardecer' | 'noche' | 'muro';

export function fondoDeLaHora(hora: number): Fondo {
  if (hora >= 6 && hora < 11) return 'amanecer';
  if (hora >= 11 && hora < 17) return 'azulejo';
  if (hora >= 17 && hora < 21) return 'atardecer';
  return 'noche';
}

export function fondoActual(fijo: boolean, ahora: Date): Fondo {
  return fijo ? 'muro' : fondoDeLaHora(ahora.getHours());
}

export function aplicarFondo(fijo = leerOpciones().fondoFijo): void {
  document.documentElement.dataset.fondo = fondoActual(fijo, new Date());
}

/** Al cargar y al volver a la pestana: la hora pudo cambiar con la pagina abierta. */
export function seguirLaHora(): void {
  aplicarFondo();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') aplicarFondo();
  });
}
