/**
 * Los dibujos de las dos paginas que salen cuando no hay juego que ensenar: `perdido.svg` (el
 * 404, pages/NoEncontrada.tsx; `perdido-quieto.svg`, con menos movimiento) y `config/paginas-error/503.html` (el mantenimiento).
 * Los dos se mueven con CSS. Se escriben en `pnpm art` y se versionan; paginasDeError.test.ts avisa si difieren.
 */
import { createBrute, getWeapon } from '@camorra/engine';
import { ESCENARIOS } from './escenarios.js';
import { lookFrom, type ArmaVista, type Expresion, type PartName } from './parts.js';
import { rutas } from './plaza.js';
import { REST, type Frame } from './poses.js';
import { figuraDe, manoDe, transformDe } from './svg.js';

const ANCHO = 600;
const ALTO = 400;
const TINTA = '#241f1c';
const TRAZO = `stroke="${TINTA}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** Un trozo del escenario: `x` es donde empieza el recorte. */
const fondo = (id: string, x: number): string =>
  `<g transform="translate(${-x} 0)">${rutas(ESCENARIOS.find((e) => e.id === id)?.piezas ?? [])}</g>`;

/** Un transform de atributo como lo pide CSS: con unidades y comas. */
const enCss = (transform: string): string =>
  transform
    .replace(/translate\((\S+) (\S+)\)/g, 'translate($1px,$2px)')
    .replace(/rotate\((\S+)\)/g, 'rotate($1deg)');

/** Los pasos de una vuelta: de 0 a 1, que transform lleva y con que curva sale hacia el siguiente. */
type Paso = { t: number; css: string; curva?: string };

/** Mueve lo que encuentre `selector`, en bucle. */
const mover = (selector: string, nombre: string, segundos: number, pasos: Paso[]): string =>
  `${selector} { animation: ${nombre} ${segundos}s infinite; }\n` +
  `@keyframes ${nombre} {\n` +
  pasos
    .map(
      ({ t, css, curva = 'ease-in-out' }) =>
        `${+(t * 100).toFixed(2)}% { transform: ${css}; animation-timing-function: ${curva}; }\n`,
    )
    .join('') +
  '}\n';

/** Un momento de la vuelta de un peleon: solo lo que cambia respecto a su pose. */
interface Gesto {
  t: number;
  parts: Frame['parts'];
  curva?: string;
}

/**
 * El peleon quieto en `parts` y, si trae `gestos`, los estilos que lo mueven. La pose va en los
 * atributos: es lo que se ve con menos movimiento. El giro del torso no se anima: cambia el dibujo.
 */
function peleon(
  nombre: string,
  sitio: { x: number; y: number; espejado?: boolean },
  parts: Frame['parts'],
  cara: Expresion,
  arma?: ArmaVista,
  vuelta?: { clase: string; segundos: number; gestos: Gesto[] },
): { dibujo: string; estilos: string } {
  const { appearance, slug } = createBrute(nombre);
  const look = lookFrom(appearance, slug);
  const base: Frame['parts'] = { ...REST.parts, ...parts };
  const enPose = (cambios: Frame['parts']): Frame => ({
    t: 0,
    parts: {
      ...base,
      ...Object.fromEntries(
        Object.entries(cambios).map(([p, pose]) => [p, { ...base[p as PartName], ...pose }]),
      ),
    },
  });
  const gestos = vuelta?.gestos ?? [];
  const movidas = new Set<PartName | 'mano'>(
    gestos.flatMap((g) => Object.keys(g.parts) as PartName[]),
  );
  // La mano del arma es un grupo aparte, dentro del antebrazo.
  if (gestos.some((g) => g.parts.forearmFront?.muneca !== undefined)) movidas.add('mano');
  const estilos = [...movidas]
    .map((parte) =>
      mover(
        `.${vuelta?.clase} [data-parte='${parte}']`,
        `${vuelta?.clase}-${parte}`,
        vuelta?.segundos ?? 0,
        gestos.map((g) => ({
          t: g.t,
          css: enCss(
            parte === 'mano' ? manoDe(enPose(g.parts)) : transformDe(look, enPose(g.parts), parte),
          ),
          ...(g.curva === undefined ? {} : { curva: g.curva }),
        })),
      ),
    )
    .join('');
  const dibujo =
    `<ellipse cx="${sitio.x}" cy="${sitio.y + 2}" rx="52" ry="9" fill="${TINTA}" opacity="0.22"/>` +
    `<g${vuelta === undefined ? '' : ` class="${vuelta.clase}"`} transform="translate(${sitio.x} ${sitio.y}) scale(${sitio.espejado === true ? -1.7 : 1.7} 1.7)">` +
    `${figuraDe(look, enPose({}), arma, cara)}</g>`;
  return { dibujo, estilos };
}

/**
 * El movimiento va dentro del SVG: el 404 se carga como imagen y el 503 no puede pedir nada.
 * Dentro de un `<img>` no llega lo de menos movimiento: para eso esta `perdido-quieto.svg`. Tiene
 * que ser otro archivo: con el mismo y un `#quieto`, Chromium a veces ensena el que se mueve.
 */
const lienzo = (cuerpo: string, estilos: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">` +
  `<style>\n@media (prefers-reduced-motion: no-preference) {\n${estilos}}\n</style>${cuerpo}</svg>`;

/** Una tabla con punta: apunta a la derecha, o a la izquierda con `espejada`. */
const tabla = (y: number, giro: number, espejada: boolean, clase?: string): string =>
  `<g${clase === undefined ? '' : ` class="${clase}"`} transform="translate(410 ${y}) rotate(${giro})${espejada ? ' scale(-1 1)' : ''}">` +
  `<path d="M-70 -22 H62 L88 0 L62 22 H-70 Z" fill="#b98a55" ${TRAZO}/>` +
  `<path d="M-56 -8 H20 M-40 10 H52" fill="none" stroke="#8a5f36" stroke-width="3" stroke-linecap="round"/></g>`;

/** El 404 pintado a brocha: en un SVG que se carga como imagen no entran las letras de la web. */
const CIFRAS =
  `<g transform="translate(410 88)"><path d="M-84 -38 H84 V38 H-84 Z" fill="#d9b27c" ${TRAZO}/>` +
  `<g fill="none" stroke="${TINTA}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="M-46 -22 L-64 6 H-34 M-44 -8 V22"/><ellipse cx="0" cy="0" rx="14" ry="21"/>` +
  `<path d="M52 -22 L34 6 H64 M54 -8 V22"/></g></g>`;

/** Lo que tarda cada dibujo en volver a empezar, en segundos. */
const VUELTA_PERDIDO = 7;
const VUELTA_CLAVAR = 4;
const VUELTA_BARRER = 2.4;

/** Rascarse: la mano va y viene `veces`, desde `t`. */
const rascar = (t: number, veces: number): Gesto[] =>
  Array.from({ length: veces * 2 + 1 }, (_, i) => ({
    t: t + i * 0.025,
    parts: { forearmBack: { rot: i % 2 === 0 ? -1.75 : -1.52 }, head: { rot: -0.12 } },
  }));

/** Nadie, en la plaza, sin saber por donde se va. La flecha de abajo tampoco lo tiene claro. */
export const perdidoSvg = (): string => {
  const nadie = peleon(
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
    undefined,
    {
      clase: 'nadie',
      segundos: VUELTA_PERDIDO,
      gestos: [
        ...rascar(0, 4),
        // Se para a mirar la flecha, que acaba de girar.
        { t: 0.42, parts: { forearmBack: { rot: -1.75 }, head: { rot: -0.12 } } },
        { t: 0.47, parts: { forearmBack: { rot: -1.75 }, head: { rot: 0.08 } } },
        { t: 0.58, parts: { forearmBack: { rot: -1.75 }, head: { rot: 0.08 } } },
        ...rascar(0.64, 3),
        { t: 1, parts: { forearmBack: { rot: -1.75 }, head: { rot: -0.12 } } },
      ],
    },
  );
  const flecha = (lado: 1 | -1, giro: number) =>
    `translate(410px,222px) rotate(${giro}deg) scale(${lado},1)`;
  return `${lienzo(
    fondo('plaza', 420) +
      `<ellipse cx="410" cy="362" rx="40" ry="8" fill="${TINTA}" opacity="0.22"/>` +
      `<path d="M400 60 H420 V362 H400 Z" fill="#8a5f36" ${TRAZO}/>` +
      tabla(166, -5, false) +
      tabla(222, 4, true, 'flecha') +
      CIFRAS +
      nadie.dibujo,
    nadie.estilos +
      mover('.flecha', 'flecha', VUELTA_PERDIDO, [
        { t: 0, css: flecha(-1, 4) },
        { t: 0.36, css: flecha(-1, 4) },
        { t: 0.42, css: flecha(1, -7) },
        { t: 0.46, css: flecha(1, 7) },
        { t: 0.5, css: flecha(1, 4) },
        { t: 0.88, css: flecha(1, 4) },
        { t: 0.94, css: flecha(-1, 7) },
        { t: 1, css: flecha(-1, 4) },
      ]),
  )}\n`;
};

/** El mismo, para quien pide menos movimiento. */
export const perdidoQuietoSvg = (): string => perdidoSvg().replace(/<style>[\s\S]*?<\/style>/, '');

/** Uno barre y otro clava un clavo que vuelve a salir: la taberna, cerrada un rato. */
export const mantenimientoSvg = (): string => {
  const alto: Frame['parts'] = {
    torso: { rot: 0.06 },
    armFront: { rot: -2.1 },
    forearmFront: { rot: -0.6, muneca: 0.6 },
  };
  /** El martillazo numero `i`: cada uno baja un poco mas, con el clavo. */
  const golpe = (i: number): Frame['parts'] => ({
    torso: { rot: 0.2 },
    armFront: { rot: -1.15 + i * 0.06 },
    forearmFront: { rot: -0.2, muneca: 1.4 },
  });
  /** Cuando da cada martillazo. */
  const golpes = [0.12, 0.32, 0.52];
  const chirlo = peleon(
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
    {
      clase: 'chirlo',
      segundos: VUELTA_CLAVAR,
      gestos: [
        { t: 0, parts: alto },
        ...golpes.flatMap((t, i) => [
          { t: t - 0.05, parts: alto, curva: 'ease-in' },
          { t, parts: golpe(i) },
          { t: t + 0.1, parts: alto },
        ]),
        { t: 1, parts: alto },
      ],
    },
  );
  const lolo = peleon(
    'Lolo de Santa Cruz',
    { x: 490, y: 366, espejado: true },
    { armBack: { rot: 0.5 }, forearmBack: { rot: -1.6 }, forearmFront: { rot: -0.2, muneca: 1.2 } },
    'alegria',
    getWeapon('vara'),
    {
      clase: 'lolo',
      segundos: VUELTA_BARRER,
      gestos: [
        { t: 0, parts: { armFront: { rot: 0 }, torso: { rot: 0 } } },
        { t: 0.5, parts: { armFront: { rot: 0.45 }, torso: { rot: 0.08 } } },
        { t: 1, parts: { armFront: { rot: 0 }, torso: { rot: 0 } } },
      ],
    },
  );
  /** Crece y se deshace mientras se va hacia la izquierda, pegado al suelo. */
  const polvo = (x: number, tamano: number) =>
    `translate(${x}px,362px) scale(${tamano}) translate(-409px,-362px)`;
  const hundido = (y: number) => `translate(0px,${y}px)`;
  return lienzo(
    fondo('taberna', 420) +
      // Un cajon a medio clavar. El clavo va detras: al hundirse lo tapa la madera.
      `<path class="clavo" d="M330 312 V290 M322 290 H338" fill="none" ${TRAZO}/>` +
      `<path d="M262 306 H372 V366 H262 Z" fill="#b98a55" ${TRAZO}/>` +
      `<path d="M262 326 H372 M262 346 H372" fill="none" stroke="#8a5f36" stroke-width="4"/>` +
      chirlo.dibujo +
      // Lo que levanta al barrer.
      `<path class="polvo" d="M392 362 a7 7 0 0 1 11 -7 a9 9 0 0 1 16 1 a6 6 0 0 1 7 6 Z" fill="#d9b27c" opacity="0.6"/>` +
      lolo.dibujo,
    chirlo.estilos +
      lolo.estilos +
      mover('.polvo', 'polvo', VUELTA_BARRER, [
        { t: 0, css: polvo(430, 0) },
        { t: 0.45, css: polvo(430, 0) },
        { t: 0.8, css: polvo(400, 1) },
        { t: 1, css: polvo(385, 0) },
      ]) +
      mover('.clavo', 'clavo', VUELTA_CLAVAR, [
        { t: 0, css: hundido(0) },
        ...golpes.flatMap((t, i) => [
          { t: t - 0.005, css: hundido(i * 4), curva: 'linear' },
          { t: t + 0.005, css: hundido((i + 1) * 4) },
        ]),
        // Y cuando ya esta, vuelve a salir.
        { t: 0.8, css: hundido(12), curva: 'ease-out' },
        { t: 0.84, css: hundido(-5) },
        { t: 0.88, css: hundido(0) },
        { t: 1, css: hundido(0) },
      ]),
  );
};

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
