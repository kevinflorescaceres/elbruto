/**
 * Las imagenes de vista previa (`og:image`) de un combate y del enlace de reclutar:
 * los peleones de verdad, en guardia; en un combate, sin desvelar quien gano. Sale como texto SVG y
 * el servidor la rasteriza (`apps/server/src/ogImagen.ts`).
 *
 * El servidor de produccion no tiene las dependencias de la web: este archivo
 * se empaqueta solo (con el motor y `shared` dentro) en `dist-og/` al construir
 * la web. Por eso no importa nada de React, Pixi ni el DOM.
 */
import type { Appearance } from '@camorra/engine';
import { armaVisible, lookFrom } from './parts.js';
import { COMBATE, type Frame } from './poses.js';
import { figuraDe } from './svg.js';

export interface LuchadorOg {
  slug: string;
  appearance: Appearance;
  weapons: string[];
}

/** El mismo recorte de papel que `og.svg`: separa al peleon del fondo oscuro. */
export const RECORTE = `<filter id="recorte" x="-10%" y="-10%" width="120%" height="120%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="silueta"/>
        <feFlood flood-color="#ede3d0"/>
        <feComposite in2="silueta" operator="in" result="borde"/>
        <feMerge><feMergeNode in="borde"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>`;

const SUELO = 570;

/** Donde va cada peleon de un lado, de fuera hacia el centro, y a que escala. */
const SITIOS = {
  1: { escala: 3, x: [330] },
  2: { escala: 2.4, x: [170, 400] },
} as const;

const enGuardia = (): Frame => ({ t: 0, parts: { ...COMBATE.parts } });

function lado(luchadores: LuchadorOg[], derecha: boolean): string {
  const sitio = luchadores.length >= 2 ? SITIOS[2] : SITIOS[1];
  return luchadores
    .slice(0, 2)
    .map((l, i) => {
      const x = sitio.x[i] ?? 0;
      const figura = figuraDe(lookFrom(l.appearance, l.slug), enGuardia(), armaVisible(l.weapons));
      // El lado B, espejado: mira hacia el A.
      const donde = derecha
        ? `translate(${1200 - x} ${SUELO}) scale(${sitio.escala}) scale(-1 1)`
        : `translate(${x} ${SUELO}) scale(${sitio.escala})`;
      return `<g transform="${donde}">${figura}</g>`;
    })
    .join('');
}

/** La silueta de quien recibe el enlace: un peleon cualquiera, sin cara, del color del suelo. */
const RIVAL_POR_LLEGAR: Appearance = {
  body: 1,
  head: 0,
  hair: 0,
  skinColor: 0,
  hairColor: 0,
  clothColor: 0,
};

/**
 * La del enlace de reclutar: el que invita, en guardia, frente a una silueta con
 * una interrogacion, que es quien lo recibe.
 */
export function ogRetoSvg(retador: LuchadorOg): string {
  const sitio = SITIOS[1];
  const x = sitio.x[0];
  const suyo = figuraDe(
    lookFrom(retador.appearance, retador.slug),
    enGuardia(),
    armaVisible(retador.weapons),
  );
  const silueta = figuraDe(lookFrom(RIVAL_POR_LLEGAR, 'por-llegar'), enGuardia());
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      ${RECORTE}
      <filter id="sombra" x="-10%" y="-10%" width="120%" height="120%">
        <feFlood flood-color="#3a332e"/>
        <feComposite in2="SourceAlpha" operator="in"/>
      </filter>
    </defs>
    <rect width="1200" height="630" fill="#241f1c"/>
    <rect y="${SUELO + 4}" width="1200" height="5" fill="#4a423c"/>
    <g filter="url(#recorte)"><g transform="translate(${x} ${SUELO}) scale(${sitio.escala})">${suyo}</g></g>
    <g filter="url(#sombra)"><g transform="translate(${1200 - x} ${SUELO}) scale(${sitio.escala}) scale(-1 1)">${silueta}</g></g>
    <text x="${1200 - x}" y="${SUELO - 250}" text-anchor="middle" font-family="Alegreya" font-size="150"
          font-weight="800" fill="#a89684">?</text>
    <text x="600" y="124" text-anchor="middle" font-family="Alegreya" font-size="88"
          font-weight="800" fill="#f2e8dc">¿Te atreves?</text>
    <text x="600" y="612" text-anchor="middle" font-family="Alegreya Sans" font-size="26"
          font-weight="500" fill="#a89684" letter-spacing="6">CAMORRA</text>
  </svg>`;
}

/** 1200x630, en las letras de la marca (Alegreya y Alegreya Sans): el servidor las carga. */
export function ogCombateSvg(a: LuchadorOg[], b: LuchadorOg[]): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      ${RECORTE}
    </defs>
    <rect width="1200" height="630" fill="#241f1c"/>
    <rect y="${SUELO + 4}" width="1200" height="5" fill="#4a423c"/>
    <g filter="url(#recorte)">${lado(a, false)}${lado(b, true)}</g>
    <text x="600" y="124" text-anchor="middle" font-family="Alegreya" font-size="88"
          font-weight="800" fill="#f2e8dc">¿Quién ganó?</text>
    <text x="600" y="612" text-anchor="middle" font-family="Alegreya Sans" font-size="26"
          font-weight="500" fill="#a89684" letter-spacing="6">CAMORRA</text>
  </svg>`;
}
