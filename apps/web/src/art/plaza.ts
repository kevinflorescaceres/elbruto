/**
 * La Plaza de la Fuente como imagen suelta, para el fondo de la portada. La web carga el
 * archivo (`plaza.svg`), no este modulo: los ocho escenarios no entran en el JS inicial.
 */
import { ESCENARIOS, type Pieza } from './escenarios.js';

export const rutas = (piezas: readonly Pieza[]): string =>
  piezas
    .map(
      (pz) =>
        `<path d="${pz.d}" fill="${pz.color}"${pz.alfa === undefined ? '' : ` opacity="${pz.alfa}"`}${
          pz.trazo === undefined
            ? ''
            : ` stroke="${pz.trazo.color}" stroke-width="${pz.trazo.grosor}" stroke-linecap="round" stroke-linejoin="round"`
        }/>`,
    )
    .join('');

export const plazaSvg = (): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="420" viewBox="0 0 1440 420">${rutas(ESCENARIOS.find((e) => e.id === 'plaza')?.piezas ?? [])}</svg>\n`;
