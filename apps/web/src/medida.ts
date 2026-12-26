/**
 * Como le va la pelea a quien la ve de verdad: cuanto tardo en estar lista y a cuantos fotogramas
 * fue. Se manda una vez por pelea, sin decir quien ni cual (lo cuenta `Legal.tsx`). Los numeros
 * se leen con `pnpm admin medidas`.
 */
import type { MedidaPelea } from '@camorra/shared';

/** Mas largo que esto no es un fotograma: la pestana estaba tapada. */
const HUECO = 2000;
/** Un tiron que se nota. */
const TIRON = 50;
/** Con menos, los fotogramas no dicen nada. */
const MINIMO_MS = 2000;

export interface Contador {
  fotograma(ms: number): void;
  /** Nulo si se vio tan poco que no cuenta. */
  resumen(): Pick<MedidaPelea, 'fps' | 'tirones' | 'segundos'> | null;
}

export function contarFotogramas(): Contador {
  let tiempo = 0;
  let fotogramas = 0;
  let tirones = 0;
  return {
    fotograma(ms) {
      if (ms <= 0 || ms > HUECO) return;
      tiempo += ms;
      fotogramas++;
      if (ms > TIRON) tirones++;
    },
    resumen() {
      if (tiempo < MINIMO_MS) return null;
      return {
        fps: Math.round((fotogramas * 1000) / tiempo),
        tirones,
        segundos: Math.round(tiempo / 1000),
      };
    },
  };
}

let primera = true;

/**
 * Desde cuando se cuenta la espera. Abriendo el enlace, desde que se pide la pagina; viniendo de
 * otra, desde que se entra en la pelea. Solo la primera de cada visita puede ser de enlace.
 */
export function empezarEspera(): { entrada: MedidaPelea['entrada']; desde: number } {
  const navegacion = performance.getEntriesByType('navigation')[0];
  const directa =
    primera &&
    navegacion !== undefined &&
    new URL(navegacion.name).pathname === window.location.pathname;
  primera = false;
  return directa
    ? { entrada: 'enlace', desde: 0 }
    : { entrada: 'dentro', desde: performance.now() };
}

/** Sin esperar respuesta: sale aunque se cierre la pagina, y si se pierde no pasa nada. */
export function mandarMedida(medida: MedidaPelea): void {
  const cuerpo = new Blob([JSON.stringify(medida)], { type: 'application/json' });
  navigator.sendBeacon?.('/api/medidas', cuerpo);
}
