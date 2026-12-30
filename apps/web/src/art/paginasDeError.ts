/**
 * Los dibujos de las dos paginas que salen cuando no hay juego que ensenar: `perdido.svg` (el
 * 404, pages/NoEncontrada.tsx) y `config/paginas-error/503.html` (el mantenimiento).
 * Se escriben en `pnpm art` y se versionan; paginasDeError.test.ts avisa si difieren.
 */
import { createBrute, getWeapon } from '@camorra/engine';
import { ESCENARIOS } from './escenarios.js';
import { lookFrom, type ArmaVista, type Expresion } from './parts.js';
import { rutas } from './plaza.js';
import { REST, type Frame } from './poses.js';
import { figuraDe } from './svg.js';

const ANCHO = 600;
const ALTO = 400;
const TINTA = '#241f1c';
const TRAZO = `stroke="${TINTA}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** Un trozo del escenario: `x` es donde empieza el recorte. */
const fondo = (id: string, x: number): string =>
  `<g transform="translate(${-x} 0)">${rutas(ESCENARIOS.find((e) => e.id === id)?.piezas ?? [])}</g>`;

function peleon(
  nombre: string,
  sitio: { x: number; y: number; espejado?: boolean },
  parts: Frame['parts'],
  cara: Expresion,
  arma?: ArmaVista,
): string {
  const { appearance, slug } = createBrute(nombre);
  const frame: Frame = { t: 0, parts: { ...REST.parts, ...parts } };
  return (
    `<ellipse cx="${sitio.x}" cy="${sitio.y + 2}" rx="52" ry="9" fill="${TINTA}" opacity="0.22"/>` +
    `<g transform="translate(${sitio.x} ${sitio.y}) scale(${sitio.espejado === true ? -1.7 : 1.7} 1.7)">` +
    `${figuraDe(lookFrom(appearance, slug), frame, arma, cara)}</g>`
  );
}

const lienzo = (cuerpo: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">${cuerpo}</svg>`;

/** Una tabla con punta: apunta a la derecha, o a la izquierda con `espejada`. */
const tabla = (y: number, giro: number, espejada: boolean): string =>
  `<g transform="translate(410 ${y}) rotate(${giro})${espejada ? ' scale(-1 1)' : ''}">` +
  `<path d="M-70 -22 H62 L88 0 L62 22 H-70 Z" fill="#b98a55" ${TRAZO}/>` +
  `<path d="M-56 -8 H20 M-40 10 H52" fill="none" stroke="#8a5f36" stroke-width="3" stroke-linecap="round"/></g>`;

/** El 404 pintado a brocha: en un SVG que se carga como imagen no entran las letras de la web. */
const CIFRAS =
  `<g transform="translate(410 88)"><path d="M-84 -38 H84 V38 H-84 Z" fill="#d9b27c" ${TRAZO}/>` +
  `<g fill="none" stroke="${TINTA}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="M-46 -22 L-64 6 H-34 M-44 -8 V22"/><ellipse cx="0" cy="0" rx="14" ry="21"/>` +
  `<path d="M52 -22 L34 6 H64 M54 -8 V22"/></g></g>`;

/** Nadie, en la plaza, sin saber por donde se va. */
export const perdidoSvg = (): string =>
  `${lienzo(
    fondo('plaza', 420) +
      `<ellipse cx="410" cy="362" rx="40" ry="8" fill="${TINTA}" opacity="0.22"/>` +
      `<path d="M400 60 H420 V362 H400 Z" fill="#8a5f36" ${TRAZO}/>` +
      tabla(166, -5, false) +
      tabla(222, 4, true) +
      CIFRAS +
      peleon(
        'Nadie',
        { x: 190, y: 362 },
        {
          torso: { rot: 0, x: 0, y: 0, giro: 0.5 },
          head: { rot: -0.12 },
          // Rascandose la cabeza.
          armBack: { rot: -2.35 },
          forearmBack: { rot: -1.75 },
        },
        'socarrona',
      ),
  )}\n`;

/** Uno barre y otro clava: la taberna, cerrada un rato. */
export const mantenimientoSvg = (): string =>
  lienzo(
    fondo('taberna', 420) +
      // Un cajon a medio clavar.
      `<path d="M262 306 H372 V366 H262 Z" fill="#b98a55" ${TRAZO}/>` +
      `<path d="M262 326 H372 M262 346 H372" fill="none" stroke="#8a5f36" stroke-width="4"/>` +
      `<path d="M330 306 V290 M322 290 H338" fill="none" ${TRAZO}/>` +
      peleon(
        'Chirlo de la Cava',
        { x: 190, y: 366 },
        {
          torso: { rot: 0.06, x: 0, y: 0, giro: 0.5 },
          armFront: { rot: -2.1 },
          forearmFront: { rot: -0.6, muneca: 0.6 },
          armBack: { rot: -0.7 },
          forearmBack: { rot: -0.9 },
        },
        'esfuerzo',
        getWeapon('porra'),
      ) +
      peleon(
        'Lolo de Santa Cruz',
        { x: 460, y: 366, espejado: true },
        { armBack: { rot: 0.5 }, forearmBack: { rot: -1.6 } },
        'alegria',
        getWeapon('vara'),
      ),
  );

/**
 * La pagina entera en un archivo: con la app parada no hay a quien pedirle estilos, letras ni
 * dibujos. `letra` es el WOFF2 del titulo en base64. Lo que va entre llaves lo rellena
 * kamal-proxy con `kamal app maintenance --message`. Se recarga sola hasta que vuelve el juego.
 */
export const mantenimientoHtml = (letra: string): string => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="refresh" content="30" />
    <meta name="robots" content="noindex" />
    <meta name="theme-color" content="#241f1c" />
    <title>Volvemos en un rato · Camorra</title>
    <style>
      @font-face { font-family: Alegreya; font-weight: 800; src: url(data:font/woff2;base64,${letra}) format('woff2'); }
      * { box-sizing: border-box; }
      body { margin: 0; background: #ede3d0; color: #241f1c; font: 19px/1.5 'Alegreya Sans', system-ui, sans-serif; }
      header { padding: 6px 16px; background: #4a2f1c; color: #e4c07a; border-bottom: 2px solid #241f1c; font: 800 25px/1.3 Alegreya, Georgia, serif; letter-spacing: 0.04em; }
      main { max-width: 600px; margin: 0 auto; padding: 24px 16px 48px; }
      svg { display: block; width: 100%; height: auto; border: 2px solid #241f1c; border-radius: 3px; }
      h1 { margin: 24px 0 8px; font: 800 clamp(34px, 26px + 2.6vw, 56px)/1.05 Alegreya, Georgia, serif; letter-spacing: -0.015em; text-wrap: balance; }
      p { margin: 0 0 12px; }
      .detalle { color: #4a3b2c; font-size: 17px; }
    </style>
  </head>
  <body>
    <header>Camorra</header>
    <main>
      ${mantenimientoSvg().replace('<svg ', '<svg aria-hidden="true" ')}
      <h1>Estamos de mantenimiento</h1>
      <p>{{ if .Message }}{{ .Message }}{{ else }}El juego vuelve en un rato.{{ end }}</p>
      <p class="detalle">Tus peleones están a salvo. Esta página se recarga sola.</p>
    </main>
  </body>
</html>
`;
