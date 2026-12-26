import { gsap } from 'gsap';

/** Movimientos por tramo. Una pelea larga pasa de mil: quedan unas decenas de tramos. */
const POR_TRAMO = 40;

/**
 * Cuanto antes que su primer movimiento empieza un tramo. GSAP no pinta lo que esta justo en el
 * segundo 0 de una linea hija hasta pasarlo, y un `fijar` llegaria un fotograma tarde.
 */
const MARGEN = 0.001;

/**
 * Reparte los movimientos de una linea en lineas hijas, por orden de entrada.
 *
 * En cada fotograma GSAP recorre todos los hijos que ya empezaron, tambien los acabados: cuanto
 * mas avanzaba la pelea, mas costaba. Un tramo acabado se despacha de una vez. Se cortan en el
 * orden en que GSAP los pinta, asi que lo que se pisa se sigue pisando igual, y cada uno
 * conserva su instante.
 */
export function agruparPorTramos(linea: gsap.core.Timeline, porTramo = POR_TRAMO): void {
  const hijos = linea.getChildren(false);
  for (let i = 0; i < hijos.length; i += porTramo) {
    const grupo = hijos.slice(i, i + porTramo);
    const inicio = Math.max(0, (grupo[0]?.startTime() ?? 0) - MARGEN);
    const tramo = gsap.timeline();
    for (const hijo of grupo) tramo.add(hijo, hijo.startTime() - inicio);
    linea.add(tramo, inicio);
  }
}
