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

/**
 * WhatsApp a veces no ensena la imagen entera sino un cuadrado recortado del centro
 * (x de 285 a 915), y muy pequeno. Todo lo que importa va dentro de ese cuadrado: los
 * peleones juntos, cerca del centro, y grandes; los lados quedan de fondo.
 */
const SITIOS = {
  1: { escala: 3.2, x: [400] },
  2: { escala: 2.7, x: [330, 482] },
} as const;

const enGuardia = (): Frame => ({ t: 0, parts: { ...COMBATE.parts } });

const figuraDeLuchador = (l: LuchadorOg): string =>
  figuraDe(lookFrom(l.appearance, l.slug), enGuardia(), armaVisible(l.weapons));

/** Un peleon de pie en x; espejado, mira a la izquierda. */
const colocar = (figura: string, x: number, escala: number, espejado: boolean): string =>
  `<g transform="translate(${x} ${SUELO}) scale(${escala})${espejado ? ' scale(-1 1)' : ''}">${figura}</g>`;

function lado(luchadores: LuchadorOg[], derecha: boolean): string {
  const sitio = luchadores.length >= 2 ? SITIOS[2] : SITIOS[1];
  return luchadores
    .slice(0, 2)
    .map((l, i) => {
      const x = sitio.x[i] ?? 0;
      // El lado B, espejado: mira hacia el A.
      return colocar(figuraDeLuchador(l), derecha ? 1200 - x : x, sitio.escala, derecha);
    })
    .join('');
}

const titulo = (texto: string, y = 124, tamano = 88): string =>
  `<text x="600" y="${y}" text-anchor="middle" font-family="Alegreya" font-size="${tamano}"
          font-weight="800" fill="#f2e8dc">${texto}</text>`;

/** 1200x630, en las letras de la marca (Alegreya y Alegreya Sans): el servidor las carga. */
const lienzo = (defs: string, cuerpo: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      ${RECORTE}
      ${defs}
    </defs>
    <rect width="1200" height="630" fill="#241f1c"/>
    <rect y="${SUELO + 4}" width="1200" height="5" fill="#4a423c"/>
    ${cuerpo}
    <text x="600" y="612" text-anchor="middle" font-family="Alegreya Sans" font-size="26"
          font-weight="500" fill="#a89684" letter-spacing="6">CAMORRA</text>
  </svg>`;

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
  const { escala, x } = { escala: SITIOS[1].escala, x: SITIOS[1].x[0] };
  const silueta = figuraDe(lookFrom(RIVAL_POR_LLEGAR, 'por-llegar'), enGuardia());
  return lienzo(
    `<filter id="sombra" x="-10%" y="-10%" width="120%" height="120%">
        <feFlood flood-color="#3a332e"/>
        <feComposite in2="SourceAlpha" operator="in"/>
      </filter>`,
    `<g filter="url(#recorte)">${colocar(figuraDeLuchador(retador), x, escala, false)}</g>
    <g filter="url(#sombra)">${colocar(silueta, 1200 - x, escala, true)}</g>
    <text x="${1200 - x}" y="${SUELO - 255}" text-anchor="middle" font-family="Alegreya" font-size="150"
          font-weight="800" fill="#a89684">?</text>
    ${titulo('¿Te atreves?')}`,
  );
}

/** La de un combate: los de cada lado, frente a frente, sin desvelar quien gano. */
export function ogCombateSvg(a: LuchadorOg[], b: LuchadorOg[]): string {
  return lienzo(
    '',
    `<g filter="url(#recorte)">${lado(a, false)}${lado(b, true)}</g>
    ${titulo('¿Quién ganó?')}`,
  );
}

export interface FichaOg {
  level: number;
  wins: number;
  losses: number;
}

const cuenta = (n: number, una: string, varias: string): string => `${n} ${n === 1 ? una : varias}`;

/** La de la ficha de un peleon: el solo, en guardia, con su nivel y su historial. */
export function ogFichaSvg(peleon: LuchadorOg, ficha: FichaOg): string {
  const historial = `${cuenta(ficha.wins, 'victoria', 'victorias')} · ${cuenta(ficha.losses, 'derrota', 'derrotas')}`;
  return lienzo(
    '',
    `<g filter="url(#recorte)">${colocar(figuraDeLuchador(peleon), 560, 3.4, false)}</g>
    ${titulo(`Nivel ${ficha.level}`, 96, 76)}
    <text x="600" y="142" text-anchor="middle" font-family="Alegreya Sans" font-size="32"
          font-weight="500" fill="#a89684">${historial}</text>`,
  );
}
