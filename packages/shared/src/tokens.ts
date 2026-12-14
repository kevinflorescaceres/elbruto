/**
 * Tokens de interfaz (`apps/web/DESIGN.md`). Un solo sitio para los valores
 * que comparten la interfaz y el arte.
 *
 * «Bar porteno»: pizarra, madera y crema sobre un fondo de noche, y oro para
 * actuar y premiar. `tinta` es el mismo trazo con el que se dibuja un peleon.
 *
 * Los mismos valores estan como variables CSS en `apps/web/src/styles.css`, y
 * hay un test que falla si las dos listas dejan de coincidir.
 */
export const TOKENS = {
  /** Texto sobre crema y oro, y el contorno de los peleones. Es el trazo del arte. */
  tinta: '#241f1c',
  /** Texto secundario sobre crema. */
  tintaSuave: '#55585a',
  /** Tiras, campos y texto principal sobre oscuro. */
  crema: '#ede3cc',
  /** Texto secundario, rotulos y enlaces de la barra sobre oscuro. */
  suave: '#c9d3d2',
  /** Paneles. */
  pizarra: '#33454e',
  /** Paneles con listas y teclas en reposo. */
  pizarraHonda: '#24323a',
  /** Base del fondo de la pagina, debajo de las capas de cada hora. */
  noche: '#232a31',
  /** El aparato del combate (marcador y reproductor). */
  carbon: '#2a2420',
  /** Botones secundarios. */
  carbonClaro: '#3d342c',
  /** El bloque de la izquierda de cada tira y del campo. */
  clave: '#2f4a5e',
  claveHonda: '#1b2c38',
  /** Marcos de la ventana y de los paneles. Nunca superficie. */
  madera: '#6b4a2e',
  maderaHonda: '#3b2519',
  /** La linea fina de los marcos. */
  filete: '#c9a14a',
  /** El boton dorado, los letreros, la experiencia y la marca. */
  oro: '#d8a046',
  oroClaro: '#f0c36a',
  /** Canto del boton dorado. */
  oroHondo: '#8f6627',
  /** Segundo puesto y racha de 5. */
  plata: '#c9c3b6',
  /** Tercer puesto y racha de 3. */
  bronce: '#c08a58',
  /** El relleno de la barra de vida. No es color de texto. */
  oxido: '#b5483a',
  /** Sello «Perdió». */
  pierde: '#9a4a35',
  /** Sello «Ganó». */
  gana: '#2f5f3a',
  /** Eslabones de los letreros colgados. */
  cadena: '#a59a86',
  cadenaHonda: '#5c554a',
} as const;

/** Grosor de borde de tarjetas y controles, en px. */
export const BORDE = 2;
/** Esquinas: casi rectas, a juego con el trazo del arte. */
export const RADIO = 3;

/** Trazo y grosor del arte. Viven aqui porque los comparten interfaz y dibujo. */
export const TRAZO = TOKENS.tinta;
export const GROSOR = 3;

/** Escala tipografica, en px (DESIGN.md, Typography). El espaciado va en multiplos de 4. */
export const ESCALA = [13, 15, 17, 18, 22, 28, 34, 46] as const;

/**
 * Valores propios del lienzo de combate. Pixi quiere enteros, no cadenas.
 * `fondo` es el papel de los carteles pintados en el lienzo y `suelo` el tono
 * hacia el que se apaga un caido: son del arte y cambian con el combate, no con
 * la interfaz. La vida es la misma barra de oxido que el marcador.
 */
export const LIENZO = {
  fondo: '#e2d3b6',
  suelo: '#c9b894',
  vida: '#b5483a',
} as const;

/** De '#rrggbb' al entero que espera Pixi. */
export const aEntero = (color: string): number => Number.parseInt(color.slice(1), 16);
