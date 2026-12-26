/**
 * Fondos de combate. Arte original de este proyecto, en el mismo registro que
 * los peleones: color plano, trazo grueso y poca cosa, para que la pelea siga
 * siendo lo que se mira.
 *
 * Coordenadas del LIENZO (1440 x 420), no del peleon. El lienzo es ancho porque
 * la ventana de combate ocupa todo el eje X de la pagina: en pantalla estrecha
 * se recortan los lados, nunca el alto.
 *
 * La camara esta un poco alzada: el fondo acaba en HORIZONTE, bastante por
 * encima de los pies (357), y el suelo es un plano que se aleja hacia el centro.
 * No es isometrico a proposito: el combate pasa en un solo eje (x) y el rig es
 * de perfil; un suelo en rombo pediria moverse en diagonal, y el recorte del
 * movil se comeria sus esquinas. Las coordenadas del combate no cambian: solo
 * cambia lo que hay detras.
 */

export interface Pieza {
  d: string;
  color: string;
  /** Contorno. La mayoria del decorado no lo lleva: es fondo, no figura. */
  trazo?: { color: string; grosor: number };
  /**
   * Opacidad, para los detalles que no deben pedir la vista: sombras en el
   * suelo, halos de luz, telarañas. Sin ella, opaca.
   */
  alfa?: number;
  /** Que es, para los tests que la buscan (como `Shape.pieza`). No se pinta. */
  nombre?: 'barrica' | 'botella';
}

export interface Escenario {
  id: string;
  /** El nombre del sitio, como se lee en la medalla. */
  nombre: string;
  /** Para decirlo en una frase: «en la Taberna del Tonel». */
  articulo: 'el' | 'la';
  /** El dibujo de la medalla, en una caja de 64 x 64. Tinta sobre papel. */
  emblema: Pieza[];
  piezas: Pieza[];
  /**
   * El suelo que sigue por debajo del lienzo, para la formacion `delante` (escala.ts), que
   * es mas alta. Aparte de `piezas`: en una escena ancha no se veria y agrandaria la cache.
   */
  delante: Pieza[];
}

const ANCHO = 1440;
const ALTO = 420;
const CX = ANCHO / 2;
/** Donde el fondo toca el suelo. Por encima de la coronilla nada tapa a nadie. */
export const HORIZONTE = 262;
/**
 * La altura del punto de fuga del suelo. Muy por encima del lienzo: la camara
 * se inclina poco, y el fondo del suelo mide el 79 % de su borde de delante.
 */
const FUGA = -330;

/** Cuanto encoge el suelo a la altura y (1 en el borde de abajo). */
const encoge = (y: number): number => (y - FUGA) / (ALTO - FUGA);

/** Redondeo a decimas: las rutas se leen mejor y los tests las parsean. */
const r = (n: number): number => Math.round(n * 10) / 10;

/** La x, a la altura y, de la linea del suelo que en el borde de abajo esta en x0. */
const fuga = (x0: number, y: number): number => r(CX + (x0 - CX) * encoge(y));

/** Donde acaban las paredes de los lados en una sala. */
const XL = fuga(0, HORIZONTE);
const XR = fuga(ANCHO, HORIZONTE);

/**
 * Las y de n - 1 lineas que parten el suelo en n franjas iguales de verdad:
 * en pantalla se juntan hacia el fondo.
 */
function hondos(n: number): number[] {
  const zFondo = (ALTO - FUGA) / (HORIZONTE - FUGA);
  const ys: number[] = [];
  for (let i = 1; i < n; i++) {
    const z = 1 + ((zFondo - 1) * i) / n;
    ys.push(r(FUGA + (ALTO - FUGA) / z));
  }
  return ys;
}

/** Gama del decorado, de la misma familia que los tokens. */
const C = {
  tablaClara: '#c9a877',
  tablaMedia: '#b08e5e',
  tablaOscura: '#8a6a44',
  tablaHonda: '#9a7a50',
  sueloTabla: '#6b5236',
  sueloPiedra: '#7f7260',
  sueloPaja: '#a98a45',
  sueloLosa: '#c4b597',
  sueloTierra: '#7a6248',
  sueloBodega: '#8a7556',
  sueloNoche: '#5f5a50',
  vetaClara: '#9c7d52',
  yeso: '#d9c9a6',
  yesoSombra: '#c2ae86',
  yesoLado: '#bba57c',
  ocre: '#d2ac6e',
  almagre: '#b9785a',
  piedra: '#9a8b73',
  piedraLado: '#86785f',
  sillar: '#a3917a',
  sillarLado: '#8c7a63',
  cava: '#6d6253',
  cavaLado: '#5e5447',
  hueco: '#3e3830',
  noche: '#3a3b4a',
  nocheHonda: '#2e2f3c',
  tapia: '#a8a493',
  cipres: '#3c4a3a',
  luna: '#e8dfc4',
  cielo: '#cfd3c4',
  agua: '#6a7f86',
  paja: '#c4a75c',
  pajaHonda: '#a8893f',
  oscuro: '#241f1c',
  brasa: '#c98a3c',
  ascua: '#e0a85a',
  hierro: '#4a4744',
  pajaClara: '#d4bb72',
  nube: '#e3e5d9',
  costa: '#b3b8a6',
  lapida: '#8f8a7a',
  barro: '#b0643c',
  hoja: '#6f7d4f',
  vino: '#6b1f2e',
  cabo: '#c9b48a',
  aguaClara: '#9cc0cc',
  // El agua quieta en el suelo: mas clara y fria que la piedra. Mas oscura
  // que ella, se confundia con una sombra.
  reflejo: '#a3aab0',
  ladrillo: '#b98466',
} as const;

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  trazo?: Pieza['trazo'],
): Pieza => ({
  d: `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`,
  color,
  ...(trazo === undefined ? {} : { trazo }),
});

const poli = (puntos: [number, number][], color: string, trazo?: Pieza['trazo']): Pieza => ({
  d: `M ${puntos.map(([x, y]) => `${r(x)} ${r(y)}`).join(' L ')} Z`,
  color,
  ...(trazo === undefined ? {} : { trazo }),
});

const linea = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  grosor: number,
): Pieza => ({
  d: `M ${r(x1)} ${r(y1)} L ${r(x2)} ${r(y2)}`,
  color: 'none',
  trazo: { color, grosor },
});

/** Un circulo con cuatro curvas, no con arcos: los tests leen las rutas por pares x,y. */
function circulo(
  cx: number,
  cy: number,
  radio: number,
  color: string,
  trazo?: Pieza['trazo'],
): Pieza {
  const k = radio * 0.5523;
  const d =
    `M ${cx} ${cy - radio} ` +
    `C ${r(cx + k)} ${cy - radio} ${cx + radio} ${r(cy - k)} ${cx + radio} ${cy} ` +
    `C ${cx + radio} ${r(cy + k)} ${r(cx + k)} ${cy + radio} ${cx} ${cy + radio} ` +
    `C ${r(cx - k)} ${cy + radio} ${cx - radio} ${r(cy + k)} ${cx - radio} ${cy} ` +
    `C ${cx - radio} ${r(cy - k)} ${r(cx - k)} ${cy - radio} ${cx} ${cy - radio} Z`;
  return { d, color, ...(trazo === undefined ? {} : { trazo }) };
}

const TINTA = { color: C.oscuro, grosor: 4 };

/** Una elipse con cuatro curvas, como `circulo`. */
function elipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  alfa?: number,
  trazo?: Pieza['trazo'],
): Pieza {
  const kx = rx * 0.5523;
  const ky = ry * 0.5523;
  const d =
    `M ${cx} ${r(cy - ry)} ` +
    `C ${r(cx + kx)} ${r(cy - ry)} ${r(cx + rx)} ${r(cy - ky)} ${r(cx + rx)} ${cy} ` +
    `C ${r(cx + rx)} ${r(cy + ky)} ${r(cx + kx)} ${r(cy + ry)} ${cx} ${r(cy + ry)} ` +
    `C ${r(cx - kx)} ${r(cy + ry)} ${r(cx - rx)} ${r(cy + ky)} ${r(cx - rx)} ${cy} ` +
    `C ${r(cx - rx)} ${r(cy - ky)} ${r(cx - kx)} ${r(cy - ry)} ${cx} ${r(cy - ry)} Z`;
  return {
    d,
    color,
    ...(alfa === undefined ? {} : { alfa }),
    ...(trazo === undefined ? {} : { trazo }),
  };
}

/**
 * La sombra de un objeto en el suelo, como la de los peleones: tinta al 22 %.
 * Sin ella, toneles y cajones flotaban junto a gente que si la tiene.
 */
const sombra = (cx: number, y: number, rx: number): Pieza =>
  elipse(cx, y, rx, Math.max(5, rx * 0.16), C.oscuro, 0.22);

/**
 * Un halo de luz alrededor de una lumbre: dos discos muy tenues, uno dentro de
 * otro. Con uno solo el borde se leia como un plato pegado a la pared.
 */
const halo = (cx: number, cy: number, radio: number, color: string, alfa = 0.16): Pieza[] => [
  elipse(cx, cy, radio, radio, color, alfa / 2),
  elipse(cx, cy, radio * 0.62, radio * 0.62, color, alfa / 2),
];

/**
 * Un desconchon: el enlucido caido en un borde irregular, con el ladrillo
 * asomando apenas. Los rectangulos lisos de antes se leian como manchas.
 */
function desconchon(x: number, y: number, w: number, h: number, hondo: string): Pieza[] {
  return [
    poli(
      [
        [x + w * 0.12, y],
        [x + w * 0.55, y + h * 0.08],
        [x + w * 0.8, y - h * 0.04],
        [x + w, y + h * 0.4],
        [x + w * 0.86, y + h * 0.82],
        [x + w * 0.5, y + h],
        [x + w * 0.18, y + h * 0.9],
        [x, y + h * 0.5],
      ],
      hondo,
    ),
    linea(x + w * 0.2, y + h * 0.36, x + w * 0.82, y + h * 0.36, C.ladrillo, 2),
    linea(x + w * 0.14, y + h * 0.68, x + w * 0.78, y + h * 0.68, C.ladrillo, 2),
    linea(x + w * 0.48, y + h * 0.36, x + w * 0.48, y + h * 0.68, C.ladrillo, 2),
  ].map((p) => (p.color === 'none' ? { ...p, alfa: 0.5 } : p));
}

/** Una estrella de cuatro puntas, pequeña: el cielo de noche no esta vacio. */
const estrella = (x: number, y: number, t = 4): Pieza => ({
  d: `M ${x} ${y - t} L ${r(x + t * 0.3)} ${r(y - t * 0.3)} L ${x + t} ${y} L ${r(x + t * 0.3)} ${r(y + t * 0.3)} L ${x} ${y + t} L ${r(x - t * 0.3)} ${r(y + t * 0.3)} L ${x - t} ${y} L ${r(x - t * 0.3)} ${r(y - t * 0.3)} Z`,
  color: C.luna,
  alfa: 0.75,
});

/** Telaraña en la esquina de arriba de una sala; `lado` 1 abre a la derecha. */
function telarana(x: number, lado: 1 | -1, color: string): Pieza {
  const radios = [0, 0.35, 0.75, 1.2, 1.57].map((a) => [Math.cos(a), Math.sin(a)] as const);
  const rayo = radios
    .map(([c, sn]) => `M ${x} 0 L ${r(x + lado * c * 70)} ${r(sn * 70)}`)
    .join(' ');
  const hilo = (k: number) =>
    radios
      .map(
        ([c, sn], i) =>
          `${i === 0 ? 'M' : 'Q'} ${i === 0 ? '' : `${r(x + lado * c * k * 0.8)} ${r(sn * k * 0.8)} `}${r(x + lado * c * k)} ${r(sn * k)}`,
      )
      .join(' ');
  return {
    d: `${rayo} ${hilo(28)} ${hilo(50)}`,
    color: 'none',
    trazo: { color, grosor: 2 },
    alfa: 0.4,
  };
}

/** Una jarra en el estante: cuerpo y asa. */
const jarra = (x: number, y: number, h: number): Pieza[] => [
  {
    d: `M ${x + 24} ${y + 7} Q ${x + 36} ${y + 7} ${x + 36} ${y + h / 2} Q ${x + 36} ${y + h - 7} ${x + 24} ${y + h - 7}`,
    color: 'none',
    trazo: { color: C.oscuro, grosor: 3 },
  },
  rect(x, y, 26, h, C.yeso, { color: C.oscuro, grosor: 3 }),
  linea(x + 4, y + 6, x + 22, y + 6, C.yesoSombra, 3),
];

/**
 * Un charco: borde irregular, el color de lo que refleja y dos brillos de la
 * luz que tiene cerca. Como elipse oscura y lisa se leia como la sombra de un
 * objeto que no estaba.
 */
function charco(
  cx: number,
  cy: number,
  w: number,
  h: number,
  color: string,
  alfa: number,
  brillo: string,
): Pieza[] {
  const p = (dx: number, dy: number): string => `${r(cx + w * dx)} ${r(cy + h * dy)}`;
  return [
    {
      d:
        `M ${p(-1, 0)} Q ${p(-1, -1)} ${p(-0.4, -0.9)} Q ${p(0, -1.2)} ${p(0.5, -0.8)} ` +
        `Q ${p(1, -0.6)} ${p(1, 0.1)} Q ${p(0.9, 1)} ${p(0.2, 0.9)} ` +
        `Q ${p(-0.3, 1.1)} ${p(-0.7, 0.7)} Q ${p(-1.05, 0.4)} ${p(-1, 0)} Z`,
      color,
      alfa,
    },
    { ...linea(cx - w * 0.5, cy - h * 0.25, cx - w * 0.12, cy - h * 0.25, brillo, 2), alfa: 0.75 },
    { ...linea(cx + w * 0.12, cy + h * 0.3, cx + w * 0.38, cy + h * 0.3, brillo, 2), alfa: 0.75 },
  ];
}

/** Pajaro de lejos, dos trazos. */
const pajaro = (x: number, y: number, t = 12): Pieza => ({
  d: `M ${x} ${y} Q ${x + t / 2} ${y - t * 0.45} ${x + t} ${y} Q ${x + t * 1.5} ${y - t * 0.45} ${x + t * 2} ${y}`,
  color: 'none',
  trazo: { color: C.oscuro, grosor: 2.5 },
  alfa: 0.5,
});

/** Las esquinas de una caja apoyada en el suelo, en perspectiva. */
interface Esquinas {
  /** Cara de delante: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda. */
  frente: [number, number][];
  tapa: [number, number][];
  /** La cara de lado que mira al centro (la otra queda oculta). */
  lado: [number, number][];
  /** Lleva un punto de delante a su sitio al fondo de la caja. */
  atras: (px: number, py: number) => [number, number];
}

/**
 * Una caja apoyada en el suelo, vista desde un poco arriba. (x, y) es la
 * esquina de abajo a la izquierda de la cara de delante. Lo de atras encoge
 * hacia el punto de fuga, como el suelo, y por eso se ve la cara del lado que
 * mira al centro. Antes solo habia tapa: se iba al fondo sin lado y parecia una
 * caja con la tapa abierta.
 */
function esquinas(x: number, y: number, w: number, h: number, fondo = 26): Esquinas {
  const arriba = y - h;
  const k = 1 - fondo / (arriba - FUGA);
  const atras = (px: number, py: number): [number, number] => [
    r(CX + (px - CX) * k),
    r(FUGA + (py - FUGA) * k),
  ];
  const izq = x + w / 2 > CX;
  const borde = izq ? x : x + w;
  return {
    frente: [
      [x, arriba],
      [x + w, arriba],
      [x + w, y],
      [x, y],
    ],
    tapa: [[x, arriba], [x + w, arriba], atras(x + w, arriba), atras(x, arriba)],
    lado: [[borde, arriba], atras(borde, arriba), atras(borde, y), [borde, y]],
    atras,
  };
}

/** Una caja de madera: lado mas oscuro, tapa mas clara, todo en tinta. */
function caja(
  x: number,
  y: number,
  w: number,
  h: number,
  frente: string,
  tapa: string,
  lado = C.tablaOscura,
): Pieza[] {
  const e = esquinas(x, y, w, h);
  return [poli(e.lado, lado, TINTA), poli(e.tapa, tapa, TINTA), poli(e.frente, frente, TINTA)];
}

/**
 * Un fardo de paja: la tapa mas clara (le da la luz de arriba), el lado en
 * sombra, briznas en las tres caras, pelos sueltos en las aristas de arriba y
 * dos cuerdas que pasan por encima y bajan por delante.
 */
function fardo(x: number, y: number, w: number, h: number): Pieza[] {
  const e = esquinas(x, y, w, h, 30);
  const arriba = y - h;
  const cuerdas = [x + w * 0.27, x + w * 0.73];
  const brizna = (x1: number, y1: number, x2: number, y2: number): Pieza => ({
    ...linea(x1, y1, x2, y2, C.pajaHonda, 2),
    alfa: 0.7,
  });
  const [ladoX] = e.lado[1] ?? [x, arriba];
  return [
    poli(e.lado, C.pajaHonda, TINTA),
    poli(e.tapa, C.pajaClara, TINTA),
    poli(e.frente, C.paja, TINTA),
    // Briznas: de pie en el frente, tumbadas en la tapa, sueltas en el lado.
    ...[0.1, 0.4, 0.56, 0.88].map((f, i) =>
      brizna(x + w * f, arriba + 10 + (i % 2) * 8, x + w * f + 3, y - 10 - (i % 2) * 6),
    ),
    ...[0.15, 0.45, 0.62].map((f) => {
      const [bx, by] = e.atras(x + w * f, arriba);
      return brizna(x + w * f + 4, arriba - 6, bx + 14, by + 6);
    }),
    brizna(r((x + ladoX) / 2), arriba + 8, r((x + ladoX) / 2), y - 14),
    // Pelos sueltos en la arista de delante de la tapa.
    ...[0.08, 0.34, 0.5, 0.82].map((f) => ({
      d: `M ${r(x + w * f)} ${arriba} L ${r(x + w * f + 4)} ${arriba - 6} L ${r(x + w * f + 8)} ${arriba}`,
      color: 'none',
      trazo: { color: C.pajaHonda, grosor: 2 },
    })),
    // Cuerdas: por encima de la tapa hasta el fondo, y por delante hasta el suelo.
    ...cuerdas.flatMap((cx) => {
      const [bx, by] = e.atras(cx, arriba);
      return [
        linea(cx, arriba, bx, by, C.tablaOscura, 3),
        linea(cx, arriba, cx, y, C.tablaOscura, 3),
      ];
    }),
  ];
}

/**
 * Una sala: pared del fondo, dos paredes de lado que se ven en escorzo y el
 * suelo que se aleja. Las paredes de los lados quedan fuera en el movil.
 */
function sala(pared: string, lado: string, suelo: string): Pieza[] {
  return [
    rect(XL, 0, XR - XL, HORIZONTE, pared),
    poli(
      [
        [0, 0],
        [XL, 0],
        [XL, HORIZONTE],
        [0, ALTO],
      ],
      lado,
    ),
    poli(
      [
        [XR, 0],
        [ANCHO, 0],
        [ANCHO, ALTO],
        [XR, HORIZONTE],
      ],
      lado,
    ),
  ].concat(sueloDeSala(suelo));
}

function sueloDeSala(suelo: string): Pieza[] {
  return [
    poli(
      [
        [XL, HORIZONTE],
        [XR, HORIZONTE],
        [ANCHO, ALTO],
        [0, ALTO],
      ],
      suelo,
    ),
  ];
}

/** Las aristas de la sala, en tinta: van despues de lo que se cuelga de las paredes. */
const aristas = (): Pieza[] => [
  linea(XL, 0, XL, HORIZONTE, C.oscuro, 4),
  linea(XR, 0, XR, HORIZONTE, C.oscuro, 4),
  linea(XL, HORIZONTE, 0, ALTO, C.oscuro, 4),
  linea(XR, HORIZONTE, ANCHO, ALTO, C.oscuro, 4),
  linea(XL, HORIZONTE, XR, HORIZONTE, C.oscuro, 4),
];

/** Un suelo al aire libre: de lado a lado, sin paredes. */
const sueloAbierto = (color: string): Pieza => rect(0, HORIZONTE, ANCHO, ALTO - HORIZONTE, color);

/** Lineas que se alejan hacia el fondo, una cada `paso` en el borde de abajo. */
function hacia(paso: number, color: string, grosor: number, desde = 0, hasta = ANCHO): Pieza[] {
  const piezas: Pieza[] = [];
  for (let x = CX - Math.floor((CX - desde) / paso) * paso; x <= hasta; x += paso) {
    piezas.push(linea(x, ALTO, fuga(x, HORIZONTE), HORIZONTE, color, grosor));
  }
  return piezas;
}

/** Lineas de lado a lado del suelo, mas juntas cuanto mas al fondo. */
function travesanos(n: number, color: string, grosor: number, enSala: boolean): Pieza[] {
  return hondos(n).map((y) =>
    enSala
      ? linea(fuga(0, y), y, fuga(ANCHO, y), y, color, grosor)
      : linea(0, y, ANCHO, y, color, grosor),
  );
}

/** Hasta donde llega el suelo de mas: el alto de la formacion `delante` y el temblor. */
const ALTO_DELANTE = 520;

/**
 * El mismo suelo, seguido hacia quien mira: el color y las mismas lineas, con la misma fuga.
 * `paso`, las que se alejan (`hacia`); `n`, en cuantas franjas lo parten los `travesanos`.
 */
function seguido(
  suelo: string,
  { linea: color, paso, n }: { linea: string; paso?: number; n?: number },
): Pieza[] {
  // Un poco montado sobre el de siempre: a tope se veia una raya entre los dos.
  const piezas: Pieza[] = [rect(0, ALTO - 1, ANCHO, ALTO_DELANTE - ALTO + 1, suelo)];
  if (paso !== undefined) {
    for (let x = CX - Math.floor(CX / paso) * paso; x <= ANCHO; x += paso) {
      piezas.push(linea(x, ALTO, fuga(x, ALTO_DELANTE), ALTO_DELANTE, color, 3));
    }
  }
  if (n !== undefined) {
    const zFondo = (ALTO - FUGA) / (HORIZONTE - FUGA);
    // Las franjas siguen con el mismo paso: la 0 es el borde de abajo del lienzo.
    for (let i = 0; ; i--) {
      const y = r(FUGA + (ALTO - FUGA) / (1 + ((zFondo - 1) * i) / n));
      if (y >= ALTO_DELANTE) break;
      piezas.push(linea(0, y, ANCHO, y, color, 3));
    }
  }
  return piezas;
}

/** Radio de una barrica de la bodega. */
const BARRICA = 40;
/** El centro de la de arriba: sobre el hueco de las de abajo, a r * raiz de 3. */
const Y_BARRICA = HORIZONTE - BARRICA;
const Y_BARRICA_ALTA = r(Y_BARRICA - BARRICA * Math.sqrt(3));
/** Donde acaba por arriba la barrica de arriba: ahi se apoya la vela. */
const ARRIBA_PILA = r(Y_BARRICA_ALTA - BARRICA);

/**
 * Una barrica tumbada, vista por la tapa: aro y canilla. El contorno va por
 * DENTRO de su radio (el trazo se centra en la ruta, asi que la ruta va medio
 * grosor hacia dentro): si no, la tinta se salia del barril, montaba sobre el
 * vecino y bajaba del suelo.
 */
const barrica = (x: number, y: number): Pieza[] => [
  { ...circulo(x, y, BARRICA - TINTA.grosor / 2, C.tablaMedia, TINTA), nombre: 'barrica' },
  circulo(x, y, r(BARRICA * 0.68), 'none', { color: C.tablaOscura, grosor: 3 }),
  circulo(x, y, 6, C.tablaOscura),
];

/** Tres barricas: dos en el suelo, tangentes, y una en el hueco de encima. */
const pila = (cx: number): Pieza[] => [
  ...barrica(cx - BARRICA, Y_BARRICA),
  ...barrica(cx + BARRICA, Y_BARRICA),
  ...barrica(cx, Y_BARRICA_ALTA),
];

/**
 * El botellero: tres filas al tresbolillo, cada botella tangente a sus vecinas
 * (misma fila a 2r; la de encima, en el hueco, a r * raiz de 3).
 */
function botellero(): Pieza[] {
  const radio = 10;
  const piezas: Pieza[] = [];
  for (let fila = 0; fila < 3; fila++) {
    const y = r(189 + fila * radio * Math.sqrt(3));
    const desde = fila % 2 === 0 ? 640 : 640 + radio;
    const cuantas = fila % 2 === 0 ? 9 : 8;
    for (let i = 0; i < cuantas; i++) {
      const x = desde + i * radio * 2;
      // El contorno, por dentro del radio: asi se tocan sin montarse.
      piezas.push(
        {
          ...circulo(x, y, radio - 1, C.cipres, { color: C.oscuro, grosor: 2 }),
          nombre: 'botella',
        },
        { ...circulo(x - 3, y - 3, 2.5, C.yeso), alfa: 0.6 },
      );
    }
  }
  return piezas;
}

// --- Los sitios ---

/** Taberna del Tonel: tablas, toneles, un candil y la pizarra de las cuentas. */
const taberna: Escenario = {
  id: 'taberna',
  nombre: 'Taberna del Tonel',
  articulo: 'la',
  emblema: [
    // Jarra con asa.
    { d: 'M 38 26 C 54 26 54 46 38 46', color: 'none', trazo: { color: C.oscuro, grosor: 6 } },
    { d: 'M 14 18 L 40 18 L 38 54 L 16 54 Z', color: C.oscuro },
    { d: 'M 12 18 C 14 8 24 12 27 10 C 32 6 42 10 42 18 Z', color: C.oscuro },
  ],
  delante: seguido(C.sueloTabla, { linea: C.vetaClara, paso: 96 }),
  piezas: [
    ...sala(C.tablaMedia, C.tablaOscura, C.sueloTabla),
    ...[64, 128, 192].map((y) => linea(XL, y, XR, y, C.tablaOscura, 3)),
    // En las paredes de lado las tablas tambien fugan.
    ...[64, 128, 192].map((y) => linea(0, y * 0.7, XL, y, C.tablaHonda, 3)),
    ...[64, 128, 192].map((y) => linea(ANCHO, y * 0.7, XR, y, C.tablaHonda, 3)),
    // Estante con jarras, entre los dos: ahi no tapa ninguna cabeza.
    rect(612, 150, 216, 12, C.tablaOscura, TINTA),
    ...[634, 682, 730, 778].flatMap((x, i) =>
      jarra(x, i % 2 === 0 ? 116 : 122, i % 2 === 0 ? 34 : 28),
    ),
    // Nudos en las tablas: solo se ven si se buscan.
    ...[
      [250, 96],
      [460, 40],
      [1180, 160],
      [980, 230],
      [300, 222],
    ].map(([x = 0, y = 0]) => elipse(x, y, 8, 3, C.tablaOscura, 0.35)),
    // Telarañas en las dos esquinas de arriba.
    telarana(XL, 1, C.yeso),
    telarana(XR, -1, C.yeso),
    // La ratonera, en el zocalo.
    { d: 'M 1196 262 Q 1196 246 1208 246 Q 1220 246 1220 262 Z', color: C.hueco },
    // Candil colgando sobre el estante, con su poco de luz.
    ...halo(720, 74, 64, C.ascua),
    linea(720, 0, 720, 52, C.oscuro, 4),
    { d: 'M 700 52 L 740 52 L 748 86 L 692 86 Z', color: C.brasa, trazo: TINTA },
    // Pizarra de las cuentas, a la derecha.
    rect(990, 104, 120, 84, C.hierro, { color: C.tablaOscura, grosor: 8 }),
    ...[124, 140, 156].map((y, i) => linea(1006, y, 1060 + i * 12, y, C.yeso, 3)),
    // Puerta de la trastienda, a la izquierda.
    rect(330, 120, 96, HORIZONTE - 120, C.tablaOscura, TINTA),
    linea(378, 120, 378, HORIZONTE, C.oscuro, 3),
    ...aristas(),
    // Tablas del suelo: van hacia el fondo.
    ...hacia(96, C.vetaClara, 3),
    // Toneles en el suelo, a los lados, con la tapa vista desde arriba.
    sombra(254, 388, 56),
    sombra(1206, 378, 50),
    {
      d: 'M 214 298 L 290 298 Q 304 342 290 386 L 214 386 Q 200 342 214 298 Z',
      color: C.tablaClara,
      trazo: TINTA,
    },
    linea(204, 322, 300, 322, C.tablaOscura, 5),
    linea(204, 362, 300, 362, C.tablaOscura, 5),
    elipse(252, 298, 38, 8, C.tablaMedia, undefined, TINTA),
    {
      d: 'M 1170 300 L 1238 300 Q 1250 338 1238 376 L 1170 376 Q 1158 338 1170 300 Z',
      color: C.tablaClara,
      trazo: TINTA,
    },
    linea(1162, 320, 1246, 320, C.tablaOscura, 5),
    linea(1162, 356, 1246, 356, C.tablaOscura, 5),
    elipse(1204, 300, 34, 7, C.tablaMedia, undefined, TINTA),
  ],
};

/** Callejon del Candil: tapias de yeso, cielo de noche y adoquines. */
const callejon: Escenario = {
  id: 'callejon',
  nombre: 'Callejón del Candil',
  articulo: 'el',
  emblema: [
    // Farol: sombrerete, cuerpo con cristal y argolla.
    circulo(32, 9, 5, 'none', { color: C.oscuro, grosor: 4 }),
    { d: 'M 18 22 L 32 13 L 46 22 Z', color: C.oscuro },
    { d: 'M 20 22 L 44 22 L 41 50 L 23 50 Z', color: C.oscuro },
    { d: 'M 26 28 L 38 28 L 36 44 L 28 44 Z', color: C.ascua },
    rect(18, 50, 28, 6, C.oscuro),
  ],
  delante: seguido(C.sueloPiedra, { linea: C.piedra, paso: 80, n: 5 }),
  piezas: [
    ...sala(C.yeso, C.yesoLado, C.sueloPiedra),
    // El cielo asoma por encima de la tapia del fondo.
    rect(XL, 0, XR - XL, 84, C.noche),
    linea(XL, 84, XR, 84, C.oscuro, 5),
    // Tres estrellas y un gato sentado en la tapia, contra el cielo.
    estrella(260, 34),
    estrella(1010, 24, 3),
    estrella(1200, 52),
    {
      d: 'M 1110 84 Q 1104 68 1114 60 L 1112 49 L 1119 55 L 1125 49 L 1125 60 Q 1136 68 1130 84 Z M 1128 82 Q 1146 82 1142 66',
      color: C.nocheHonda,
      trazo: { color: C.nocheHonda, grosor: 3 },
    },
    // Desconchones.
    ...desconchon(214, 150, 80, 54, C.yesoSombra),
    ...desconchon(1040, 206, 110, 44, C.yesoSombra),
    ...desconchon(1236, 128, 70, 56, C.yesoSombra),
    // Ventana con reja, en el hueco del centro.
    rect(668, 118, 104, 86, C.noche, { color: C.oscuro, grosor: 5 }),
    ...[694, 720, 746].map((x) => linea(x, 118, x, 204, C.oscuro, 4)),
    // Portal a la izquierda.
    { d: 'M 340 262 L 340 160 Q 384 120 428 160 L 428 262 Z', color: C.hueco, trazo: TINTA },
    // El candil, colgado de la pared de la derecha, con su poco de luz.
    ...halo(1036, 128, 48, C.ascua, 0.2),
    linea(1000, 96, 1040, 96, C.oscuro, 4),
    linea(1036, 96, 1036, 112, C.oscuro, 3),
    { d: 'M 1022 112 L 1050 112 L 1046 142 L 1026 142 Z', color: C.ascua, trazo: TINTA },
    ...aristas(),
    // Adoquines: hacia el fondo y de lado a lado.
    ...hacia(80, C.piedra, 3),
    ...travesanos(5, C.piedra, 3, true),
    // Charcos que guardan el cielo; el de la derecha, la luz del candil.
    ...charco(1110, 318, 64, 9, C.reflejo, 0.8, C.ascua),
    ...charco(290, 392, 80, 11, C.reflejo, 0.8, C.luna),
  ],
};

/** Corral de la Herradura: cielo abierto, valla de estacas, paja y una paca. */
const corral: Escenario = {
  id: 'corral',
  nombre: 'Corral de la Herradura',
  articulo: 'el',
  emblema: [
    {
      d: 'M 18 12 L 18 32 C 18 58 46 58 46 32 L 46 12',
      color: 'none',
      trazo: { color: C.oscuro, grosor: 10 },
    },
    ...[
      [18, 22],
      [46, 22],
      [21, 40],
      [43, 40],
    ].map(([x, y]) => circulo(x ?? 0, y ?? 0, 2, C.paja)),
  ],
  delante: seguido(C.sueloPaja, { linea: C.pajaHonda, paso: 180, n: 4 }),
  piezas: [
    rect(0, 0, ANCHO, HORIZONTE, C.cielo),
    // Dos nubes planas y un pajaro lejos.
    {
      d: 'M 230 74 Q 236 52 262 56 Q 276 36 304 46 Q 330 40 336 62 Q 358 64 352 74 Z',
      color: C.nube,
    },
    {
      d: 'M 1020 52 Q 1028 34 1050 38 Q 1066 22 1090 32 Q 1112 28 1116 46 Q 1134 48 1130 58 L 1020 58 Z',
      color: C.nube,
    },
    pajaro(1230, 96),
    // Lomas al fondo, por encima de la valla.
    {
      d: 'M 0 190 Q 260 130 520 176 Q 820 120 1100 170 Q 1300 140 1440 170 L 1440 262 L 0 262 Z',
      color: '#b9bea6',
    },
    // Valla: travesanos y estacas.
    rect(0, 196, ANCHO, 12, C.tablaOscura),
    rect(0, 232, ANCHO, 12, C.tablaOscura),
    ...[40, 250, 410, 712, 1010, 1180, 1390].map((x) =>
      rect(x, 170, 16, HORIZONTE - 170, C.tablaClara, { color: C.oscuro, grosor: 3 }),
    ),
    // La herradura que da nombre al corral, clavada en la estaca del centro.
    {
      d: 'M 714 178 L 714 186 Q 714 196 720 196 Q 726 196 726 186 L 726 178',
      color: 'none',
      trazo: { color: C.hierro, grosor: 3 },
    },
    sueloAbierto(C.sueloPaja),
    linea(0, HORIZONTE, ANCHO, HORIZONTE, C.oscuro, 4),
    // Surcos de la paja pisada, hacia el fondo.
    ...hacia(180, C.pajaHonda, 3),
    ...travesanos(4, C.pajaHonda, 3, false),
    // Briznas sueltas.
    ...[
      [150, 300],
      [380, 392],
      [640, 288],
      [800, 404],
      [1300, 302],
      [1320, 380],
      [260, 352],
      [980, 350],
    ].map(([x = 0, y = 0]) => linea(x, y, x + 36, y - 7, C.tablaOscura, 3)),
    // Un fardo de paja a la derecha.
    sombra(1186, 374, 80),
    ...fardo(1130, 372, 120, 54),
  ],
};

/** Muelle Viejo: agua, un velero, noray y cajones sobre el tablado. */
const puerto: Escenario = {
  id: 'puerto',
  nombre: 'Muelle Viejo',
  articulo: 'el',
  emblema: [
    circulo(32, 11, 5, 'none', { color: C.oscuro, grosor: 4 }),
    linea(32, 16, 32, 54, C.oscuro, 6),
    linea(20, 24, 44, 24, C.oscuro, 5),
    { d: 'M 12 38 C 14 54 50 54 52 38', color: 'none', trazo: { color: C.oscuro, grosor: 6 } },
    { d: 'M 6 40 L 14 32 L 18 42 Z', color: C.oscuro },
    { d: 'M 58 40 L 50 32 L 46 42 Z', color: C.oscuro },
  ],
  delante: seguido(C.tablaMedia, { linea: C.tablaOscura, paso: 240, n: 6 }),
  piezas: [
    rect(0, 0, ANCHO, 150, C.cielo),
    // La costa de enfrente, con su faro, apenas mas oscura que el cielo.
    { d: 'M 0 150 L 0 130 Q 110 116 240 126 Q 350 132 430 150 Z', color: C.costa },
    rect(176, 104, 10, 22, C.yeso),
    rect(174, 100, 14, 5, C.yesoSombra),
    pajaro(300, 58),
    pajaro(340, 78, 9),
    pajaro(1180, 40, 10),
    rect(0, 150, ANCHO, HORIZONTE - 150, C.agua),
    linea(0, 150, ANCHO, 150, C.oscuro, 4),
    ...[176, 204, 232].map((y, i) => linea(i * 60, y, ANCHO - i * 40, y, C.piedra, 3)),
    // Un velero fondeado, en el hueco del centro.
    // Jarcia: del tope del palo a proa y a popa, fina y apagada.
    linea(720, 26, 636, 128, C.oscuro, 2),
    linea(720, 26, 812, 128, C.oscuro, 2),
    rect(716, 24, 8, 108, C.tablaOscura, { color: C.oscuro, grosor: 3 }),
    // Gallardete en el tope.
    { d: 'M 724 24 L 752 30 L 724 36 Z', color: C.almagre, trazo: { color: C.oscuro, grosor: 2 } },
    // Vela mayor, con su barriga, y foque a proa.
    {
      d: 'M 726 38 Q 772 66 802 118 L 726 122 Z',
      color: C.yeso,
      trazo: TINTA,
    },
    linea(736, 84, 780, 92, C.yesoSombra, 2),
    { d: 'M 712 44 L 650 118 L 712 120 Z', color: C.yesoSombra, trazo: TINTA },
    // Camareta a popa.
    rect(744, 116, 40, 18, C.tablaMedia, { color: C.oscuro, grosor: 3 }),
    rect(752, 121, 10, 8, C.noche),
    rect(768, 121, 10, 8, C.noche),
    // Casco: obra muerta, cinta clara y ojos de buey.
    { d: 'M 626 130 L 822 130 L 800 158 L 652 158 Z', color: C.tablaOscura, trazo: TINTA },
    linea(634, 140, 814, 140, C.tablaClara, 3),
    ...[676, 708, 740, 772].map((x) => circulo(x, 149, 3.5, C.hueco)),
    // Su reflejo en el agua.
    { d: 'M 652 162 L 800 162 L 782 178 L 670 178 Z', color: C.oscuro, alfa: 0.15 },
    // Tablado: las tablas van de lado a lado.
    sueloAbierto(C.tablaMedia),
    linea(0, HORIZONTE, ANCHO, HORIZONTE, C.oscuro, 5),
    ...travesanos(6, C.tablaOscura, 3, false),
    ...hacia(240, C.tablaOscura, 2),
    // Noray a la izquierda, con su cabo hacia el agua.
    sombra(380, 318, 30),
    {
      d: 'M 366 318 L 366 292 Q 366 282 374 282 L 386 282 Q 394 282 394 292 L 394 318 Z',
      color: C.hierro,
      trazo: TINTA,
    },
    elipse(380, 282, 20, 6, C.hierro, undefined, TINTA),
    {
      d: 'M 394 300 Q 420 306 436 290 Q 448 276 452 262',
      color: 'none',
      trazo: { color: C.cabo, grosor: 4 },
    },
    // Un rollo de cabo junto a los cajones.
    elipse(1250, 398, 30, 9, 'none', undefined, { color: C.cabo, grosor: 4 }),
    elipse(1250, 398, 16, 5, 'none', undefined, { color: C.cabo, grosor: 4 }),
    // Cajones apilados a la derecha.
    sombra(1112, 386, 66),
    ...caja(1060, 384, 100, 70, C.tablaClara, C.tablaMedia),
    ...caja(1076, 314, 70, 48, C.tablaMedia, C.tablaClara),
  ],
};

/** Fragua del Mudo: piedra, la campana de la forja con su brasa y el yunque. */
const fragua: Escenario = {
  id: 'fragua',
  nombre: 'Fragua del Mudo',
  articulo: 'la',
  emblema: [
    // Yunque.
    {
      d: 'M 6 18 L 48 18 Q 58 18 58 26 L 44 30 L 40 38 L 46 50 L 18 50 L 24 38 L 20 30 Q 8 28 6 18 Z',
      color: C.oscuro,
    },
    rect(12, 50, 40, 6, C.oscuro),
  ],
  delante: seguido(C.sueloTierra, { linea: C.tablaOscura, n: 4 }),
  piezas: [
    ...sala(C.sillar, C.sillarLado, C.sueloTierra),
    // Hiladas de sillares.
    ...[52, 104, 156, 208].map((y) => linea(XL, y, XR, y, C.piedraLado, 3)),
    ...[52, 104, 156, 208].flatMap((y, i) =>
      [240, 440, 640, 840, 1040, 1240]
        .map((x) => x + (i % 2) * 100)
        // Ni junta detras de un peleon (540 y 900): le partia la silueta.
        .filter((x) => x > XL && x < XR && Math.abs(x - 540) > 60 && Math.abs(x - 900) > 60)
        .map((x) => linea(x, y, x, y + 52, C.piedraLado, 3)),
    ),
    // La forja, en el hueco del centro: campana, hogar y brasa, que alumbra.
    ...halo(720, 168, 118, C.brasa, 0.16),
    { d: 'M 640 0 L 800 0 L 836 128 L 604 128 Z', color: C.piedraLado, trazo: TINTA },
    rect(612, 168, 216, HORIZONTE - 168, C.piedra, TINTA),
    { d: 'M 650 168 Q 720 112 790 168 Z', color: C.hueco, trazo: TINTA },
    { d: 'M 666 168 Q 690 140 704 160 Q 720 128 738 160 Q 752 140 774 168 Z', color: C.brasa },
    // Chispas sueltas sobre la brasa.
    ...[
      [694, 138],
      [742, 132],
      [718, 116],
      [760, 148],
    ].map(([x = 0, y = 0]) => circulo(x, y, 2.5, C.ascua)),
    // Herramientas colgadas a la izquierda.
    linea(320, 100, 460, 100, C.oscuro, 4),
    ...[344, 392, 440].map((x) => linea(x, 100, x, 190, C.hierro, 6)),
    rect(332, 186, 24, 12, C.hierro, TINTA),
    {
      d: 'M 392 190 L 384 206 M 392 190 L 400 206',
      color: 'none',
      trazo: { color: C.hierro, grosor: 5 },
    },
    // Ventanuco a la derecha, con algo de luz.
    rect(1010, 70, 70, 60, C.ascua, { color: C.oscuro, grosor: 5 }),
    linea(1045, 70, 1045, 130, C.oscuro, 4),
    // Herraduras colgadas de un clavo, a la derecha del ventanuco.
    ...[1130, 1160, 1190].map((x, i) => ({
      d: `M ${x - 7} ${92 + i * 4} L ${x - 7} ${102 + i * 4} Q ${x - 7} ${112 + i * 4} ${x} ${112 + i * 4} Q ${x + 7} ${112 + i * 4} ${x + 7} ${102 + i * 4} L ${x + 7} ${92 + i * 4}`,
      color: 'none',
      trazo: { color: C.hierro, grosor: 3 },
    })),
    ...aristas(),
    ...travesanos(4, C.tablaOscura, 3, true),
    // La luz del ventanuco, caida en el suelo.
    {
      ...poli(
        [
          [990, 282],
          [1070, 282],
          [1050, 312],
          [960, 312],
        ],
        C.ascua,
      ),
      alfa: 0.16,
    },
    // Yunque sobre su tajo, a la derecha.
    sombra(1132, 382, 60),
    rect(1100, 330, 60, 52, C.tablaOscura, TINTA),
    {
      d: 'M 1068 304 L 1180 304 Q 1204 304 1204 318 L 1168 322 L 1160 330 L 1100 330 L 1092 322 Q 1070 318 1068 304 Z',
      color: C.hierro,
      trazo: TINTA,
    },
    // Cubo de agua a la izquierda.
    sombra(256, 377, 40),
    { d: 'M 222 316 L 290 316 L 282 376 L 230 376 Z', color: C.tablaClara, trazo: TINTA },
    linea(226, 336, 286, 336, C.tablaOscura, 4),
  ],
};

/** Plaza de la Fuente: fachadas encaladas, la fuente al fondo y losas. */
const plaza: Escenario = {
  id: 'plaza',
  nombre: 'Plaza de la Fuente',
  articulo: 'la',
  emblema: [
    // Pila con su caño.
    { d: 'M 32 10 Q 46 10 46 24', color: 'none', trazo: { color: C.oscuro, grosor: 4 } },
    { d: 'M 26 8 Q 32 2 38 8 L 36 34 L 28 34 Z', color: C.oscuro },
    { d: 'M 6 34 L 58 34 L 52 50 L 12 50 Z', color: C.oscuro },
    rect(24, 50, 16, 8, C.oscuro),
  ],
  delante: seguido(C.sueloLosa, { linea: C.piedra, paso: 120, n: 5 }),
  piezas: [
    rect(0, 0, ANCHO, HORIZONTE, C.cielo),
    // Fachadas de alturas distintas, cada una de su color.
    rect(0, 96, 300, HORIZONTE - 96, C.yeso, TINTA),
    rect(300, 128, 280, HORIZONTE - 128, C.ocre, TINTA),
    rect(580, 80, 280, HORIZONTE - 80, C.yeso, TINTA),
    rect(860, 120, 300, HORIZONTE - 120, C.almagre, TINTA),
    rect(1160, 100, 280, HORIZONTE - 100, C.yeso, TINTA),
    // Tejados.
    ...[
      [0, 96, 300],
      [300, 128, 280],
      [580, 80, 280],
      [860, 120, 300],
      [1160, 100, 280],
    ].flatMap(([x = 0, y = 0, w = 0]) => [
      // La sombra del alero sobre la fachada.
      { ...rect(x, y, w, 10, C.oscuro), alfa: 0.1 },
      rect(x - 6, y - 12, w + 12, 12, C.almagre, TINTA),
      // Tejas, una cada 20 px.
      ...Array.from({ length: Math.floor(w / 20) }, (_, i) =>
        linea(x + 10 + i * 20, y - 10, x + 10 + i * 20, y - 2, C.oscuro, 2),
      ).map((p) => ({ ...p, alfa: 0.3 })),
    ]),
    // Chimeneas.
    rect(220, 64, 18, 20, C.yeso, { color: C.oscuro, grosor: 3 }),
    rect(810, 46, 18, 22, C.yeso, { color: C.oscuro, grosor: 3 }),
    rect(1370, 66, 18, 22, C.yeso, { color: C.oscuro, grosor: 3 }),
    pajaro(410, 60, 10),
    // Ventanas y balcones, por encima de las cabezas.
    ...[60, 190, 340, 450, 1000, 1220, 1340].map((x) => rect(x, 142, 40, 48, C.noche, TINTA)),
    ...[630, 770].map((x) => rect(x, 100, 40, 44, C.noche, TINTA)),
    rect(1200, 190, 80, 8, C.hierro, TINTA),
    // Macetas en el balcon.
    ...[1212, 1240, 1262].flatMap((x) => [
      circulo(x + 7, 174, 8, C.hoja),
      rect(x, 176, 14, 14, C.barro, { color: C.oscuro, grosor: 2 }),
    ]),
    // Un portal en cada lado.
    { d: 'M 120 262 L 120 210 Q 150 186 180 210 L 180 262 Z', color: C.hueco, trazo: TINTA },
    { d: 'M 1250 262 L 1250 214 Q 1280 190 1310 214 L 1310 262 Z', color: C.hueco, trazo: TINTA },
    // Losas de la plaza.
    sueloAbierto(C.sueloLosa),
    linea(0, HORIZONTE, ANCHO, HORIZONTE, C.oscuro, 4),
    ...hacia(120, C.piedra, 3),
    ...travesanos(5, C.piedra, 3, false),
    // La fuente, al fondo de la plaza y en el hueco del centro.
    sombra(720, 272, 86),
    // Pila, fuste que sale de ella y taza arriba: una pieza de piedra. El agua
    // rebosa de la taza en dos cortinas y cae a la lamina de la pila.
    { d: 'M 640 220 L 800 220 L 790 270 L 650 270 Z', color: C.piedra, trazo: TINTA },
    rect(711, 156, 18, 56, C.sillar, TINTA),
    rect(704, 200, 32, 12, C.sillar, TINTA),
    {
      d: 'M 680 148 L 760 148 Q 756 166 720 168 Q 684 166 680 148 Z',
      color: C.sillar,
      trazo: TINTA,
    },
    // Cortinas de agua: con grosor, mas anchas abajo.
    {
      d: 'M 682 150 Q 664 160 660 212 L 672 212 Q 672 168 688 156 Z',
      color: C.aguaClara,
      alfa: 0.85,
    },
    {
      d: 'M 758 150 Q 776 160 780 212 L 768 212 Q 768 168 752 156 Z',
      color: C.aguaClara,
      alfa: 0.85,
    },
    // El caño de arriba, que sube y se abre.
    { d: 'M 716 148 Q 714 132 720 124 Q 726 132 724 148 Z', color: C.aguaClara },
    // Lamina de agua en la pila, con un par de ondas donde cae.
    rect(648, 210, 144, 12, C.sillar, TINTA),
    rect(652, 212, 136, 6, C.aguaClara),
    elipse(666, 216, 12, 2.5, C.yeso, 0.7),
    elipse(774, 216, 12, 2.5, C.yeso, 0.7),
  ],
};

/** Bodega de las Cubas: bovedas de piedra, cubas tumbadas y suelo de tierra. */
const bodega: Escenario = {
  id: 'bodega',
  nombre: 'Bodega de las Cubas',
  articulo: 'la',
  emblema: [
    // Racimo.
    linea(32, 4, 34, 14, C.oscuro, 4),
    { d: 'M 34 12 Q 48 4 54 14 Q 44 20 34 12 Z', color: C.oscuro },
    ...[
      [22, 22],
      [34, 22],
      [46, 22],
      [28, 33],
      [40, 33],
      [22, 44],
      [34, 44],
      [46, 44],
      [34, 55],
    ]
      .filter(([x], i) => i < 8 || x === 34)
      .map(([x = 0, y = 0]) => circulo(x, y < 44 ? y : y - 1, 6, C.oscuro)),
  ],
  delante: seguido(C.sueloBodega, { linea: C.cavaLado, paso: 160, n: 3 }),
  piezas: [
    ...sala(C.cava, C.cavaLado, C.sueloBodega),
    ...halo(720, 90, 70, C.ascua),
    telarana(XL, 1, C.yesoSombra),
    telarana(XR, -1, C.yesoSombra),
    // Dos bovedas, a los lados de las cabezas.
    { d: 'M 260 262 L 260 150 Q 360 60 460 150 L 460 262 Z', color: C.hueco, trazo: TINTA },
    { d: 'M 980 262 L 980 150 Q 1080 60 1180 150 L 1180 262 Z', color: C.hueco, trazo: TINTA },
    // Barricas tumbadas dentro, la tapa mirando hacia aca: dos en el suelo que
    // se tocan y una encima, en el hueco, tocando a las dos.
    ...[360, 1080].flatMap((cx) => pila(cx)),
    // Una vela sobre la barrica de arriba.
    ...halo(360, ARRIBA_PILA - 10, 26, C.ascua, 0.22),
    rect(356, ARRIBA_PILA - 14, 8, 14, C.yeso, { color: C.oscuro, grosor: 2 }),
    {
      d: `M 360 ${ARRIBA_PILA - 26} Q 366 ${ARRIBA_PILA - 18} 360 ${ARRIBA_PILA - 14} Q 354 ${ARRIBA_PILA - 18} 360 ${ARRIBA_PILA - 26} Z`,
      color: C.ascua,
    },
    // Lampara colgando en el centro.
    linea(720, 0, 720, 70, C.oscuro, 4),
    { d: 'M 704 70 L 736 70 L 744 100 L 696 100 Z', color: C.ascua, trazo: TINTA },
    // Una hilera de botellas tumbadas en el centro, bajo la lampara.
    rect(620, 178, 200, 60, C.hueco, TINTA),
    // Los culos de las botellas, al tresbolillo: cada una toca a sus vecinas.
    ...botellero(),
    ...aristas(),
    ...hacia(160, C.cavaLado, 3),
    ...travesanos(3, C.cavaLado, 3, true),
    // La barrica de abajo a la derecha gotea por la canilla: dos gotas y el
    // charco de vino en el suelo, delante de la pila.
    elipse(1120, 236, 2.5, 3.5, C.vino),
    elipse(1121, 250, 2, 3, C.vino, 0.8),
    ...charco(1122, 272, 46, 7, C.vino, 0.85, C.ascua),
  ],
};

/** Verja del Camposanto: noche, luna, cipreses asomando y la verja. */
const camposanto: Escenario = {
  id: 'camposanto',
  nombre: 'Verja del Camposanto',
  articulo: 'la',
  emblema: [
    // Luna en creciente.
    {
      d: 'M 40 6 C 18 8 10 36 22 50 C 32 60 50 58 58 46 C 40 50 26 36 30 20 C 32 12 36 8 40 6 Z',
      color: C.oscuro,
    },
  ],
  delante: seguido(C.sueloNoche, { linea: C.nocheHonda, n: 4 }),
  piezas: [
    rect(0, 0, ANCHO, HORIZONTE, C.noche),
    rect(0, 0, ANCHO, 60, C.nocheHonda),
    ...[
      [120, 36],
      [560, 22],
      [890, 44],
      [1340, 28],
      [470, 120],
      [1300, 140],
    ].map(([x = 0, y = 0], i) => estrella(x, y, i % 2 === 0 ? 4 : 3)),
    // Luna, con su poco de claridad alrededor.
    ...halo(1210, 112, 52, C.luna, 0.1),
    // El creciente de una sola ruta: con un disco del color del cielo encima,
    // el disco se veia contra el halo.
    {
      d: 'M 1222 84 C 1188 80 1172 116 1190 136 C 1204 150 1230 146 1240 128 C 1214 134 1200 112 1208 96 C 1211 90 1216 86 1222 84 Z',
      color: C.luna,
    },
    // Cipreses detras de la tapia.
    ...[
      [240, 60],
      [380, 90],
      [1040, 80],
      [1150, 110],
    ].map(([x = 0, y = 0]) => ({
      d: `M ${x} ${y} Q ${x + 30} ${y + 60} ${x + 26} 190 L ${x - 26} 190 Q ${x - 30} ${y + 60} ${x} ${y} Z`,
      color: C.cipres,
      trazo: TINTA,
    })),
    // Lapidas que asoman por encima de la tapia.
    ...[
      [150, 146],
      [300, 152],
      [470, 148],
      [990, 150],
      [1290, 144],
    ].map(([x = 0, y = 0]) => ({
      d: `M ${x - 14} 176 L ${x - 14} ${y + 10} Q ${x - 14} ${y} ${x} ${y} Q ${x + 14} ${y} ${x + 14} ${y + 10} L ${x + 14} 176 Z`,
      color: C.lapida,
      trazo: { color: C.nocheHonda, grosor: 3 },
    })),
    // La tapia, con su albardilla.
    rect(0, 176, ANCHO, HORIZONTE - 176, C.tapia),
    rect(0, 166, ANCHO, 14, C.piedra, TINTA),
    ...desconchon(80, 198, 90, 42, C.piedra),
    ...desconchon(1260, 212, 110, 36, C.piedra),
    // La verja, en el hueco del centro.
    rect(630, 130, 180, HORIZONTE - 130, C.nocheHonda, TINTA),
    ...[654, 678, 702, 726, 750, 774].map((x) => linea(x, 140, x, HORIZONTE, C.hierro, 5)),
    linea(630, 172, 810, 172, C.hierro, 5),
    { d: 'M 630 130 Q 720 92 810 130 Z', color: C.nocheHonda, trazo: TINTA },
    rect(616, 120, 16, HORIZONTE - 120, C.piedra, TINTA),
    rect(808, 120, 16, HORIZONTE - 120, C.piedra, TINTA),
    // Una lechuza en el pilar de la izquierda; solo se le ven los ojos.
    {
      d: 'M 614 120 Q 612 100 618 96 L 616 88 L 622 93 L 626 93 L 632 88 L 630 96 Q 636 100 634 120 Z',
      color: C.nocheHonda,
    },
    circulo(620, 101, 2.5, C.ascua),
    circulo(628, 101, 2.5, C.ascua),
    // Camino de tierra.
    sueloAbierto(C.sueloNoche),
    linea(0, HORIZONTE, ANCHO, HORIZONTE, C.oscuro, 4),
    ...travesanos(4, C.nocheHonda, 3, false),
    ...[
      [200, 330],
      [470, 396],
      [980, 300],
      [1240, 372],
    ].map(([x = 0, y = 0]) => circulo(x, y, 7, C.piedra, { color: C.oscuro, grosor: 3 })),
  ],
};

/**
 * El orden importa: el combate guarda la semilla, no el sitio. Los cuatro
 * primeros son los de antes, en su sitio: de los combates viejos, la mitad
 * sigue en el mismo y la otra mitad cae en uno de los nuevos.
 */
export const ESCENARIOS: readonly Escenario[] = [
  taberna,
  callejon,
  corral,
  puerto,
  fragua,
  plaza,
  bodega,
  camposanto,
];

/**
 * Cual toca. Sale de la semilla del combate, que ya esta guardada, asi que una
 * repeticion siempre enseña el mismo sitio y no hace falta migrar nada.
 */
export const escenarioDe = (seed: number): number => Math.abs(Math.trunc(seed)) % ESCENARIOS.length;

/** «en la Taberna del Tonel», «en el Muelle Viejo». */
export const enElSitio = (esc: Escenario): string => `en ${esc.articulo} ${esc.nombre}`;
