import type { Escenario } from './art/escenarios.js';

/**
 * Los carteles del combate (el sitio, «¡Camorra!» y «Gana X»), en HTML encima del lienzo: salen a la
 * resolucion de la pantalla, y llevan la misma letra y el mismo filete que la cabecera del
 * modal del final, que sale del de cierre. La linea de tiempo los mueve como al resto.
 */

/** La capa donde caen, ya puesta sobre el lienzo. El combate se lee en voz alta por otro lado. */
export function montarCarteles(contenedor: HTMLElement): HTMLElement {
  const capa = document.createElement('div');
  capa.className = 'carteles-combate';
  capa.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(capa);
  return capa;
}

/**
 * Desde aqui, en un telefono el cartel se parte en dos lineas («Ganan X y Y», del 2v2) y le
 * taparia la cara a quien celebra: lleva `es-largo`, con la letra mas chica (styles.css).
 */
const LETRAS_LARGO = 23;

/** Cuelga un cartel en la capa, invisible: lo ensena la linea de tiempo. */
export function colgarCartel(
  capa: HTMLElement,
  texto: string,
  { grande, queda }: { grande: boolean; queda: boolean },
): HTMLElement {
  const cartel = document.createElement('div');
  cartel.className = [
    'cartel-combate',
    grande && 'es-grande',
    queda && 'es-cierre',
    queda && texto.length >= LETRAS_LARGO && 'es-largo',
  ]
    .filter(Boolean)
    .join(' ');
  cartel.style.opacity = '0';
  const letra = document.createElement('div');
  letra.className = 'cartel-combate-letra';
  const gana = document.createElement('span');
  gana.className = 'cartel-gana';
  gana.textContent = texto;
  letra.appendChild(gana);
  cartel.appendChild(letra);
  const sitio = document.createElement('div');
  sitio.className = 'cartel-sitio';
  sitio.appendChild(cartel);
  capa.appendChild(sitio);
  return cartel;
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * La medalla del sitio: el mismo cartel, mas chico, con el emblema en un disco montado en
 * el canto de arriba. Ni madera ni oro: el sitio no se gana (The Cartel Rule).
 */
export function colgarMedalla(capa: HTMLElement, { nombre, emblema }: Escenario): HTMLElement {
  const cartel = colgarCartel(capa, nombre, { grande: false, queda: false });
  cartel.classList.add('es-sitio');
  const disco = document.createElement('div');
  disco.className = 'cartel-emblema';
  const dibujo = document.createElementNS(SVG, 'svg');
  dibujo.setAttribute('viewBox', '0 0 64 64');
  for (const pieza of emblema) {
    const ruta = document.createElementNS(SVG, 'path');
    ruta.setAttribute('d', pieza.d);
    ruta.setAttribute('fill', pieza.color);
    if (pieza.alfa !== undefined) ruta.setAttribute('opacity', String(pieza.alfa));
    if (pieza.trazo !== undefined) {
      ruta.setAttribute('stroke', pieza.trazo.color);
      ruta.setAttribute('stroke-width', String(pieza.trazo.grosor));
      ruta.setAttribute('stroke-linejoin', 'round');
      ruta.setAttribute('stroke-linecap', 'round');
    }
    dibujo.appendChild(ruta);
  }
  disco.appendChild(dibujo);
  cartel.appendChild(disco);
  return cartel;
}
