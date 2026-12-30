/**
 * El arte, como datos. Rutas SVG y paletas, sin saber nada de Pixi ni del DOM.
 *
 * Lo consumen dos renderers: el rig de Pixi en el combate y un <svg> normal de
 * React en la ficha. Un solo origen para que el peleon sea el mismo en los dos
 * sitios (PLAN.md fase 5) sin arrastrar Pixi a la pantalla de perfil.
 *
 * Arte original de este proyecto (PLAN.md §11): trazo grueso, color plano y
 * cabeza grande. Dibujado desde cero, sin parecido con ningun otro juego.
 *
 * Sistema de coordenadas del personaje: origen entre los pies, la altura crece
 * hacia -y. Un peleon mide unas 96 unidades.
 */
import {
  campoDeApariencia,
  clothColor2For,
  FISTS,
  getWeapon,
  type Appearance,
  type Gender,
  type WeaponCategory,
} from '@camorra/engine';
import { GROSOR as GROSOR_LINEA } from '@camorra/shared';

export type PartName =
  | 'hips'
  | 'torso'
  | 'head'
  | 'armBack'
  | 'forearmBack'
  | 'armFront'
  | 'forearmFront'
  | 'legBack'
  | 'legFront'
  | 'shinBack'
  | 'shinFront';

export type Tinte =
  | 'piel'
  | 'pelo'
  | 'ropa'
  | 'ropa2'
  | 'metal'
  | 'dorado'
  | 'madera'
  | 'oscuro'
  | 'pantalon'
  | 'cuero'
  | 'trapo'
  | 'lengua'
  | 'barro'
  | 'cemento'
  | 'cementoHondo'
  | 'vino'
  | 'agua'
  | 'pelajeClaro'
  | 'pelajeClaroHondo'
  | 'pelajeGris'
  | 'pelajeGrisHondo'
  | 'pelajeHosco'
  | 'pelajeHoscoHondo'
  | 'jeta';

export interface Shape {
  d: string;
  fill: Tinte;
  /** Sin trazo para los detalles finos, que si no se emborronan. */
  stroke?: false;
  /** Solo linea, de este grosor y sin relleno: cejas, bocas y cicatrices. */
  trazo?: number;
  /**
   * Solo en el torso: cuanto gira, como minimo, una pieza que cuelga de la
   * cintura (0-1). El giro del torso se reparte de los hombros (entero) a la
   * faja (nada), y un mandil que cuelga de la cintura se quedaba de frente
   * por debajo de ella aunque el peleon estuviera a tres cuartos.
   */
  gira?: number;
  /**
   * Solo en el torso: la faja, que no gira (la cadera se queda de frente). Va
   * marcada y no se reconoce por su tinte: los tirantes tambien son `ropa2` y,
   * cuando se miraba el tinte, se quedaban de frente con el pecho girado.
   */
  fija?: true;
  /**
   * Que es, para los tests que la buscan. No se pinta. Los tests la reconocian
   * por su grosor, su tinte o sus coordenadas, y retocar el dibujo los rompia
   * aunque la regla que guardan (que la ceja se vea, que el monio no asome)
   * siguiera cumpliendose.
   */
  pieza?: NombrePieza;
}

/** Solo las que algun test necesita encontrar: no hace falta nombrarlas todas. */
export type NombrePieza =
  | 'amarra'
  | 'brillo'
  | 'ceja'
  | 'costura'
  | 'craneo'
  | 'dientes'
  | 'hueco'
  | 'mandil'
  | 'monio'
  | 'nariz'
  | 'parche'
  | 'pestana'
  | 'pupila'
  | 'tirante';

export const PALETA = {
  // Una por `skinColor`, del 0 al 8 que sortea el motor. La 4 esta retirada y se
  // pinta con la 3 (`PIELES_RETIRADAS`). De la 5 a la 8, las que se anadieron para
  // tener otros subtonos: rosado frio, dorado claro, dorado medio y oliva.
  piel: [
    '#f2d3b3',
    '#e0b088',
    '#c68a5e',
    '#a66e48',
    '#6f4529',
    '#f7ded3',
    '#ecc99a',
    '#c99f68',
    '#b9956a',
  ],
  pelo: ['#2b2118', '#5b3a22', '#9c6b35', '#c9a227', '#8a8a8a', '#b04a2a'],
  ropa: ['#8a5a3c', '#41627f', '#5f7245', '#8a4a5a', '#554a7a', '#7a6a3a', '#35696a', '#7a3a3a'],
  metal: '#8c8c94',
  // Solo la guarda de la Defensora, el arma del campeon.
  dorado: '#d3a63a',
  madera: '#8a6a44',
  oscuro: '#241f1c',
  pantalon: '#3f3833',
  cuero: '#5b3a22',
  trapo: '#d8c9a8',
  // Solo para el fondo de las bocas abiertas: oscuras del todo se leian como
  // una perilla en las caras sin barba.
  lengua: '#a8443c',
  // Las vasijas que se hacen anicos: barro cocido, y lo que llevan dentro, que
  // salpica al reventar.
  barro: '#b0643c',
  // El camote: un trozo de cuneta. Gris calido, mas claro que el metal y que
  // el pelaje del mastin para no confundirse con ninguno.
  cemento: '#a8a399',
  cementoHondo: '#7f7a71',
  vino: '#6b1f2e',
  agua: '#9cc0cc',
  // Pelajes de las mascotas. Cada una el suyo, y los tres lejos de la madera
  // de los escenarios: el chucho mas claro que cualquier pared, el mastin gris
  // (el unico gris de la escena) y el jabali hosco, oscuro contra los tablones.
  pelajeClaro: '#ece2cb',
  pelajeClaroHondo: '#c9b893',
  pelajeGris: '#86807a',
  pelajeGrisHondo: '#5f5a55',
  pelajeHosco: '#4e3d30',
  pelajeHoscoHondo: '#3a2d24',
  jeta: '#b8826a',
} as const;

// Viven en los tokens compartidos; se reexportan para no romper imports.
export { GROSOR, TRAZO } from '@camorra/shared';

export interface Joint {
  name: PartName;
  parent: PartName | null;
  at: [number, number];
}

/**
 * Articulaciones: donde cuelga cada parte de su padre. Es el rig base; los
 * hombros los mueve cada complexion (ver `Look.rig`), asi que los renderers
 * leen el rig del look y no este.
 */
export const RIG: Joint[] = [
  { name: 'hips', parent: null, at: [0, -42] },
  { name: 'legBack', parent: 'hips', at: [-6, 0] },
  { name: 'legFront', parent: 'hips', at: [6, 0] },
  { name: 'torso', parent: 'hips', at: [0, 0] },
  { name: 'armBack', parent: 'torso', at: [-15, -25] },
  { name: 'forearmBack', parent: 'armBack', at: [0, 15] },
  { name: 'head', parent: 'torso', at: [0, -28] },
  { name: 'armFront', parent: 'torso', at: [15, -25] },
  { name: 'forearmFront', parent: 'armFront', at: [0, 15] },
  // La rodilla: la canilla (con la bota) cuelga del muslo. Ver `pierna`.
  { name: 'shinBack', parent: 'legBack', at: [-1.24, 13] },
  { name: 'shinFront', parent: 'legFront', at: [1.24, 13] },
];

/** Orden de pintado dentro de cada padre. Lo de delante, al final. */
export const Z_ORDER: PartName[] = [
  'legBack',
  'armBack',
  'legFront',
  'torso',
  'head',
  'armFront',
  'forearmBack',
  'forearmFront',
  // Dentro de su muslo, por encima de el: su canto de arriba no lleva trazo y
  // tapa el redondo de la rodilla del muslo, asi que de pie no se ve la junta.
  'shinBack',
  'shinFront',
];

/**
 * Z_ORDER da la profundidad base, y la forma propia de una parte usa la suya:
 * asi cada antebrazo va encima de su manga. Los brazos se mueven de capa con
 * el giro del torso: la que vale es la de `capaDe`.
 */
export function profundidad(name: PartName): number {
  const index = Z_ORDER.indexOf(name);
  return index === -1 ? Z_ORDER.indexOf('torso') : index;
}

/** Por encima del torso y por debajo de la cabeza: el brazo de atras, salvo enroscado. */
export const Z_DELANTE = Z_ORDER.indexOf('torso') + 0.5;

/**
 * Lo que va girada la mano del arma sobre el antebrazo: el arma sale casi en
 * perpendicular, como un palo cogido con el puno. Los golpes a dos manos la
 * giran mas (`muneca` en la pose del antebrazo de delante).
 */
export const MANO = -0.35;

/** Del hombro al codo y del codo al centro del puno, en unidades del rig. */
export const LARGO_BRAZO = 15;
export const ANTEBRAZO_HASTA_PUNO = 16;

/**
 * Gira un vector como lo gira Pixi: con la y hacia abajo, positivo es horario.
 * Una parte que cuelga (0, L) con rotacion negativa se va hacia +x, delante.
 */
export function girar(x: number, y: number, rot: number): [number, number] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [x * c - y * s, x * s + y * c];
}

/**
 * Si el brazo de atras va por delante del torso. Sale solo del giro: el dibujo
 * del torso es frontal, y con el cuerpo de frente los dos brazos van por
 * delante (como en la ficha). Girado hacia el rival, el hombro de atras se
 * acerca a quien mira y su brazo cruza el pecho: delante. Enroscado hacia
 * atras (la carga de un golpe pesado, la del cruzado) se aleja: detras.
 *
 * Antes salia de la pose (puno subido, hombro adelantado), sobre un `Z_ORDER`
 * de perfil que dejaba detras el brazo colgando: con el torso de frente, esas
 * capas decian que el peleon estaba girado lejos del rival. Y antes aun era un
 * `set` al principio y al final de cada animacion, que se pisaban al solaparse.
 * El giro se interpola en cada fotograma, asi que la capa nunca contradice al
 * torso, lo mueva la animacion que lo mueva.
 */
export function brazoAtrasDelante(giro = 0): boolean {
  return (GIROS[pasoDeGiro(giro)] ?? 0) >= 0;
}

// --- Giro ---

/**
 * El peleon es frontal en reposo, pero en los golpes de cuerpo entero (tranca,
 * chuzo) gira el torso hacia el rival. `giro` va de 0 (de frente) a 1 (el
 * angulo `GIRO_MAXIMO`). Es un giro de verdad sobre el eje vertical, visto
 * desde delante, con el torso como una caja de `FONDO` de hondo:
 *
 * - la linea del pecho (el escote) se corre hacia el rival;
 * - los dos hombros se juntan hacia el centro, y el de ATRAS se acerca a quien
 *   mira: su brazo cruza por delante del pecho, y el del arma, que se aleja,
 *   asoma por detras del canto del torso;
 * - la silueta adelgaza un poco y asoma el costado cercano (su costura);
 * - la cadera no gira: la torsion va de la faja a los hombros.
 *
 * Se dibujan pasos sueltos (`GIROS`) y no un estiramiento continuo: escalado
 * con una transformacion, el trazo de tinta de los costados adelgaza.
 */
export const GIROS = [-0.5, 0, 0.5, 1] as const;

/** El giro entero, en radianes: algo mas de tres cuartos. De perfil no hay cara que valga. */
const GIRO_MAXIMO = 0.9;

/** Medio fondo del torso sobre su medio ancho: lo que asoma de costado al girar. */
const FONDO = 0.55;

/**
 * El indice del paso de `GIROS` mas cercano a un giro cualquiera (los renderers
 * lo interpolan). Negativo es girado hacia atras, lejos del rival: asi se
 * carga un golpe pesado, y se descarga desenroscando el torso.
 */
export function pasoDeGiro(giro: number): number {
  let mejor = 0;
  for (const [i, paso] of GIROS.entries()) {
    if (Math.abs(paso - giro) < Math.abs((GIROS[mejor] ?? 0) - giro)) mejor = i;
  }
  return mejor;
}

const anguloDeGiro = (giro: number): number => Math.min(1, Math.max(-1, giro)) * GIRO_MAXIMO;

/** Ancho de la silueta en los hombros con este giro, sobre el de frente. */
function anchoGirado(giro: number): number {
  const a = anguloDeGiro(giro);
  return Math.hypot(Math.cos(a), FONDO * Math.sin(a));
}

/**
 * Cuanto se corre cada hombro en x con este giro, desde su sitio de frente
 * (`delante` y `atras` son esas x). Los dos van hacia el centro, a cos(angulo):
 * siguen pegados al torso girado.
 */
export function hombrosGirados(
  delante: number,
  atras: number,
  giro: number,
): { delante: number; atras: number } {
  const c = Math.cos(anguloDeGiro(giro));
  return { delante: delante * c - delante, atras: atras * c - atras };
}

/**
 * Con el torso girado, el brazo del arma se aleja y el de atras se acerca. El
 * lejano no se pone detras del torso: el arma que lleva es lo primero que se
 * tiene que leer, y detras del pecho y la cabeza desaparecia. Va sobre el torso
 * y DEBAJO del brazo cercano (`Z_DELANTE`), como un bateador visto de tres
 * cuartos: la mano cercana se ve agarrando el mango por encima.
 */
export const Z_LEJANO = Z_DELANTE - 0.25;

/** El brazo de atras con el torso girado al rival: cruza el pecho por delante de la cabeza y su barba. */
export const Z_CRUZADO = profundidad('head') + 0.5;

/** Si el brazo del arma, con este giro, es el lejano (ver `Z_LEJANO`). */
export function brazoDelanteLejano(giro: number): boolean {
  return (GIROS[pasoDeGiro(giro)] ?? 0) > 0;
}

/**
 * La profundidad de una parte con este giro del torso, dentro de su padre. La
 * misma regla para los tres renderers (el rig de Pixi, las hojas de contacto y
 * la ficha SVG): si cada uno ordenaba a su manera, la ficha y el combate
 * dibujaban al mismo peleon mirando a lados distintos.
 */
export function capaDe(name: PartName, giro = 0, tumbado = 0): number {
  if (name === 'armBack') {
    if (!brazoAtrasDelante(giro)) return profundidad(name);
    // Girado al rival (la guardia), cruza el pecho: va sobre la cabeza, o la
    // barba larga, que cuelga de ella, le tapaba el brazo. De frente sigue bajo
    // la cabeza y bajo el del arma, como siempre.
    return brazoDelanteLejano(giro) ? Z_CRUZADO : Z_DELANTE;
  }
  // Tumbado de perfil, el brazo cercano (tirado hacia nosotros) pasa por
  // delante de la cara: la cabeza va sobre el torso pero bajo ese brazo.
  if (name === 'head' && estaTumbado(tumbado)) return (profundidad('torso') + Z_DELANTE) / 2;
  // Tumbado, la pierna de abajo es la que tenemos mas cerca: va por encima de la otra.
  if (name === 'legBack' && estaTumbado(tumbado)) return profundidad('legFront') + 0.5;
  // Tumbado de perfil, el lejano va detras del torso: encima, las dos manos se
  // juntaban delante del cuerpo. El arma ya no importa: la solto al caer.
  if (name === 'armFront' && estaTumbado(tumbado)) return profundidad('armBack');
  if (name === 'armFront') return brazoDelanteLejano(giro) ? Z_LEJANO : Z_BAJO_CABEZA;
  return profundidad(name);
}

/** Si el `tumbado` de la cadera (ver `Pose`) ya cuenta: se anima de 0 a 1. */
export function estaTumbado(tumbado = 0): boolean {
  return tumbado >= 0.5;
}

/**
 * Cada bota apunta hacia su lado, que de pie es lo que se ve de frente. Tumbado
 * de perfil, la de atras clavaba la puntera en el suelo: se espeja en x y mira
 * al cielo, como la de delante. Los tres renderers la espejan con esto.
 */
export function botaEspejada(name: PartName, tumbado = 0): boolean {
  return name === 'legBack' && estaTumbado(tumbado);
}

/**
 * El brazo del arma, cuando no es el lejano: encima del torso y del otro brazo,
 * pero DEBAJO de la cabeza. La cara sale del nombre y es lo que hace suyo al
 * peleon: en la carga de la pesada o de la arrojadiza, el arma y el puno le
 * tapaban la cara entera. Asomando por detras de la cabeza, se lee igual que
 * va por encima del hombro.
 */
export const Z_BAJO_CABEZA = profundidad('head') - 0.25;

/** Alturas del torso entre las que se reparte la torsion: hombros y faja. */
const GIRO_HOMBROS = -31;
const GIRO_FAJA = -4;

/** Cuanto de la torsion le toca a una altura del torso: entera arriba, nada en la faja. */
const torsion = (y: number): number =>
  1 - Math.min(1, Math.max(0, (y - GIRO_HOMBROS) / (GIRO_FAJA - GIRO_HOMBROS)));

/** Rehace las x de una ruta segun su y. Solo pares x,y: ni arcos ni H/V. */
/** Mueve una ruta de pares x,y (M/L/Q/Z) sin girarla. */
function trasladar(d: string, dx: number, dy: number): string {
  if (/[aAhHvV]/.test(d)) throw new Error(`trasladar solo sabe de pares x,y: ${d}`);
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (raw) => String(r2(Number(raw) + (i++ % 2 === 0 ? dx : dy))));
}

function moverX(d: string, f: (x: number, y: number) => number): string {
  if (/[aAhHvV]/.test(d)) throw new Error(`el giro solo sabe de pares x,y: ${d}`);
  const numeros = d.match(/-?\d+(\.\d+)?/g) ?? [];
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (raw) => {
    const j = i++;
    return j % 2 === 1 ? raw : String(r2(f(Number(raw), Number(numeros[j + 1]))));
  });
}

/**
 * Un torso girado. El cuerpo adelgaza segun la torsion de cada altura; el
 * escote se corre hacia el rival lo que se corre la linea del pecho (el medio
 * fondo por el seno del angulo) y se estrecha, porque se ve de sesgo; la faja
 * no se mueve. En el costado cercano asoma la costura. Va punto a punto, asi
 * que el trazo sigue igual de grueso.
 */
export function torsoGirado(shapes: Shape[], giro: number): Shape[] {
  if (giro === 0) return shapes;
  const a = anguloDeGiro(giro);
  const ancho = anchoGirado(giro);
  const escala = (y: number) => 1 - (1 - ancho) * torsion(y);
  const cuerpo = shapes.find((shape) => shape.fill === 'ropa');
  const corrimiento = (y: number) => CORRE_PECHO * Math.sin(a) * torsion(y);
  const girado = shapes.map((shape, i): Shape => {
    if (shape.fija) return shape;
    if (shape.fill === 'piel') {
      const corre = (x: number, y: number) => x * Math.cos(a) + corrimiento(y);
      return { ...shape, d: moverX(shape.d, corre) };
    }
    // La silueta adelgaza; lo que va dentro de ella (camisa, tirantes, mandil,
    // remiendos) adelgaza igual y ademas se corre con el pecho, como el escote.
    if (i === 0) return { ...shape, d: moverX(shape.d, (x, y) => x * escala(y)) };
    if (shape.gira !== undefined) {
      // Una pieza plana que cuelga de delante: se estrecha por el coseno, como
      // el escote, y se corre con el pecho, con al menos la torsion que dice.
      const minimo = shape.gira;
      const t = (y: number) => Math.max(torsion(y), minimo);
      const mueve = (x: number, y: number) =>
        x * (1 - (1 - Math.cos(a)) * t(y)) + CORRE_PECHO * Math.sin(a) * t(y);
      return { ...shape, d: moverX(shape.d, mueve) };
    }
    return { ...shape, d: moverX(shape.d, (x, y) => x * escala(y) + corrimiento(y)) };
  });
  if (cuerpo === undefined) return girado;
  // La costura del costado cercano: del sobaco a la faja, un poco por dentro
  // del canto, y mas metida cuanto mas gira (asoma mas costado). Girado hacia
  // el rival, el costado cercano es el de atras; hacia atras, el de delante.
  const lado = Math.sign(a);
  const dentro = 2 + 4 * Math.abs(Math.sin(a));
  const x = (y: number) => lado * (-bordeIzquierdo(cuerpo.d, y) * escala(y) + dentro);
  const costura: Shape = {
    d: `M ${r2(x(-23))} -23 Q ${r2(x(-13) + 0.6)} -13 ${r2(x(-5))} -5`,
    fill: 'oscuro',
    trazo: 1.3,
    pieza: 'costura',
  };
  // Debajo de la faja y encima del cuerpo: detras del cuerpo no se veria.
  const iFaja = girado.findIndex((shape) => shape.fija);
  return iFaja === -1
    ? [...girado, costura]
    : [...girado.slice(0, iFaja), costura, ...girado.slice(iFaja)];
}

/**
 * Lo que se corre la linea del pecho al girar, por el seno del angulo: el
 * medio fondo de un torso de 15 de medio ancho (`FONDO`).
 */
const CORRE_PECHO = 8;

/**
 * El medio ancho de la silueta a una altura: el punto de la ruta del lado
 * izquierdo mas cercano a esa y. Aproximado (cuenta los puntos de control),
 * de sobra para colocar una costura.
 */
function bordeIzquierdo(d: string, y: number): number {
  const numeros = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  let mejor = { dy: Infinity, x: 0 };
  for (let i = 0; i + 1 < numeros.length; i += 2) {
    const px = numeros[i]!;
    const py = numeros[i + 1]!;
    if (px >= 0) continue;
    const dy = Math.abs(py - y);
    if (dy < mejor.dy) mejor = { dy, x: -px };
  }
  return mejor.x;
}

// --- Piezas ---

/**
 * El peleon es FRONTAL: dos ojos, torso simetrico, escote centrado y faja de
 * lado a lado. Por eso cada bota apunta hacia su lado, como en el encargo. Con
 * las dos mirando al mismo sitio el cuerpo se lee girado.
 *
 * Las piernas se abren hacia abajo (`abre` unidades en el tobillo): plantado
 * con los pies separados se lee pendenciero; con las piernas paralelas, de
 * soldadito de plomo.
 *
 * `muslo` ensancha el arranque del muslo por fuera: la luchadora ancha de
 * caderas necesita que la pierna salga de la cadera y no de debajo de ella.
 */
const pierna = (lado: 'izq' | 'der', muslo = 0): { muslo: Shape[]; canilla: Shape[] } => {
  const s = lado === 'izq' ? -2.5 : 2.5;
  const p = (x: number) => x + s;
  const arribaIzq = lado === 'izq' ? -6 - muslo : -6;
  const arribaDer = lado === 'der' ? 6 + muslo : 6;
  // Puntera hacia su lado: en la izquierda se refleja la bota entera.
  const bota =
    lado === 'der'
      ? `M ${p(-5)} 25 L ${p(5)} 25 L ${p(5)} 29 Q ${p(13)} 29 ${p(13)} 34 L ${p(13)} 37 L ${p(-5.5)} 37 Z`
      : `M ${p(5)} 25 L ${p(-5)} 25 L ${p(-5)} 29 Q ${p(-13)} 29 ${p(-13)} 34 L ${p(-13)} 37 L ${p(5.5)} 37 Z`;
  const suela =
    lado === 'der'
      ? `M ${p(-5.5)} 34.5 L ${p(13)} 34.5 L ${p(13)} 37 L ${p(-5.5)} 37 Z`
      : `M ${p(5.5)} 34.5 L ${p(-13)} 34.5 L ${p(-13)} 37 L ${p(5.5)} 37 Z`;

  // Los dos costados del pantalon, con algo de holgura en la rodilla, que no
  // parezca un tubo. Se parten a la altura de la rodilla: arriba el muslo,
  // abajo la canilla.
  const derecho: Curva = { x: [arribaDer, 7 + s * 0.4, p(5.5)], y: [-2, 12, 25] };
  const izquierdo: Curva = { x: [arribaIzq, -7 + s * 0.4, p(-5.5)], y: [-2, 12, 25] };
  const [derArriba, derAbajo] = partirCurva(derecho, tCurva(derecho, RODILLA_Y));
  const [izqArriba, izqAbajo] = partirCurva(izquierdo, tCurva(izquierdo, RODILLA_Y));
  const xd = derArriba.x[2];
  const xi = izqArriba.x[2];
  const par = (x: number, y: number): string => `${r2(x)} ${r2(y)}`;

  // El muslo acaba en un redondo bajo la rodilla, con su trazo: doblada, es el
  // canto de la corva. De pie lo tapa la canilla, que va encima. Antes de
  // redondear baja un poco por los mismos costados que la canilla: redondeando
  // justo en la rodilla, el redondo asomaba por el canto de dentro, donde la
  // pernera se estrecha, y dejaba una muesca en cada rodilla.
  const [derCorva] = partirCurva(derAbajo, tCurva(derAbajo, RODILLA_Y + CORVA));
  const [izqCorva] = partirCurva(izqAbajo, tCurva(izqAbajo, RODILLA_Y + CORVA));
  const musloD = [
    `M ${par(arribaIzq, -2)} L ${par(arribaDer, -2)}`,
    `Q ${par(derArriba.x[1], derArriba.y[1])} ${par(xd, RODILLA_Y)}`,
    `Q ${par(derCorva.x[1], derCorva.y[1])} ${par(derCorva.x[2], derCorva.y[2])}`,
    redondo(
      (derCorva.x[2] + izqCorva.x[2]) / 2,
      RODILLA_Y + CORVA,
      (derCorva.x[2] - izqCorva.x[2]) / 2,
      [0, 0.25, 0.5, 0.75, 1],
    ),
    `Q ${par(izqCorva.x[1], izqCorva.y[1])} ${par(xi, RODILLA_Y)}`,
    `Q ${par(izqArriba.x[1], izqArriba.y[1])} ${par(arribaIzq, -2)} Z`,
  ].join(' ');
  // La canilla empieza en un redondo hacia arriba, SIN trazo: se mete bajo el
  // muslo y su canto no se ve. Los costados llevan la tinta como lineas aparte.
  // Igual que el muslo, sube un poco por los costados antes de redondear.
  const [, derRodilla] = partirCurva(derArriba, tCurva(derArriba, RODILLA_Y - CORVA));
  const [, izqRodilla] = partirCurva(izqArriba, tCurva(izqArriba, RODILLA_Y - CORVA));
  // El redondo, medio trazo mas estrecho que la pernera: con todo el ancho
  // pasaba pegado al canto por encima de donde empiezan los costados y tapaba
  // media linea del muslo (el hueco de tinta entre las piernas se estrechaba).
  const centroCanilla = (derRodilla.x[0] + izqRodilla.x[0]) / 2;
  const radioCanilla = (derRodilla.x[0] - izqRodilla.x[0]) / 2 - GROSOR_LINEA / 2;
  const canillaD = [
    `M ${par(izqRodilla.x[0], izqRodilla.y[0])}`,
    `L ${par(centroCanilla - radioCanilla, RODILLA_Y - CORVA)}`,
    redondo(centroCanilla, RODILLA_Y - CORVA, radioCanilla, [1, 1.25, 1.5, 1.75, 2]),
    `L ${par(derRodilla.x[0], derRodilla.y[0])}`,
    `Q ${par(derRodilla.x[1], derRodilla.y[1])} ${par(xd, RODILLA_Y)}`,
    `Q ${par(derAbajo.x[1], derAbajo.y[1])} ${par(derAbajo.x[2], derAbajo.y[2])}`,
    `L ${par(izqAbajo.x[2], izqAbajo.y[2])}`,
    `Q ${par(izqAbajo.x[1], izqAbajo.y[1])} ${par(xi, RODILLA_Y)}`,
    `Q ${par(izqRodilla.x[1], izqRodilla.y[1])} ${par(izqRodilla.x[0], izqRodilla.y[0])} Z`,
  ].join(' ');
  // Desde donde empieza la tela de la canilla: si no, entre ese punto y la
  // rodilla la tela tapaba medio trazo del muslo y la linea adelgazaba ahi.
  const costado = (arriba: Curva, abajo: Curva): string =>
    `M ${par(arriba.x[0], arriba.y[0])} Q ${par(arriba.x[1], arriba.y[1])} ${par(arriba.x[2], arriba.y[2])}` +
    ` Q ${par(abajo.x[1], abajo.y[1])} ${par(abajo.x[2], abajo.y[2])}`;

  // La canilla cuelga de la rodilla del rig (`RIG`): sus rutas van desde ahi.
  const [rx, ry] = RODILLA[lado];
  const desdeRodilla = (shape: Shape): Shape => ({ ...shape, d: trasladar(shape.d, -rx, -ry) });
  return {
    muslo: [{ d: musloD, fill: 'pantalon' }],
    canilla: (
      [
        { d: canillaD, fill: 'pantalon', stroke: false },
        { d: costado(derRodilla, derAbajo), fill: 'oscuro', trazo: GROSOR_LINEA },
        { d: costado(izqRodilla, izqAbajo), fill: 'oscuro', trazo: GROSOR_LINEA },
        { d: bota, fill: 'cuero' },
        { d: suela, fill: 'oscuro', stroke: false },
        // Vuelta de la cana de la bota.
        { d: `M ${p(-6.5)} 23 L ${p(6.5)} 23 L ${p(6)} 27 L ${p(-6)} 27 Z`, fill: 'cuero' },
      ] satisfies Shape[]
    ).map(desdeRodilla),
  };
};

/** Altura de la rodilla en la pierna: donde la pernera tiene su holgura. */
const RODILLA_Y = 13;

/** Lo que baja el muslo por los costados de la canilla antes de redondear. */
const CORVA = 3;

/**
 * La rodilla de cada pierna, en el sistema de la pierna: el centro de la
 * pernera a `RODILLA_Y` (sin el ensanche del muslo de la luchadora, que no
 * llega tan abajo). Es la `at` de `shinBack` y `shinFront` en `RIG`, que la
 * repite a mano porque va antes; `art.test.ts` comprueba que coinciden.
 */
export const RODILLA = { izq: [-1.24, RODILLA_Y], der: [1.24, RODILLA_Y] } as const;

/** Parte una cuadratica en `t` (de Casteljau): las dos mitades dibujan la misma curva. */
function partirCurva(c: Curva, t: number): [Curva, Curva] {
  const lerp = (a: number, b: number) => a + (b - a) * t;
  const ax = lerp(c.x[0], c.x[1]);
  const ay = lerp(c.y[0], c.y[1]);
  const bx = lerp(c.x[1], c.x[2]);
  const by = lerp(c.y[1], c.y[2]);
  const mx = lerp(ax, bx);
  const my = lerp(ay, by);
  return [
    { x: [c.x[0], ax, mx], y: [c.y[0], ay, my] },
    { x: [mx, bx, c.x[2]], y: [my, by, c.y[2]] },
  ];
}

/**
 * Un arco de circulo con cuadraticas, de octavo en octavo (sin arcos: ver
 * `scalePath`). `vueltas` son las fracciones de media vuelta por las que pasa,
 * con la y hacia abajo: 0 a la derecha, 0.5 abajo, 1 a la izquierda, 1.5 arriba.
 */
function redondo(cx: number, cy: number, r: number, vueltas: number[]): string {
  const punto = (v: number, radio = r): string => {
    const a = v * Math.PI;
    return `${r2(cx + radio * Math.cos(a))} ${r2(cy + radio * Math.sin(a))}`;
  };
  const partes: string[] = [];
  for (let i = 1; i < vueltas.length; i++) {
    const a = vueltas[i - 1]!;
    const b = vueltas[i]!;
    // El control de una cuadratica que aproxima un arco va en la bisectriz, a r / cos(mitad).
    const mitad = ((b - a) * Math.PI) / 2;
    partes.push(`Q ${punto((a + b) / 2, r / Math.cos(mitad))} ${punto(b)}`);
  }
  return partes.join(' ');
}

/**
 * Antebrazo grueso arriba y fino en la muneca: el de alguien que trabaja con
 * las manos. Acaba en y=16, donde monta el puno.
 */
const ANTEBRAZO: Shape[] = [
  { d: 'M -4.5 -1 Q -6 5 -4 13 L -3.5 16 L 3.5 16 L 4 13 Q 6 5 4.5 -1 Z', fill: 'piel' },
];

/**
 * El puno: un mazo cuadrado con la raya de los nudillos, no una bola. Centrado
 * en (0,-1), donde estaba el circulo de antes, para que las armas sigan cayendo
 * en la mano.
 */
export const PUNO: Shape[] = [
  {
    d: 'M -5.5 -3.5 Q -5.5 -7 -2 -7 L 2 -7 Q 5.5 -7 5.5 -3.5 L 5.5 1.5 Q 5.5 5 2 5 L -2 5 Q -5.5 5 -5.5 1.5 Z',
    fill: 'piel',
  },
  { d: 'M -3 -2.5 L 3 -2.5', fill: 'oscuro', trazo: 1.4 },
];

/** La mano de atras no lleva arma: el puno va dibujado en el propio antebrazo. */
const ANTEBRAZO_ATRAS: Shape[] = [
  ...ANTEBRAZO,
  ...PUNO.map((shape) => ({ ...shape, d: desplaza(shape.d, 0, 16) })),
];

/**
 * Manga hasta el codo, ancha en el hombro. Una sola pieza: con manga y biceps
 * por separado el brazo se leia como una ristra de salchichas.
 */
const BRAZO: Shape[] = [
  {
    d: 'M -6.5 -1 Q -6.5 -7 0 -7 Q 6.5 -7 6.5 -1 L 5.5 13 Q 5.5 17 0 17 Q -5.5 17 -5.5 13 Z',
    fill: 'ropa',
  },
];

/**
 * Un costado del torso como cuadratica: tres puntos de control, de arriba
 * abajo, del lado derecho. El izquierdo es su espejo. La faja de la luchadora
 * sale de su cadera.
 */
type Curva = { x: [number, number, number]; y: [number, number, number] };

/**
 * Cadera de la luchadora: de la cintura (x=`cintura`, y=-8) al bajo del torso
 * (x=`bajo`, y=3), con el control en (`control`, -3).
 */
function cadera(cintura: number, control: number, bajo: number): Curva {
  return { x: [cintura, control, bajo], y: [-8, -3, 3] };
}

/** Combina los tres puntos de control de la curva con esos pesos. */
const mezcla = ([p0, p1, p2]: [number, number, number], { x, y }: Curva): [number, number] => [
  p0 * x[0] + p1 * x[1] + p2 * x[2],
  p0 * y[0] + p1 * y[1] + p2 * y[2],
];

/** Punto de la curva en `t`; vale tambien fuera de [0,1], por debajo del torso. */
const puntoCurva = (curva: Curva, t: number): [number, number] => {
  const u = 1 - t;
  return mezcla([u * u, 2 * t * u, t * t], curva);
};

/** El `t` de la curva a la altura `y` (la raiz que cae en el tramo dibujado). */
const tCurva = ({ y: [a, b, c] }: Curva, y: number): number => {
  // y(t) = A t^2 + B t + C
  const A = a - 2 * b + c;
  const B = 2 * (b - a);
  const C = a - y;
  if (A === 0) return -C / B;
  return (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A);
};

const r2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * La faja de la luchadora va en la cadera, no en la cintura: los costados son
 * el mismo tramo de curva que la cadera, un poco hacia fuera, y los cantos
 * bajan hacia el centro, que es como se lee una tira ceñida a algo redondo.
 * Una faja recta se quedaba por dentro de la cadera y la cortaba en escalon.
 */
const FAJA_ARRIBA = -4.5;
const FAJA_ABAJO = 4;
const FAJA_HOLGURA = 1.3;

const fajaSobre = (curva: Curva, comba: number): string => {
  const t0 = tCurva(curva, FAJA_ARRIBA);
  const t1 = tCurva(curva, FAJA_ABAJO);
  const [x0] = puntoCurva(curva, t0);
  const [x2] = puntoCurva(curva, t1);
  // Control del tramo [t0, t1] de una cuadratica: su "blossom" en (t0, t1).
  const [x1, y1] = mezcla([(1 - t0) * (1 - t1), t0 * (1 - t1) + t1 * (1 - t0), t0 * t1], curva);
  const [a, b, c] = [r2(x0 + FAJA_HOLGURA), r2(x1 + FAJA_HOLGURA), r2(x2 + FAJA_HOLGURA)];
  const yc = r2(y1);
  return [
    `M ${-a} ${FAJA_ARRIBA}`,
    `Q 0 ${FAJA_ARRIBA + 2 * comba} ${a} ${FAJA_ARRIBA}`,
    `Q ${b} ${yc} ${c} ${FAJA_ABAJO}`,
    `Q 0 ${FAJA_ABAJO + 2 * comba} ${-c} ${FAJA_ABAJO}`,
    `Q ${-b} ${yc} ${-a} ${FAJA_ARRIBA} Z`,
  ].join(' ');
};

/** Media anchura del canto de abajo de una faja que sigue `curva`. */
const bordeFaja = (curva: Curva): number =>
  puntoCurva(curva, tCurva(curva, FAJA_ABAJO))[0] + FAJA_HOLGURA;

/**
 * Tres complexiones: enjuto, recio y medio. Tienen que distinguirse a
 * golpe de vista, asi que cambian los hombros y la cintura, no un par de
 * unidades. El recio lleva barriga, que cae por encima de la faja: lo mas
 * ancho queda en y=-5 y se cierra contra el canto de arriba. Antes lo mas
 * ancho caia en y=-2, a la altura de la faja, y la barriga se salia por los
 * dos lados, como si la faja estuviera pintada encima. Por debajo de la faja
 * el torso baja recto, tapado.
 *
 * `cintura` es la media anchura en la faja: la faja se dibuja a su medida y
 * un poco mas ancha que el torso, para que se lea como prenda ceñida.
 */
const COMPLEXIONES: { torso: string; cintura: number; hombro: number }[] = [
  {
    torso: 'M -11 3 Q -12 -12 -15 -22 Q -17 -30 -9 -30 L 9 -30 Q 17 -30 15 -22 Q 12 -12 11 3 Z',
    cintura: 11,
    hombro: 13,
  },
  {
    torso:
      'M -15 3 L -16 -4 Q -20.5 -5 -19.5 -10 Q -18 -14 -20 -19 Q -23 -30 -13 -31 L 13 -31 Q 23 -30 20 -19 Q 18 -14 19.5 -10 Q 20.5 -5 16 -4 L 15 3 Z',
    cintura: 15,
    hombro: 20,
  },
  {
    torso: 'M -12 3 Q -13 -9 -18 -19 Q -21 -29 -11 -31 L 11 -31 Q 21 -29 18 -19 Q 13 -9 12 3 Z',
    cintura: 12,
    hombro: 17,
  },
];

const TORSOS: Shape[][] = COMPLEXIONES.map(({ torso, cintura: w }) => [
  { d: torso, fill: 'ropa' },
  // Escote: evita que la cabeza flote sobre un rectangulo.
  { d: 'M -6 -30 L 0 -19 L 6 -30', fill: 'piel' },
  // Faja en `ropa2` para que no desaparezca dentro del jubon.
  { d: `M ${-w - 1.5} -4 L ${w + 1.5} -4 L ${w + 1} 4 L ${-w - 1} 4 Z`, fill: 'ropa2', fija: true },
]);

/**
 * Torsos de luchadora, uno por complexion y en el mismo orden. La silueta se
 * marca con cintura y cadera, no con pecho. Los hombros del rig son los de
 * `COMPLEXIONES`: solo cambia lo que se pinta, no donde cuelgan los brazos.
 */
const TORSOS_MUJER_RUTAS: {
  hombros: string;
  costado: [number, number];
  cadera: Curva;
}[] = [
  {
    hombros: 'Q -15 -30 -8 -30 L 8 -30 Q 15 -30 15 -21',
    costado: [15, -21],
    cadera: cadera(8.5, 13, 11.5),
  },
  {
    hombros: 'Q -22 -30 -12 -31 L 12 -31 Q 22 -30 21 -20',
    costado: [21, -20],
    cadera: cadera(12.5, 18.5, 15.5),
  },
  {
    hombros: 'Q -19 -30 -10 -31 L 10 -31 Q 19 -30 18 -20',
    costado: [18, -20],
    cadera: cadera(10, 15.5, 13),
  },
];

/**
 * Cuanto se ensancha el muslo para salir de la faja: lo justo para que el
 * pantalon, a la altura del canto de abajo de la faja (`bordeFaja`, su media
 * anchura en y=4), quede medio punto por dentro de ella. Sin esto los recios
 * tenian una repisa de cuatro unidades entre la faja y la pierna, como un
 * flotador. En las complexiones estrechas sale 0: la pierna ya llega.
 *
 * La pierna cuelga a x=6 de la cadera, y su costado de fuera es la cuadratica
 * de (6 + muslo, -2) a (8, 25) con el control en (8, 12).
 */
const musloPara = (bordeFaja: number): number => {
  const ARRIMO = 0.5;
  const borde = bordeFaja - 6 - ARRIMO;
  // y(t) = -2 + 28t - t^2 en el costado del pantalon.
  const t = (28 - Math.sqrt(28 * 28 - 4 * (FAJA_ABAJO + 2))) / 2;
  const u = 1 - t;
  // x(t) = (6 + muslo) u^2 + 8 (2tu + t^2)
  const muslo = (borde - 8 * (2 * t * u + t * t)) / (u * u) - 6;
  return Math.max(0, r2(muslo));
};

/**
 * Lado derecho del torso de la luchadora: del costado baja en una cubica hasta
 * la altura del canto de arriba de la faja, y alli empalma con la cadera con su
 * misma tangente; de ahi al bajo sigue el tramo de la cadera. Antes el pecho
 * llegaba a y=-8 por un lado y la cadera salia por otro, y quedaba un pico
 * hacia dentro. En y=-8 la cadera ya sale a 42 grados, y empalmar ahi dejaba
 * un gancho; a la altura de la faja va casi vertical y la curva entra suave.
 * La cintura dibujada (lo mas estrecho) sale de la curva, un poco por encima.
 *
 * `CAIDA` es cuanto baja recto el costado antes de empezar a entrar, y
 * `ENTRADA` cuanto llega la curva al empalme en la direccion de la cadera.
 */
const costadoDerecho = (costado: [number, number], cadera: Curva): string => {
  const CAIDA = 8;
  const ENTRADA = 4;
  const t0 = tCurva(cadera, FAJA_ARRIBA);
  const [ex, ey] = puntoCurva(cadera, t0);
  // Tangente de la cadera en t0: derivada de la cuadratica, normalizada.
  const [dx, dy] = mezcla([-(1 - t0), 1 - 2 * t0, t0], cadera);
  const n = Math.hypot(dx, dy);
  const c1 = [costado[0] + 0.3, costado[1] + CAIDA];
  const c2 = [ex - (ENTRADA * dx) / n, ey - (ENTRADA * dy) / n];
  // El resto de la cadera, de t0 a 1: su control es el "blossom" en (t0, 1).
  const [qx, qy] = mezcla([0, 1 - t0, t0], cadera);
  return [
    `C ${r2(c1[0]!)} ${r2(c1[1]!)} ${r2(c2[0]!)} ${r2(c2[1]!)} ${r2(ex)} ${r2(ey)}`,
    `Q ${r2(qx)} ${r2(qy)} ${cadera.x[2]} ${cadera.y[2]}`,
  ].join(' ');
};

/** El lado izquierdo de `costadoDerecho`: espejo en x y recorrido al reves. */
const costadoIzquierdo = (costado: [number, number], derecho: string): string => {
  const [a, b, c, d, ex, ey, qx, qy, bx, by] = derecho.match(/-?\d+(\.\d+)?/g)!.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return [
    `M ${-bx} ${by}`,
    `Q ${-qx} ${qy} ${-ex} ${ey}`,
    `C ${-c} ${d} ${-a} ${b} ${-costado[0]} ${costado[1]}`,
  ].join(' ');
};

const TORSOS_MUJER: Shape[][] = TORSOS_MUJER_RUTAS.map(({ hombros, costado, cadera }) => {
  const derecho = costadoDerecho(costado, cadera);
  return [
    { d: `${costadoIzquierdo(costado, derecho)} ${hombros} ${derecho} Z`, fill: 'ropa' },
    // Escote redondo, mas abierto que el del hombre.
    { d: 'M -7.5 -30.5 Q 0 -19 7.5 -30.5', fill: 'piel' },
    { d: fajaSobre(cadera, 1.2), fill: 'ropa2', fija: true },
  ];
});

const parDePiernas = (bordeFaja: number): Piernas => {
  const muslo = musloPara(bordeFaja);
  const atras = pierna('izq', muslo);
  const delante = pierna('der', muslo);
  return {
    legBack: atras.muslo,
    shinBack: atras.canilla,
    legFront: delante.muslo,
    shinFront: delante.canilla,
  };
};

type Piernas = Record<'legBack' | 'legFront' | 'shinBack' | 'shinFront', Shape[]>;

/** La faja del hombre acaba en y=4 con media anchura `cintura + 1`. */
const PIERNAS = COMPLEXIONES.map(({ cintura }) => parDePiernas(cintura + 1));

const PIERNAS_MUJER = TORSOS_MUJER_RUTAS.map(({ cadera }) => parDePiernas(bordeFaja(cadera)));

// --- Atuendos ---

/**
 * Lo que un atuendo sabe del cuerpo que viste: la silueta, el escote y la faja
 * de su torso (en ese orden, como los pintan `TORSOS` y `TORSOS_MUJER`) y la
 * media anchura del canto de abajo de la faja, de donde cuelgan los faldones.
 *
 * Todo lo que un atuendo pinta dentro de la silueta cabe en la mas estrecha de
 * las seis (la luchadora enjuta, 8,5 de media en la cintura): asi una pieza se
 * dibuja una vez y vale para todos los cuerpos, como los pelos contra la calota.
 * Solo pares x,y (M/L/Q/Z): el giro del torso no sabe mover arcos.
 */
interface Cuerpo {
  silueta: Shape;
  escote: Shape;
  faja: Shape;
  bajo: number;
}

export interface Atuendo {
  /** Como se llama en la interfaz, en minuscula. */
  nombre: string;
  torso: (c: Cuerpo) => Shape[];
  /** La manga (o el brazo desnudo), del hombro al codo, como `BRAZO`. */
  brazo: Shape[];
  /** Lo que se cose encima de la pierna de delante (un remiendo en la rodilla). */
  rodilla?: Shape[];
}

const espejoX = (d: string): string => moverX(d, (x) => -x);

/** Un par de piezas simetricas: la de la derecha y su espejo. */
const par = (shape: Shape): Shape[] => [shape, { ...shape, d: espejoX(shape.d) }];

/**
 * El bajo roto de un jubón viejo: de la faja cae en picos desiguales sobre el
 * pantalon. Arranca bajo la faja (y=0), que tapa la union, y baja hasta y=13:
 * la faja llega a y=4 y unos picos mas cortos no asomaban.
 */
const bajoRoto = (bajo: number): string => {
  const a = r2(bajo - 0.5);
  const x = (f: number) => r2(a * f);
  return [
    `M ${-a} 0 L ${a} 0`,
    `L ${r2(a + 0.8)} 11.5 L ${x(0.68)} 7.5 L ${x(0.42)} 12.5 L ${x(0.12)} 8 L ${x(-0.2)} 13`,
    `L ${x(-0.48)} 8.2 L ${x(-0.74)} 12 L ${r2(-a - 0.8)} 9.5 Z`,
  ].join(' ');
};

/** Cuanto gira, como minimo, el mandil en guardia: casi como el pecho. */
const GIRA_MANDIL = 0.7;

/** Un boton: un cuadrado de tinta sin trazo, que con trazo se come la tela. */
const boton = (x: number, y: number): Shape => ({
  d: `M ${x - 0.8} ${y - 0.8} L ${x + 0.8} ${y - 0.8} L ${x + 0.8} ${y + 0.8} L ${x - 0.8} ${y + 0.8} Z`,
  fill: 'oscuro',
  stroke: false,
});

/** La camisa de debajo, remangada: puno vuelto encima del codo. */
const BRAZO_CAMISA: Shape[] = [
  {
    d: 'M -7 -1 Q -7 -7 0 -7 Q 7 -7 7 -1 L 6.5 12 Q 6.5 17.5 0 17.5 Q -6.5 17.5 -6.5 12 Z',
    fill: 'trapo',
  },
  { d: 'M -6.8 10.5 L 6.8 10.5 L 6.5 15.5 Q 0 17 -6.5 15.5 Z', fill: 'trapo' },
];

/**
 * Brazo al aire. Algo mas estrecho que la manga pero no mucho: un brazo
 * flaco, con el antebrazo de mazo que tienen todos, se leia como un palo. Sin
 * raya de biceps: a este tamano se leia como un aranazo.
 */
const BRAZO_DESNUDO: Shape[] = [
  {
    d: 'M -6 -1 Q -6.5 -7 0 -7 Q 6.5 -7 6 -1 L 5 13 Q 5 17 0 17 Q -5 17 -5 13 Z',
    fill: 'piel',
  },
];

/** Manga recogida por encima del codo: el brazo de quien trabaja. */
const BRAZO_REMANGADO: Shape[] = [
  ...BRAZO_DESNUDO.slice(0, 1),
  {
    d: 'M -6.5 -1 Q -6.5 -7 0 -7 Q 6.5 -7 6.5 -1 L 6.3 6 L -6.3 6 Z',
    fill: 'ropa',
  },
  // La vuelta del remango, un rollo de tela algo mas ancho que la manga.
  { d: 'M -7 4.5 L 7 4.5 Q 7.5 7.5 6.8 9 L -6.8 9 Q -7.5 7.5 -7 4.5 Z', fill: 'ropa' },
];

/** Manga de blusón: se abre en campana hacia el codo. */
const BRAZO_ANCHO: Shape[] = [
  {
    d: 'M -6.5 -1 Q -6.5 -7 0 -7 Q 6.5 -7 6.5 -1 L 8.5 14 Q 8.5 18.5 0 18.5 Q -8.5 18.5 -8.5 14 Z',
    fill: 'ropa',
  },
];

/** Manga rota en picos. Sin parche: dos hombros con cuadrado se leian como charreteras. */
const BRAZO_ROTO: Shape[] = [
  {
    d: 'M -6.5 -1 Q -6.5 -7 0 -7 Q 6.5 -7 6.5 -1 L 5.8 12 L 4.2 16 L 2.2 13 L 0 17 L -2.4 13.5 L -4.4 16.5 L -5.8 12 Z',
    fill: 'ropa',
  },
];

/**
 * Seis atuendos, en el orden de `Appearance.outfit`. El 0 es el jubón de
 * siempre: un peleon antiguo que elige quedarse como estaba guarda un 0.
 *
 * Cada uno cambia la silueta, no solo un detalle: el chaleco abre una franja
 * clara de arriba abajo, los tirantes dejan los brazos al aire, el mandil y el
 * blusón bajan por los muslos y los remiendos rompen la manga. Todos conservan
 * la faja en `ropa2`: es lo que distingue a dos peleones del mismo color.
 */
export const ATUENDOS: readonly Atuendo[] = [
  {
    nombre: 'jubón',
    torso: ({ silueta, escote, faja }) => [silueta, escote, faja],
    brazo: BRAZO,
  },
  {
    nombre: 'chaleco',
    // El torso en `ropa` es el chaleco; la franja clara, la camisa que asoma
    // por delante, con su cuello en pico y su botonadura.
    torso: ({ silueta, faja }) => [
      silueta,
      { d: 'M -5.5 -30.5 L 5.5 -30.5 L 3.5 -4 L -3.5 -4 Z', fill: 'trapo' },
      { d: 'M -3.8 -30.5 L 0 -23 L 3.8 -30.5', fill: 'piel' },
      boton(0, -19),
      boton(0, -13.5),
      boton(0, -8),
      faja,
    ],
    brazo: BRAZO_CAMISA,
  },
  {
    nombre: 'tirantes',
    // Camiseta sin mangas de escote hondo y tirantes hasta la faja, del color
    // de la faja: en cuero se perdian contra el contorno.
    torso: ({ silueta, faja }) => [
      silueta,
      { d: 'M -6 -30.5 Q -6 -20 0 -20 Q 6 -20 6 -30.5', fill: 'piel' },
      ...par({
        d: 'M 6.8 -30.5 L 9.4 -30.5 L 6.6 -3 L 4.4 -3 Z',
        fill: 'ropa2',
        pieza: 'tirante',
      }),
      faja,
    ],
    brazo: BRAZO_DESNUDO,
  },
  {
    nombre: 'mandil',
    // Mandil de peto a rodilla, por encima de la faja y sin atadura dibujada:
    // la faja asoma a los costados. Lo que lo hace mandil es la silueta: peto
    // estrecho, sisas curvadas hacia dentro que se abren de golpe al ancho del
    // cuerpo (a 9,2 de media, lo que cabe en la luchadora enjuta) y falda ancha
    // y recta que baja abriendose sobre los muslos, con las esquinas redondeadas.
    // Y el bolsillo ancho, con el fondo redondeado y su vista arriba.
    // Lo que se descarto:
    // - atarlo con algo propio (un cordon de linea, de cuero o de lona; tiras a
    //   los costados; un lazo): dos bandas en la cintura, y se leia como un
    //   ribete de la faja. Metido bajo la faja, la faja lo tapaba;
    // - un peto recto que se abria poco a poco: se leia como un babero largo;
    // - detalles pequenos (un martillo asomando, mangos, remaches, la tira del
    //   cuello): el contorno de 3 se come lo que no pasa de 6 unidades, y el
    //   cuello lo tapa la cabeza. Un bolsillo de lona clara era una etiqueta, y
    //   en el pecho los mandiles no llevan.
    // En cuero curtido, el tono claro de los mangos: el oscuro de las botas se
    // fundia con el pantalon. En guardia gira con el pecho (`gira`): por debajo
    // de la faja la torsion es 0 y se quedaba de frente.
    torso: ({ silueta, escote, faja }) => [
      silueta,
      escote,
      faja,
      {
        d: 'M -4.5 -27 L 4.5 -27 L 4.5 -20 Q 4.7 -10 9.2 -9 L 11.5 16.8 Q 11.5 18.6 9.7 18.6 L -9.7 18.6 Q -11.5 18.6 -11.5 16.8 L -9.2 -9 Q -4.7 -10 -4.5 -20 Z',
        fill: 'madera',
        gira: GIRA_MANDIL,
        pieza: 'mandil',
      },
      {
        d: 'M -6.4 0 L 6.4 0 L 6.4 5 Q 6.4 8 3.4 8 L -3.4 8 Q -6.4 8 -6.4 5 Z',
        fill: 'madera',
        gira: GIRA_MANDIL,
      },
      { d: 'M -5 2.2 L 5 2.2', fill: 'oscuro', trazo: 1.4, gira: GIRA_MANDIL },
    ],
    brazo: BRAZO_REMANGADO,
  },
  {
    nombre: 'blusón',
    // Blusón largo hasta medio muslo, cenido por la faja, con cuello redondo
    // y una abertura corta. El faldón va antes que la faja, que tapa la union,
    // y sin raya en medio: con ella se leia como un pantalon corto.
    torso: ({ silueta, faja, bajo }) => [
      silueta,
      { d: 'M -6.5 -30.5 Q 0 -25.5 6.5 -30.5', fill: 'piel' },
      { d: 'M 0 -27 L 0 -20', fill: 'oscuro', trazo: 1.3 },
      {
        d: `M ${r2(-(bajo - 1))} 0 L ${r2(bajo - 1)} 0 L ${r2(bajo + 4)} 16 Q 0 18 ${r2(-(bajo + 4))} 16 Z`,
        fill: 'ropa',
      },
      faja,
    ],
    brazo: BRAZO_ANCHO,
  },
  {
    nombre: 'remiendos',
    // El jubón de quien no tiene otro: el bajo roto en picos, la manga rota,
    // el escote y la barriga rasgados y un parche en la rodilla. Con el trazo grueso, lo que se lee es la rotura
    // (cambia la silueta); un parche solo se lee si es una pieza clara y
    // aparte, asi que hay uno y cosido en aspa por dentro. Descartados: un
    // parche en el pecho (un colgante, y en guardia lo tapan los brazos),
    // cuatro cuadraditos sin coser (botones y charreteras), un siete con la
    // piel asomando (el boton de reproducir), un zurcido en zigzag (un 3) y
    // puntadas que cruzaban el canto del parche (a trazo 1,2 no se veian).
    torso: ({ silueta, escote, faja, bajo }) => [
      silueta,
      escote,
      // El bajo deshilachado, en picos bajo la faja: es lo unico que se ve en
      // guardia, cuando los brazos cruzados tapan el pecho.
      { d: bajoRoto(bajo), fill: 'ropa' },
      // Dos rasgones con la piel asomando: el escote abierto hacia abajo y un
      // agujero en la barriga, sobre la faja, que en guardia asoma bajo el
      // antebrazo. Grandes y de pocos dientes: con dientes pequenos el
      // contorno de 3 los volvia un garabato de tinta.
      {
        d: 'M -1.5 -24.5 L 4.5 -23.5 L 3.6 -20.5 L 6 -17.5 L 3.8 -15 L 4.6 -11.5 L 0.8 -13.8 L 1.2 -17 L -1.2 -19.6 Z',
        fill: 'piel',
      },
      {
        d: 'M -7 -9 L -4 -13 L -2.4 -10.6 L 0.6 -13.4 L 2.2 -10.8 L 5 -12.4 L 5.6 -8 L 3 -5.2 L 0.8 -7.2 L -2.2 -4.8 L -4 -6.8 Z',
        fill: 'piel',
      },
      faja,
    ],
    brazo: BRAZO_ROTO,
    // En la rodilla de la pierna de delante: la de atras queda tapada a medias.
    // Del color de la faja, torcido 12 grados y mas estrecho que la pernera,
    // que asoma a los dos lados: de canto a canto, y en lienzo (el tono de las
    // vendas), se leia como un vendaje. Bajo los picos del jubón (y=13) y
    // sobre la cana de la bota (y=23).
    rodilla: [
      { d: 'M -3.38 15.87 L 5.04 14.09 L 6.58 21.33 L -1.84 23.11 Z', fill: 'ropa2' },
      { d: 'M -0.65 17.65 L 3.85 19.55 M 3.27 16.81 L -0.07 20.39', fill: 'oscuro', trazo: 1.4 },
    ],
  },
];

/** El cuerpo de un torso de `TORSOS` o `TORSOS_MUJER`, para vestirlo. */
const cuerpoDe = (torso: Shape[], bajo: number): Cuerpo => {
  const [silueta, escote, faja] = torso;
  if (silueta === undefined || escote === undefined || faja === undefined) {
    throw new Error('un torso son silueta, escote y faja');
  }
  return { silueta, escote, faja, bajo };
};

/**
 * Las piernas con lo que el atuendo cose en la de delante. El remiendo de la
 * rodilla va en la canilla (casi todo cae bajo la rodilla), movido a su sistema.
 */
const vestirPiernas = (piernas: Piernas, atuendo: Atuendo): Piernas =>
  atuendo.rodilla === undefined
    ? piernas
    : {
        ...piernas,
        shinFront: [
          ...piernas.shinFront,
          ...atuendo.rodilla.map((shape) => ({
            ...shape,
            d: trasladar(shape.d, -RODILLA.der[0], -RODILLA.der[1]),
          })),
        ],
      };

const CUERPOS = COMPLEXIONES.map(({ cintura }, i) => cuerpoDe(TORSOS[i]!, cintura + 1));
const CUERPOS_MUJER = TORSOS_MUJER_RUTAS.map(({ cadera }, i) =>
  cuerpoDe(TORSOS_MUJER[i]!, bordeFaja(cadera)),
);

/** Traslada una ruta absoluta. Igual que `scalePath`, no admite arcos. */
function desplaza(d: string, dx: number, dy: number): string {
  if (/[aA]/.test(d)) throw new Error(`desplaza no sabe mover arcos: ${d}`);
  let index = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (raw) => {
    const value = Number(raw);
    const moved = index++ % 2 === 0 ? value + dx : value + dy;
    return String(Math.round(moved * 100) / 100);
  });
}
/**
 * La cabeza. Origen en la base del cuello (el `head` del rig), la altura crece
 * hacia -y. El borde de arriba del torso cae en y=-3.
 *
 * Regla que lo ordena todo: **las cuatro cabezas comparten la calota**, la
 * cupula de y=-26 para arriba. Solo cambian de la sien para abajo (mandibula,
 * pomulos, barbilla). Asi cualquier pelo, y mas adelante cualquier sombrero,
 * se dibuja una vez contra la misma cupula y encaja en las cuatro. Antes cada
 * craneo tenia su propia coronilla y los pelos se salian o se quedaban cortos.
 *
 * Calota: semicupula de anchura ±17 en y=-26 y cima en y=-42.
 */
const CALOTA = 'M -17 -26 Q -17 -42 0 -42 Q 17 -42 17 -26';

/** Circulo como dos arcos, con el centro donde se lee. */
const circulo = (cx: number, cy: number, r: number): string =>
  `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/**
 * Cuello corto y ancho. Sin trazo abajo: va metido en el escote, y una raya
 * ahi lo cortaria del cuerpo. Los lados se trazan aparte.
 */
const CUELLO: Shape[] = [
  { d: 'M -6.5 0 L -6.5 -12 L 6.5 -12 L 6.5 0 Z', fill: 'piel', stroke: false },
  { d: 'M -6.5 -1.5 L -6.5 -10 M 6.5 -1.5 L 6.5 -10', fill: 'oscuro', trazo: 3 },
];

/** Orejas: van detras del craneo, que tapa su mitad de dentro. */
const OREJAS: Shape[] = [
  { d: 'M -15 -27 Q -22 -28 -22 -22 Q -22 -16 -15 -17 Z', fill: 'piel' },
  { d: 'M 15 -27 Q 22 -28 22 -22 Q 22 -16 15 -17 Z', fill: 'piel' },
];

/** Un craneo: la calota y, desde la sien derecha, lo que la cierra por abajo. */
const craneo = (mandibula: string): Shape[] => [
  { d: `${CALOTA} ${mandibula} Z`, fill: 'piel', pieza: 'craneo' },
];

/** Cuatro mandibulas bajo la misma calota: redonda, cuadrada, alargada y de pomulos. */
const CABEZAS: Shape[][] = [
  craneo('Q 17 -7 0 -7 Q -17 -7 -17 -26'),
  craneo('L 17 -14 Q 17 -7 10 -7 L -10 -7 Q -17 -7 -17 -14'),
  craneo('Q 16.5 -12 9 -6 Q 4 -3 0 -3 Q -4 -3 -9 -6 Q -16.5 -12 -17 -26'),
  craneo('Q 21.5 -19 14 -12 Q 7 -6 0 -6 Q -7 -6 -14 -12 Q -21.5 -19 -17 -26'),
];

/**
 * Rasgos. Linea de cejas en y=-28, ojos en -24, nariz en -19, boca en -13: la
 * cara ocupa la franja de -30 a -10, que cabe en las cuatro mandibulas.
 */
/**
 * El brillo de las pupilas abiertas: igual en todas las pieles, y del mismo lado
 * en los dos ojos (la luz viene de un sitio), asi que no va por `parDeOjos`, que
 * lo pondria en espejo. Es lo que deja ver los ojos en las pieles oscuras, donde
 * la tinta no pasa de 2,5:1. Nunca se pone luz alrededor de un rasgo
 * (ARTE-Y-TOKENS.md §1.5).
 */
function brillosDePupila(y: number, r: number): Shape[] {
  return [-7.9, 6.1].map((x) => ({
    d: circulo(x, y, r),
    fill: 'trapo',
    stroke: false,
    pieza: 'brillo',
  }));
}

const OJOS: Shape[] = [
  { d: circulo(-7, -24, 2.4), fill: 'oscuro', stroke: false, pieza: 'pupila' },
  { d: circulo(7, -24, 2.4), fill: 'oscuro', stroke: false, pieza: 'pupila' },
  ...brillosDePupila(-24.9, 0.7),
];

/** El ojo izquierdo dibujado una vez y el derecho por espejo. Sin arcos (ver `scalePath`). */
const parDeOjos = (izquierdo: Shape[]): Shape[] => [
  ...izquierdo,
  ...izquierdo.map((s) => ({ ...s, d: scalePath(s.d, -1) })),
];

/**
 * Lo que pone cara a cada momento del combate. Los ojos y la boca son lo unico
 * que cambia: cejas, barba y marcas son del personaje y se quedan, asi que con
 * cualquier gesto se le sigue reconociendo.
 *
 * Todo es trazo grueso o mancha llena, como el resto de la cara: en el lienzo la
 * cabeza mide unos 25 px en un movil y un detalle fino no se ve.
 */
export type Expresion =
  'neutral' | 'parpadeo' | 'dolor' | 'alegria' | 'derrotado' | 'esfuerzo' | 'socarrona';

export const EXPRESIONES: readonly Expresion[] = [
  'neutral',
  'parpadeo',
  'dolor',
  'alegria',
  'derrotado',
  'esfuerzo',
  'socarrona',
];

/** Parpado caido, curvado hacia abajo: relajado, no apretado. */
const OJOS_CERRADOS = parDeOjos([
  { d: 'M -9.8 -23.8 Q -7 -21.6 -4.2 -23.8', fill: 'oscuro', trazo: 2.4 },
]);

/**
 * `> <`: el golpe entra y se aprietan. Las puntas miran al centro. Son los
 * UNICOS ojos apretados: si el esfuerzo tambien entornaba, a 25 px atacante y
 * victima se confundian.
 */
const OJOS_APRETADOS = parDeOjos([
  { d: 'M -9.6 -26.8 L -4.6 -24 L -9.6 -21.2', fill: 'oscuro', trazo: 2.4 },
]);

/** `^ ^`: la risa entera. Curvan al reves que el parpadeo, asi no se confunden. */
const OJOS_RISUENOS = parDeOjos([
  { d: 'M -9.8 -23 Q -7 -26.8 -4.2 -23', fill: 'oscuro', trazo: 2.4 },
]);

/**
 * `x x`: fuera de combate. Algo mas grandes y gruesos que los otros ojos: en el
 * movil, a 2.3 de trazo, la X se quedaba en un punto y la cara no decia nada.
 */
const OJOS_EN_X = parDeOjos([
  { d: 'M -10.2 -27.2 L -3.8 -20.8 M -3.8 -27.2 L -10.2 -20.8', fill: 'oscuro', trazo: 3 },
]);

/** Medio cerrados por arriba: la mirada de suficiencia del que se ha librado. */
const OJOS_DE_VUELTA = [
  ...parDeOjos([
    {
      d: 'M -9.2 -24.6 L -4.8 -24.6 Q -4.8 -21.6 -7 -21.6 Q -9.2 -21.6 -9.2 -24.6 Z',
      fill: 'oscuro',
      stroke: false,
      pieza: 'pupila',
    },
    { d: 'M -10 -24.6 L -4 -24.6', fill: 'oscuro', trazo: 2.4 },
  ]),
  // El brillo, como en `OJOS` pero mas chico y bajo el parpado.
  ...brillosDePupila(-22.6, 0.55),
];

/** Una ceja, del personaje o del gesto. */
const ceja = (d: string, trazo = 2.4): Shape => ({ d, fill: 'oscuro', trazo, pieza: 'ceja' });

/**
 * Cejas en V, mas cerradas que cualquiera de las del personaje: el esfuerzo se
 * dice con ellas y con los dientes, y los ojos se quedan abiertos. La punta de
 * dentro no baja de -28.8: mas abajo se fundia con la correa del parche, que
 * cruza por -25.5 en ese punto.
 */
const CEJAS_EN_V = parDeOjos([ceja('M -10.8 -33.2 L -4.2 -28.8', 3)]);

/**
 * La ceja del lado del rival, enarcada: la suficiencia se dice con ella. Sin
 * ella la socarrona dependia de la media sonrisa, y con bigote no se veia y el
 * peleon parecia dormido. Va en el ojo derecho, el que el parche no tapa.
 */
const CEJA_ENARCADA: Shape[] = [
  // Mas baja y corta que al principio: en guardia la cola se fundia con el
  // nacimiento del pelo y la ceja parecia un mechon.
  ceja('M 3.8 -29 Q 7 -33 10.4 -30', 2.6),
];

/*
 * Las bocas abiertas van sin contorno: con el trazo de 3 sumaban tanta mancha
 * bajo la nariz que en las caras lampinas parecian una perilla.
 */

/** `:D`, con la fila de dientes de arriba y la lengua. */
const BOCA_RISA: Shape[] = [
  { d: 'M -8 -16 L 8 -16 Q 8 -5.5 0 -5.5 Q -8 -5.5 -8 -16 Z', fill: 'oscuro', stroke: false },
  {
    d: 'M -6.4 -15 L 6.4 -15 L 6.1 -13 L -6.1 -13 Z',
    fill: 'trapo',
    stroke: false,
    pieza: 'dientes',
  },
  { d: 'M -4.6 -6.8 Q 0 -10.8 4.6 -6.8 Q 0 -6.2 -4.6 -6.8 Z', fill: 'lengua', stroke: false },
];

/** Abierta y mas ancha abajo: el quejido, con dientes arriba y lengua. */
const BOCA_QUEJIDO: Shape[] = [
  { d: 'M -4.4 -16 L 4.4 -16 L 7.8 -8.2 L -7.8 -8.2 Z', fill: 'oscuro', stroke: false },
  {
    d: 'M -3.6 -15 L 3.6 -15 L 4.3 -13.2 L -4.3 -13.2 Z',
    fill: 'trapo',
    stroke: false,
    pieza: 'dientes',
  },
  { d: 'M -5.6 -9 Q 0 -12.2 5.6 -9 Z', fill: 'lengua', stroke: false },
];

/** Linea temblona: KO. */
const BOCA_ONDA: Shape[] = [
  { d: 'M -5.5 -12 Q -2.75 -14.6 0 -12 Q 2.75 -9.4 5.5 -12', fill: 'oscuro', trazo: 2.4 },
];

/**
 * Dientes apretados en una mueca torcida, mas alta hacia el rival (+x). Era un
 * rectangulo recto con la franja clara dentro, y a tamano de juego se leia como
 * un rectangulo blanco, no como dientes: torcida, dice el esfuerzo.
 */
const BOCA_DIENTES: Shape[] = [
  { d: 'M -6.4 -12 L 6.4 -14.2 L 6 -11.4 L -6 -10 Z', fill: 'oscuro', stroke: false },
  {
    d: 'M -4.4 -11.9 L 4.6 -13.4 L 4.5 -12.2 L -4.3 -10.8 Z',
    fill: 'trapo',
    stroke: false,
    pieza: 'dientes',
  },
  { d: 'M -6.4 -12 L 6.4 -14.2 L 6 -11.4 L -6 -10 Z', fill: 'oscuro', trazo: 1.5 },
];

/**
 * Media sonrisa hacia el rival (+x), con el hoyuelo en la punta: el que esquiva
 * no se asusta, se rie del que ha fallado.
 */
const BOCA_DE_LADO: Shape[] = [
  { d: 'M -5 -12 Q 1 -10.4 5.6 -14.6', fill: 'oscuro', trazo: 2.6 },
  { d: 'M 4.6 -15.8 L 6.8 -13.6', fill: 'oscuro', trazo: 2.2 },
];

/**
 * Piel bajo el ojo derecho para las marcas que lo cruzan (el chirlo): sin ella,
 * la cicatriz se enredaba con la `x`, el `<` o el anillo y no se leia ninguno.
 */
const CLARO_DEL_OJO: Shape[] = [{ d: circulo(7, -24, 3.4), fill: 'piel', stroke: false }];

/**
 * El claro de la luchadora, mas grande: sus pestanas salen del ojo y el chirlo
 * se cruzaba con ellas. Sin arcos, para que `scalePath` lo pueda espejar.
 */
const CLARO_DEL_OJO_MUJER: Shape[] = [
  {
    d: 'M 2.6 -24 Q 2.6 -30.6 8 -30.6 Q 13.4 -30.6 13.4 -24.5 Q 13.4 -20.6 8 -20.6 Q 2.6 -20.6 2.6 -24 Z',
    fill: 'piel',
    stroke: false,
  },
];

/** Una pestana: trazo fino, mas que el de los ojos, para que no pese. */
const pestana = (d: string): Shape => ({ d, fill: 'oscuro', trazo: 1.3, pieza: 'pestana' });

/** Parpado de arriba con dos pestanas hacia fuera: el ojo abierto de la luchadora. */
const PESTANAS_ABIERTAS = parDeOjos([
  {
    d: 'M -10.6 -24.6 Q -9.6 -27.6 -6 -27.2 Q -4.4 -26.9 -3.6 -25.6',
    fill: 'oscuro',
    trazo: 1.6,
    pieza: 'pestana',
  },
  pestana('M -10.3 -26 L -12.4 -27.4'),
  // Acortada (el spec la llevaba a -10.4 -29.2) para no tocar la ceja subida.
  pestana('M -9 -27.3 L -10.1 -28.6'),
]);

/**
 * Las pestanas de cada gesto, siempre por fuera del ojo. En `> <` y `x x` no
 * van: salian como brotes en las puntas.
 */
const PESTANAS: Record<Expresion, Shape[]> = {
  neutral: PESTANAS_ABIERTAS,
  esfuerzo: PESTANAS_ABIERTAS,
  // Con el ojo cerrado cuelgan.
  parpadeo: parDeOjos([pestana('M -9.4 -23.1 L -11.3 -21.5'), pestana('M -8 -22.4 L -9 -20.3')]),
  alegria: parDeOjos([pestana('M -9.5 -23.8 L -11.6 -25'), pestana('M -8.6 -25.1 L -10 -27')]),
  // Del parpado entornado.
  socarrona: parDeOjos([pestana('M -9.8 -24.8 L -11.8 -26'), pestana('M -8.6 -25 L -9.6 -27')]),
  dolor: [],
  derrotado: [],
};

/**
 * Nariz: solo la linea de abajo, como las cejas y la boca. Rellena y con
 * contorno se comia la cara y se leia como un hocico.
 */
const NARIZ: Shape[] = [
  { d: 'M -2.5 -18.5 Q 0 -16.5 2.5 -18.5', fill: 'oscuro', trazo: 2.2, pieza: 'nariz' },
];

/** Cuatro cejas: recta, caida, arqueada y partida por cicatriz. */
const CEJAS: Shape[][] = [
  [ceja('M -10.5 -28.5 L -4 -28.5'), ceja('M 10.5 -28.5 L 4 -28.5')],
  [ceja('M -10.5 -30.5 L -4 -27.5'), ceja('M 10.5 -30.5 L 4 -27.5')],
  [ceja('M -10.5 -27.5 Q -7.25 -32 -4 -27.5'), ceja('M 10.5 -27.5 Q 7.25 -32 4 -27.5')],
  [ceja('M -10.5 -28.5 L -8 -28.5 M -6.5 -29.5 L -4 -29.5'), ceja('M 10.5 -28.5 L 4 -28.5')],
];

/** El hueco del diente que falta: una mancha de tinta sobre la fila de dientes. */
const hueco = (d: string): Shape => ({ d, fill: 'oscuro', stroke: false, pieza: 'hueco' });

/**
 * La mellada: una sonrisa abierta y torcida, mas alta hacia el rival como la
 * mueca del esfuerzo, con la fila de dientes de arriba, el hueco de uno a un lado
 * y la lengua. Era un bloque negro con un diente, que se leia como una caja (o
 * como perilla en una luchadora, que tenia una media luna aparte, demasiado fina
 * junto a los brazos). El hueco va a un lado y no en medio: en medio parecian dos
 * paletas separadas, no un diente que falta.
 *
 * Es la media sonrisa del mellado (socarrona), no su boca de reposo: en reposo
 * la boca va cerrada, y una abierta entre las lineas de las demas no casaba.
 * Contorno a 1,8, y la mueca del esfuerzo a 1,5: con el trazo de los ojos (2,4)
 * se comian los dientes y el hueco.
 */
const BOCA_MELLADA: Shape[] = [
  {
    d: 'M -6 -13.2 L 6.6 -15.4 Q 6.6 -8.6 0.6 -8.6 Q -5.4 -8.8 -6 -13.2 Z',
    fill: 'oscuro',
    stroke: false,
  },
  {
    d: 'M -5 -13 L 5.6 -14.8 L 5.5 -12.2 L -4.9 -10.6 Z',
    fill: 'trapo',
    stroke: false,
    pieza: 'dientes',
  },
  hueco('M 2.7 -14.4 L 4.3 -14.7 L 4.2 -11.8 L 2.7 -11.6 Z'),
  {
    d: 'M -2.6 -9.4 Q 1.4 -12.2 5 -10.4 Q 3 -8.9 0.6 -8.9 Q -1.4 -8.9 -2.6 -9.4 Z',
    fill: 'lengua',
    stroke: false,
  },
  {
    d: 'M -6 -13.2 L 6.6 -15.4 Q 6.6 -8.6 0.6 -8.6 Q -5.4 -8.8 -6 -13.2 Z',
    fill: 'oscuro',
    trazo: 1.8,
  },
];

/**
 * El hueco de la mellada en las bocas de los gestos que ensenan dientes, del
 * mismo lado que en la suya y dentro de cada fila: el mellado se le reconoce al
 * reirse, al quejarse y al pegar, como se le reconocen la barba o el chirlo.
 */
const HUECO_EN: ReadonlyMap<Shape[], Shape> = new Map([
  [BOCA_RISA, hueco('M 2.7 -15 L 4.3 -15 L 4.2 -13 L 2.7 -13 Z')],
  [BOCA_QUEJIDO, hueco('M 1.6 -15 L 2.8 -15 L 2.9 -13.2 L 1.6 -13.2 Z')],
  [BOCA_DIENTES, hueco('M 2.2 -13.1 L 3.4 -13.3 L 3.4 -11.9 L 2.2 -11.7 Z')],
]);

/**
 * La boca de un gesto, con el hueco tras los dientes si el peleon es mellado.
 * Siempre la misma lista para la misma boca: `encajarBoca` guarda por lista.
 */
const MELLADAS = new Map<Shape[], Shape[]>();
function mellar(boca: Shape[], mellado: boolean): Shape[] {
  const suHueco = HUECO_EN.get(boca);
  if (!mellado || suHueco === undefined) return boca;
  const hecha = MELLADAS.get(boca);
  if (hecha !== undefined) return hecha;
  const dientes = boca.findIndex((s) => s.pieza === 'dientes');
  const con = [...boca.slice(0, dientes + 1), suHueco, ...boca.slice(dientes + 1)];
  MELLADAS.set(boca, con);
  return con;
}

/** Cuatro bocas: sonrisa, torcida, apretada y mellada. Las mismas en las luchadoras. */
const BOCA_SONRISA: Shape[] = [{ d: 'M -5 -13 Q 0 -9.5 5 -13', fill: 'oscuro', trazo: 2.4 }];
const BOCAS: Shape[][] = [
  BOCA_SONRISA,
  [{ d: 'M -5 -12 Q 0 -10.5 5 -15', fill: 'oscuro', trazo: 2.4 }],
  [{ d: 'M -5.5 -12.5 L 5.5 -12.5', fill: 'oscuro', trazo: 2.4 }],
  BOCA_MELLADA,
];

/**
 * Seis barbas. La primera es no llevar. Las que tapan la mandibula son algo
 * mas anchas que la mas ancha de las cuatro, para cubrirlas todas sin que
 * asome una esquina de la cuadrada.
 */
/**
 * El bigote. En los gestos de boca abierta va tambien encima de la boca, como
 * uno de verdad que tapa los dientes de arriba: debajo, la boca lo partia en dos.
 */
const BIGOTE: Shape[] = [
  { d: 'M -8.5 -15 Q 0 -19 8.5 -15 Q 5 -13 0 -14.5 Q -5 -13 -8.5 -15 Z', fill: 'pelo' },
];

const BARBAS: Shape[][] = [
  [],
  [{ d: 'M -3 -10 L 3 -10 L 2.5 -1 Q 0 2 -2.5 -1 Z', fill: 'pelo' }],
  BIGOTE,
  [
    // Sin contorno y pegadas al borde de dentro de la cara: con trazo propio
    // parecian unos auriculares.
    { d: 'M -16 -31 L -12 -31 L -12.5 -15.5 Q -14.5 -17 -16 -20 Z', fill: 'pelo', stroke: false },
    { d: 'M 16 -31 L 12 -31 L 12.5 -15.5 Q 14.5 -17 16 -20 Z', fill: 'pelo', stroke: false },
  ],
  [
    {
      d: 'M -18 -22 L -18 -12 Q -17 -1 0 -1 Q 17 -1 18 -12 L 18 -22 Q 12 -9.5 0 -9.5 Q -12 -9.5 -18 -22 Z',
      fill: 'pelo',
    },
  ],
  [
    {
      d: 'M -18.5 -24 L -18.5 -11 Q -18 5 0 8 Q 18 5 18.5 -11 L 18.5 -24 Q 12 -10 0 -10 Q -12 -10 -18.5 -24 Z',
      fill: 'pelo',
    },
  ],
];

/**
 * Seis marcas, tres vacias: si la mitad no lleva, deja de ser una marca.
 *
 * Cada marca dice en que capa va. Lo que esta EN la piel (el chirlo) se pinta
 * antes que el pelo, asi el nacimiento de cada peinado lo corta por donde toca
 * y nunca queda encima del pelo. Lo que se LLEVA PUESTO (parche, venda) va
 * despues de los ojos, para tapar el ojo y pasar por encima del pelo.
 */
const MARCAS: { enLaPiel: Shape[]; puesta: Shape[] }[] = [
  { enLaPiel: [], puesta: [] },
  { enLaPiel: [], puesta: [] },
  { enLaPiel: [], puesta: [] },
  { enLaPiel: [{ d: 'M 10 -34 L 5.5 -17', fill: 'oscuro', trazo: 2.6 }], puesta: [] },
  {
    enLaPiel: [],
    // La amarra sale del parche hacia su oreja y, por arriba, cruza la frente en
    // diagonal hasta la coronilla. Recta de lado a lado pasaba por el ojo sano.
    puesta: [
      {
        d: 'M -18 -27 L -9 -25.5 M -6 -27.5 L 3.5 -41.5',
        fill: 'oscuro',
        trazo: 2.6,
        pieza: 'amarra',
      },
      { d: circulo(-7, -24, 5), fill: 'oscuro', pieza: 'parche' },
    ],
  },
  {
    enLaPiel: [],
    // Una diadema de tela sobre el pelo, por encima de la frente. Cruzando la
    // frente tapaba las cejas (tambien la V del esfuerzo y la enarcada), y entre
    // las cejas y la coronilla no cabe una venda con su trazo: estrecha, el
    // contorno se comia la tela y quedaba un arco negro.
    puesta: [
      {
        d: 'M -17.6 -33 Q -17 -45 0 -45.5 Q 17 -45 17.6 -33 L 15.5 -35.5 Q 14 -40.5 0 -41 Q -14 -40.5 -15.5 -35.5 Z',
        fill: 'trapo',
      },
    ],
  },
];

/**
 * Un peinado en tres capas:
 *
 * - `detras`: lo que cae por detras del craneo (melena, coleta). Se pinta
 *   antes que la cabeza, asi enmarca la cara en vez de taparla.
 * - `encima`: lo que va sobre la calota.
 * - `bajoSombrero`: lo que se ve de `encima` si la cabeza lleva sombrero
 *   (patillas, laterales). Lo de `detras` se ve siempre.
 *
 * Todo se dibuja contra la `CALOTA` comun.
 */
export interface Peinado {
  detras: Shape[];
  encima: Shape[];
  bajoSombrero: Shape[];
}

/** Seis pelos: rapado, grenas, cresta, melena, entradas con coleta y calvo con corona. */
const PELOS: Peinado[] = [
  {
    detras: [],
    encima: [
      {
        d: 'M -18 -26 Q -18.5 -43.5 0 -43.5 Q 18.5 -43.5 18 -26 L 16 -27.5 Q 15 -35 0 -35 Q -15 -35 -16 -27.5 Z',
        fill: 'pelo',
      },
    ],
    bajoSombrero: [],
  },
  {
    detras: [],
    encima: [
      {
        d: 'M -19 -22 Q -20 -44.5 0 -44.5 Q 20 -44.5 19 -22 Q 17 -28 14.5 -26 Q 13 -38 9 -35.5 Q 5 -40 1 -36 Q -3 -40 -7 -35.5 Q -11 -38.5 -14 -27 Q -16.5 -29 -19 -22 Z',
        fill: 'pelo',
      },
    ],
    bajoSombrero: [
      { d: 'M -19 -22 L -19 -32 L -15 -32 L -14 -27 Q -16.5 -29 -19 -22 Z', fill: 'pelo' },
      { d: 'M 19 -22 L 19 -32 L 15 -32 L 14.5 -26 Q 17 -28 19 -22 Z', fill: 'pelo' },
    ],
  },
  {
    detras: [],
    encima: [
      { d: 'M -4.5 -42 L 4.5 -42 L 3.5 -34 L -3.5 -34 Z', fill: 'pelo' },
      { d: 'M -5 -41 Q -9 -51 0 -55 Q 9 -51 5 -41 Q 0 -43 -5 -41 Z', fill: 'pelo' },
    ],
    bajoSombrero: [],
  },
  {
    detras: [
      {
        d: 'M -20 -26 Q -21 -45.5 0 -45.5 Q 21 -45.5 20 -26 L 22 -1 Q 16 1 13.5 -6 L -13.5 -6 Q -16 1 -22 -1 Z',
        fill: 'pelo',
      },
    ],
    encima: [
      {
        d: 'M -18.5 -25 Q -19 -44.5 0 -44.5 Q 19 -44.5 18.5 -25 Q 16 -36 2 -36.5 L 0 -34 L -2 -36.5 Q -16 -36 -18.5 -25 Z',
        fill: 'pelo',
      },
    ],
    bajoSombrero: [],
  },
  {
    detras: [{ d: 'M 13 -37 Q 29 -38 27 -21 Q 26 -14 22 -11 Q 21 -21 14 -28 Z', fill: 'pelo' }],
    encima: [
      {
        d: 'M -18 -29 Q -17.5 -43.5 0 -43.5 Q 17.5 -43.5 18 -29 Q 13.5 -35 9.5 -34 Q 7 -39.5 0 -39.5 Q -7 -39.5 -9.5 -34 Q -13.5 -35 -18 -29 Z',
        fill: 'pelo',
      },
    ],
    bajoSombrero: [],
  },
  {
    detras: [],
    encima: [
      { d: 'M -18.5 -22 Q -19.5 -32 -16 -35.5 Q -15 -28 -12.5 -24 Z', fill: 'pelo' },
      { d: 'M 18.5 -22 Q 19.5 -32 16 -35.5 Q 15 -28 12.5 -24 Z', fill: 'pelo' },
    ],
    bajoSombrero: [
      { d: 'M -18.5 -22 Q -19.5 -32 -16 -35.5 Q -15 -28 -12.5 -24 Z', fill: 'pelo' },
      { d: 'M 18.5 -22 Q 19.5 -32 16 -35.5 Q 15 -28 12.5 -24 Z', fill: 'pelo' },
    ],
  },
];

// --- Peinados de luchadora ---

/** Casquete con raya: el pelo baja en pico a la frente, un poco descentrado. */
const CAP_RAYA =
  'M -18.5 -25 Q -19 -44.5 0 -44.5 Q 19 -44.5 18.5 -25 Q 15 -35 3 -37 L 0 -34.5 Q -8 -37.5 -18.5 -25 Z';
/** Casquete peinado hacia atras: frente despejada, para el monio y la coleta alta. */
const CAP_ATRAS =
  'M -18.5 -26 Q -19 -44.5 0 -44.5 Q 19 -44.5 18.5 -26 Q 15 -36 0 -37 Q -15 -36 -18.5 -26 Z';

/**
 * Lo que asoma de cada casquete bajo el ala: las sienes, de la linea del
 * sombrero (un punto por encima, para que el ala las monte) hasta donde acaba
 * el casquete. Cortadas a mano siguiendo las curvas de arriba.
 */
const SIENES_RAYA: Shape[] = [
  { d: 'M -18.5 -25 Q -18.45 -28.6 -17.9 -32 L -11.5 -32 Q -15.5 -29 -18.5 -25 Z', fill: 'pelo' },
  { d: 'M 18.5 -25 Q 18.45 -28.6 17.9 -32 L 14.7 -32 Q 16.6 -28.6 18.5 -25 Z', fill: 'pelo' },
];
const SIENES_ATRAS: Shape[] = [
  { d: 'M -18.5 -26 Q -18.45 -29.2 -17.9 -32 L -14.6 -32 Q -17.3 -29.5 -18.5 -26 Z', fill: 'pelo' },
  { d: 'M 18.5 -26 Q 18.45 -29.2 17.9 -32 L 14.6 -32 Q 17.3 -29.5 18.5 -26 Z', fill: 'pelo' },
];

/** Goma de pelo: un rectangulo de alto 2,8 centrado en (x, y), del color de la faja. */
const goma = (x: number, y: number, ancho: number): Shape => ({
  d: `M ${x - ancho / 2} ${y - 1.4} L ${x + ancho / 2} ${y - 1.4} L ${x + ancho / 2} ${y + 1.4} L ${x - ancho / 2} ${y + 1.4} Z`,
  fill: 'ropa2',
});

const COLETA_IZQ = 'M -16 -35 Q -33 -36 -32 -18 Q -31 -8 -26 -4 Q -27 -20 -16 -27 Z';

/** La trenza, de la nuca al pecho, por delante del hombro. */
const TRENZA: Shape[] = [
  { d: circulo(-15, -3, 4.6), fill: 'pelo' },
  { d: circulo(-14.5, 5, 4.4), fill: 'pelo' },
  { d: circulo(-14, 12.5, 4), fill: 'pelo' },
  goma(-14, 17.5, 3),
  { d: 'M -16.5 19 L -11.5 19 L -10.5 24 L -14 22.5 L -17.5 24 Z', fill: 'pelo' },
];

/**
 * Seis peinados de luchadora, uno por valor de `hair`: monio, trenza, coletas,
 * melena con flequillo, media melena y coleta alta. Mismas tres capas y la
 * misma `CALOTA` que los de hombre.
 */
const PELOS_MUJER: Peinado[] = [
  {
    // El monio va en `encima` y no en `detras` para que un sombrero lo tape. El
    // casquete despues, que cubre la base del monio.
    detras: [],
    encima: [
      { d: circulo(0, -49, 7.5), fill: 'pelo', pieza: 'monio' },
      goma(0, -42.5, 4.5),
      { d: CAP_ATRAS, fill: 'pelo' },
    ],
    bajoSombrero: SIENES_ATRAS,
  },
  {
    // Por el lado -x porque en +x la tapa el brazo de delante.
    detras: [
      {
        d: 'M -10 -38 Q -22 -34 -21 -22 Q -20 -12 -16 -6 L -11 -8 Q -15 -16 -14 -26 Z',
        fill: 'pelo',
      },
    ],
    encima: [{ d: CAP_RAYA, fill: 'pelo' }, ...TRENZA],
    bajoSombrero: [...SIENES_RAYA, ...TRENZA],
  },
  {
    detras: [
      { d: COLETA_IZQ, fill: 'pelo' },
      { d: scalePath(COLETA_IZQ, -1), fill: 'pelo' },
      goma(-18.5, -31, 2.5),
      goma(18.5, -31, 2.5),
    ],
    encima: [{ d: CAP_RAYA, fill: 'pelo' }],
    bajoSombrero: SIENES_RAYA,
  },
  {
    detras: [
      {
        d: 'M -20.5 -26 Q -21.5 -46 0 -46 Q 21.5 -46 20.5 -26 L 23 8 Q 18 11 14 4 L 13 -5 L -13 -5 L -14 4 Q -18 11 -23 8 Z',
        fill: 'pelo',
      },
    ],
    // El flequillo acaba en -35 para no tapar la ceja subida ni la V del esfuerzo.
    encima: [
      {
        d: 'M -18.5 -25 Q -19 -44.5 0 -44.5 Q 19 -44.5 18.5 -25 L 16 -35 L -16 -35 Z',
        fill: 'pelo',
      },
    ],
    // Bajo el ala el flequillo desaparece: solo quedan las puntas de las sienes.
    bajoSombrero: [
      { d: 'M -18.5 -25 Q -18.45 -28.6 -17.9 -32 L -16.3 -32 Z', fill: 'pelo' },
      { d: 'M 18.5 -25 Q 18.45 -28.6 17.9 -32 L 16.3 -32 Z', fill: 'pelo' },
    ],
  },
  {
    detras: [
      {
        d: 'M -21 -26 Q -21.5 -46 0 -46 Q 21.5 -46 21 -26 L 21.5 -12 Q 21.5 -5 14.5 -6.5 Q 17 -14 14 -21 L -14 -21 Q -17 -14 -14.5 -6.5 Q -21.5 -5 -21.5 -12 Z',
        fill: 'pelo',
      },
    ],
    encima: [
      {
        // El mechon cruzado pasa por encima de las cejas (de luchadora, mas
        // altas): por -32 caia sobre ellas y se las comia.
        d: 'M -18.5 -24 Q -19 -44.5 0 -44.5 Q 19 -44.5 18.5 -26 Q 13 -39 -2 -36 Q -14 -38 -18.5 -24 Z',
        fill: 'pelo',
      },
    ],
    // Bajo el ala asoman las puntas del mechon en las dos sienes: los trozos del
    // flequillo que quedan bajo -32.
    bajoSombrero: [
      { d: 'M -14.29 -32 Q -16.88 -29.03 -18.5 -24 Q -18.45 -28.6 -17.8 -32 Z', fill: 'pelo' },
      {
        d: 'M 18.5 -26 Q 16.97 -29.62 14.7 -32 L 18 -32 Q 18.45 -29.2 18.5 -26 Z',
        fill: 'pelo',
      },
    ],
  },
  {
    detras: [
      { d: 'M 4 -44 Q 24 -54 31 -38 Q 35 -26 28 -14 Q 27 -30 14 -38 Z', fill: 'pelo' },
      goma(9, -42, 3),
    ],
    encima: [{ d: CAP_ATRAS, fill: 'pelo' }],
    bajoSombrero: SIENES_ATRAS,
  },
];

/**
 * El hueco de un sombrero: todo lo que vaya por encima de y=-31 y dentro de
 * ±21 lo puede tapar. Un sombrero nuevo se dibuja contra la `CALOTA` con el
 * ala en esa linea, y el pelo pasa a pintar `bajoSombrero` en vez de `encima`.
 */
export const LINEA_DEL_SOMBRERO = -31;

/** Los rasgos de la cabeza que salen de la apariencia. */
export interface Rasgos {
  head: number;
  hair: number;
  beard: number;
  brow: number;
  mouth: number;
  mark: number;
  /** Ausente es hombre: los peleones de antes no lo tienen guardado. */
  gender?: Gender;
}

/**
 * Monta la cabeza en su orden de pintado. Con `sombrero`, el pelo pinta solo
 * lo que asoma bajo el ala y el sombrero va encima de todo menos de la marca
 * (una venda o un parche se llevan por debajo... salvo que el ala los tape).
 */
export function montarCabeza(
  r: Rasgos,
  sombrero?: Shape[],
  expresion: Expresion = 'neutral',
): Shape[] {
  const capas = cabezaPorCapas(r, sombrero);
  return [...capas.debajo, ...capas.caras[expresion], ...capas.encima];
}

/**
 * La cabeza partida en tres para poder cambiarle la cara sin rehacerla: el rig
 * de Pixi monta todas las caras de antemano y solo enciende una.
 */
export interface CabezaPorCapas {
  /** Del cuello al pelo. */
  debajo: Shape[];
  /** Cejas (en las que las llevan), ojos y boca de cada expresion. */
  caras: Record<Expresion, Shape[]>;
  /** Lo que se lleva puesto: tapa la cara, sea cual sea. */
  encima: Shape[];
}

export function cabezaPorCapas(r: Rasgos, sombrero?: Shape[], giro = 0): CabezaPorCapas {
  const mujer = r.gender === 'female';
  const g = giroDeCabeza(giro);
  const pelo = pickFrom(mujer ? PELOS_MUJER : PELOS, r.hair);
  const marca = pickFrom(MARCAS, r.mark);
  const cabeza = g.mandibula(pickFrom(CABEZAS, r.head));
  // Una luchadora no lleva barba aunque la apariencia guarde una.
  const barba = mujer ? [] : pickFrom(BARBAS, r.beard);
  const bigote = barba === BIGOTE ? g.cara(BIGOTE) : [];
  const suya = pickFrom(BOCAS, r.mouth);
  const mellado = suya === BOCA_MELLADA;
  // El mellado tiene la boca cerrada (la sonrisa) en reposo; la mellada es su
  // media sonrisa, y el hueco sale en los gestos que ensenan dientes.
  const enReposo = mellado ? BOCA_SONRISA : suya;
  // Cada boca, ya con su hueco si es mellado, encajada sobre esta barbilla.
  // Cada boca, ya con su hueco si es mellado, encajada sobre esta barbilla. Si
  // va abierta (lleva algo relleno), el bigote encima.
  const enLaCara = (formas: Shape[]): Shape[] => {
    const encajada = encajarBoca(formas, cabeza, giro, g);
    const abierta = encajada.some((s) => s.trazo === undefined);
    return abierta && bigote.length > 0 ? [...encajada, ...bigote] : encajada;
  };
  const boca = enLaCara(enReposo);
  // Las cejas de la luchadora van 1,5 mas altas, para dejar sitio a las
  // pestanas. Las del gesto (V, enarcada) no se mueven.
  const cejas = pickFrom(CEJAS, r.brow).map((s) =>
    mujer ? { ...s, d: desplaza(s.d, 0, -1.5) } : s,
  );
  const claro = marca.enLaPiel.length === 0 ? [] : mujer ? CLARO_DEL_OJO_MUJER : CLARO_DEL_OJO;
  const pestanas = (e: Expresion): Shape[] => (mujer ? PESTANAS[e] : []);
  const capas: CabezaPorCapas = {
    debajo: [
      ...g.cuello(CUELLO),
      ...g.detras(pelo.detras),
      ...(g.orejaEncima ? [] : g.orejas(OREJAS)),
      ...cabeza,
      ...(g.orejaEncima ? g.orejas(OREJAS) : []),
      // La barba antes que el pelo para que las patillas queden bajo la melena.
      ...g.cara(barba),
      ...g.nariz(cabeza),
      ...g.cara(marca.enLaPiel),
      // El pelo de encima cubre la calota: gira con la cara (las sienes, el
      // flequillo) y su contorno, que es el de la calota, no se mueve.
      ...g.cara(sombrero === undefined ? pelo.encima : pelo.bajoSombrero),
    ],
    // Con el gesto tranquilo la boca es la suya; los demas la cambian.
    //
    // Las cejas van con la cara y no con la cabeza porque algunos gestos no las
    // llevan: en `> <`, `x x` y `^ ^` los ojos ya lo dicen todo, y las cejas del
    // personaje les llevaban la contraria (con las caidas, el ganador sonreia
    // con cara de enfado). El esfuerzo cambia las suyas por unas en V.
    caras: {
      // Las pestanas, despues de los ojos.
      neutral: [...claro, ...cejas, ...OJOS, ...pestanas('neutral'), ...boca],
      parpadeo: [...claro, ...cejas, ...OJOS_CERRADOS, ...pestanas('parpadeo'), ...boca],
      dolor: [
        ...claro,
        ...OJOS_APRETADOS,
        ...pestanas('dolor'),
        ...enLaCara(mellar(BOCA_QUEJIDO, mellado)),
      ],
      alegria: [
        ...claro,
        ...OJOS_RISUENOS,
        ...pestanas('alegria'),
        ...enLaCara(mellar(BOCA_RISA, mellado)),
      ],
      derrotado: [...claro, ...OJOS_EN_X, ...pestanas('derrotado'), ...enLaCara(BOCA_ONDA)],
      esfuerzo: [
        ...claro,
        ...CEJAS_EN_V,
        ...OJOS,
        ...pestanas('esfuerzo'),
        ...enLaCara(mellar(BOCA_DIENTES, mellado)),
      ],
      // La ceja izquierda es la suya; la derecha, enarcada.
      socarrona: [
        ...claro,
        ...cejas.slice(0, 1),
        ...CEJA_ENARCADA,
        ...OJOS_DE_VUELTA,
        ...pestanas('socarrona'),
        ...enLaCara(mellado ? BOCA_MELLADA : BOCA_DE_LADO),
      ],
    },
    // Tras los ojos, para que el parche tape el ojo y no al reves.
    encima: [...g.cara(marca.puesta), ...(sombrero ?? [])],
  };
  if (giro === 0) return capas;
  const caras = Object.fromEntries(
    Object.entries(capas.caras).map(([e, formas]) => [e, g.rasgos(formas)]),
  ) as Record<Expresion, Shape[]>;
  return { ...capas, caras };
}

/**
 * La calota, para girar la cara sobre ella: una bola de este radio con el
 * centro a esta altura. Por debajo del centro, la cara es un cilindro del
 * mismo radio.
 */
const RADIO_CARA = 17;
const Y_CENTRO_CARA = -26;
/** La base del cuello en el torso (el `head` del rig). */
const Y_CUELLO = -28;
/** Lo que mide el cuello hasta perderse bajo la mandibula. */
const ALTO_CUELLO = 12;

/**
 * La cabeza sigue al torso cuando gira (ver `torsoGirado`). La cara se corre
 * sobre la calota lo mismo que el escote sobre el pecho, asi la nariz y la
 * barbilla caen encima de la abertura de la camisa. La calota, el pelo y el
 * sombrero no se mueven: de frente o de sesgo, una bola tiene el mismo
 * contorno.
 *
 * - La cara va sobre la bola: lo del centro se corre del todo, lo de los lados
 *   menos y el contorno nada, asi que nada se sale de el ni lo destapa. Arriba
 *   la bola se estrecha y se corre menos. Los circulos (los ojos) se mueven
 *   enteros, por su centro.
 * - El cuello abajo encaja en el escote (se corre y se estrecha como el, a su
 *   altura) y arriba sale centrado de la mandibula, que no se mueve: corrido
 *   arriba, asomaba por un lado de las barbillas redondas.
 * - La oreja del lado al que gira se esconde un poco tras el craneo.
 */
function giroDeCabeza(giro: number): {
  /** Adonde lleva la cara un punto: su nueva x. */
  punto: (x: number, y: number) => number;
  cara: (formas: Shape[]) => Shape[];
  cuello: (formas: Shape[]) => Shape[];
  orejas: (formas: Shape[]) => Shape[];
  /** El contorno: solo cambia a un cuarto (ver `CUARTO`). */
  mandibula: (formas: Shape[]) => Shape[];
  /** La nariz sobre esta cabeza (ya girada con `mandibula`). */
  nariz: (cabeza: Shape[]) => Shape[];
  /** A un cuarto la oreja que se ve cae dentro de la cara: va encima de ella. */
  orejaEncima: boolean;
  /** Ojos, cejas y boca: como `cara`, pero a un cuarto no llegan al borde. */
  rasgos: (formas: Shape[]) => Shape[];
  /** El pelo de detras (coletas, trenzas): a un cuarto se va hacia la nuca. */
  detras: (formas: Shape[]) => Shape[];
} {
  if (giro === 0) {
    const igual = (formas: Shape[]) => formas;
    return {
      punto: (x) => x,
      cara: igual,
      cuello: igual,
      orejas: igual,
      mandibula: igual,
      nariz: () => NARIZ,
      orejaEncima: false,
      rasgos: igual,
      detras: igual,
    };
  }
  if (Math.abs(giro) > 1) return cabezaAUnCuarto(Math.sign(giro));
  const a = anguloDeGiro(giro);
  const corre = CORRE_PECHO * Math.sin(a);
  // Sin pliegues mientras `corre` no pase de medio radio: cada punto sigue a
  // la derecha del de su izquierda.
  const enEsfera = (x: number, y: number): number => {
    const alto = Math.min(0, y - Y_CENTRO_CARA);
    const r = Math.sqrt(Math.max(0, RADIO_CARA ** 2 - alto ** 2));
    if (Math.abs(x) >= r) return x;
    return x + corre * (r / RADIO_CARA) * (1 - (x / r) ** 2);
  };
  const lado = Math.sign(a);
  const cara = (formas: Shape[]) => formas.map((f) => ({ ...f, d: moverCara(f.d, enEsfera) }));
  return {
    punto: enEsfera,
    cara,
    cuello: (formas) => formas.map((f) => ({ ...f, d: moverX(f.d, cuelloGirado(a)) })),
    orejas: (formas) =>
      formas.map((f) => {
        const suya = ladoDe(f.d) === lado;
        return suya ? { ...f, d: moverX(f.d, (x) => x - lado * Math.abs(corre) * 0.5) } : f;
      }),
    mandibula: (formas) => formas,
    nariz: () => cara(NARIZ),
    orejaEncima: false,
    rasgos: cara,
    detras: (formas) => formas,
  };
}

/** El cuello girado con el torso (ver `giroDeCabeza`). */
function cuelloGirado(a: number): (x: number, y: number) => number {
  const bajo = CORRE_PECHO * Math.sin(a) * torsion(Y_CUELLO);
  return (x, y) => {
    const t = Math.min(1, Math.max(0, -y / ALTO_CUELLO));
    return x * (Math.cos(a) + (1 - Math.cos(a)) * t) + bajo * (1 - t);
  };
}

/** De que lado (-1 o 1) cae una forma: el signo de la suma de sus x. */
function ladoDe(d: string): number {
  const xs = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0);
  return Math.sign(xs.reduce((s, x) => s + x, 0));
}

/**
 * La cara a un cuarto: de los tres cuartos (`GIROS`, que es un cuarto de vuelta
 * desde el frente) hacia el perfil, lo que le falta a ese para llegar. Para el
 * caido, que de frente se leia tumbado de lado y de perfil no cuadraba con el
 * resto del dibujo.
 *
 * La cara gira de verdad sobre la bola (`CUARTO`): cada punto corre su angulo
 * hacia el lado del giro sin salirse del contorno, asi que el ojo lejano se
 * aplasta contra el borde y el cercano se abre. Abajo, la barbilla se corre
 * menos (`CUARTO_MANDIBULA`) y la linea de la mandibula queda en diagonal. La
 * nariz asoma por el contorno, y la oreja que se ve entra en la cara.
 */
const CUARTO = 0.4;
/** El giro que pide la cara a un cuarto a `cabezaPorCapas`: cualquiera pasado de 1. */
export const GIRO_A_UN_CUARTO = 2;
const CUARTO_MANDIBULA = 0.3;
/** Lo que entra la oreja cercana hacia la cara. */
const OREJA_A_UN_CUARTO = 5;
/** Lo que se va hacia la nuca el pelo de detras. */
const PELO_A_UN_CUARTO = 6;
/** Lo que se estrecha como mucho un ojo a un cuarto: mas, la X del KO era una raya. */
const ANCHO_MINIMO = 0.5;
/** Lo mas cerca del borde que llega un rasgo a un cuarto. */
const MARGEN_RASGOS = 3.2;

/** Lleva un punto de la bola `k` de su recorrido hacia el lado (-1 a 1) sin salir de ella. */
function sobreLaBola(k: number, r: number, x: number): number {
  if (Math.abs(x) >= r) return x;
  const t = Math.asin(x / r) / (Math.PI / 2);
  return r * Math.sin(((t + k) / (1 + k * t)) * (Math.PI / 2));
}

function cabezaAUnCuarto(lado: number): ReturnType<typeof giroDeCabeza> {
  const radio = (y: number): number => {
    const alto = Math.min(0, y - Y_CENTRO_CARA);
    return Math.sqrt(Math.max(0, RADIO_CARA ** 2 - alto ** 2));
  };
  const punto = (x: number, y: number): number => sobreLaBola(lado * CUARTO, radio(y), x);
  // Lo ancho que queda un rasgo donde cae: lo que se estira la bola ahi.
  const ancho = (x: number, y: number): number =>
    Math.min(1, Math.max(ANCHO_MINIMO, punto(x + 0.5, y) - punto(x - 0.5, y)));
  const cara = (formas: Shape[]): Shape[] =>
    formas.map((f) => ({ ...f, d: moverCara(f.d, punto, ancho) }));
  // El ojo y la ceja lejanos se quedan a `MARGEN_RASGOS` del borde: encima de
  // la linea de la cara no se leian, y con la nariz al lado, menos.
  const hastaElBorde = (x: number, y: number): number => {
    const tope = radio(y) - MARGEN_RASGOS;
    const x2 = punto(x, y);
    return lado > 0 ? Math.min(x2, tope) : Math.max(x2, -tope);
  };
  // La barbilla se corre mas cuanto mas abajo, y nada a la altura del centro.
  const barbilla = (x: number, y: number): number => {
    if (y <= Y_CENTRO_CARA) return x;
    const t = Math.min(1, (y - Y_CENTRO_CARA) / (Y_BARBILLA - Y_CENTRO_CARA));
    return sobreLaBola(lado * CUARTO_MANDIBULA * t, RADIO_CARA, x);
  };
  return {
    punto,
    cara,
    cuello: (formas) =>
      formas.map((f) => ({ ...f, d: moverX(f.d, cuelloGirado(lado * GIRO_MAXIMO)) })),
    orejas: (formas) =>
      formas
        .filter((f) => ladoDe(f.d) !== lado)
        .map((f) => ({ ...f, d: moverX(f.d, (x) => x + lado * OREJA_A_UN_CUARTO) })),
    mandibula: (formas) => formas.map((f) => ({ ...f, d: moverX(f.d, barbilla) })),
    nariz: (cabeza) => narizDeLado(cabeza, lado),
    orejaEncima: true,
    // Cada rasgo va entero, estrechado por su centro: punto a punto, la X del
    // ojo lejano se quedaba en una raya.
    rasgos: (formas) =>
      formas.map((f) => {
        if (/ a /.test(f.d)) return { ...f, d: moverCara(f.d, hastaElBorde, ancho) };
        const puntos = puntosDe(f.d);
        const xs = puntos.map(([x]) => x);
        const ys = puntos.map(([, y]) => y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const a = ancho(cx, cy);
        const c = hastaElBorde(cx, cy);
        return { ...f, d: moverX(f.d, (x) => c + (x - cx) * a) };
      }),
    detras: (formas) =>
      formas.map((f) => ({ ...f, d: moverX(f.d, (x) => x - lado * PELO_A_UN_CUARTO) })),
  };
}

const Y_BARBILLA = -7;

/**
 * La nariz a un cuarto: un bulto que asoma por el contorno a la altura de la
 * de frente. El relleno, sin trazo, tapa la linea de la cara; la raya de fuera
 * va aparte.
 */
function narizDeLado(cabeza: Shape[], lado: number): Shape[] {
  const y = -18;
  // Donde el contorno cruza esa altura, del lado del giro (los lados rectos no
  // tienen puntos cerca: se cruza el tramo).
  const contorno = puntosDe(cabeza[0]?.d ?? '');
  let borde = -Infinity;
  for (let k = 0; k + 1 < contorno.length; k++) {
    const [x1, y1] = contorno[k]!;
    const [x2, y2] = contorno[k + 1]!;
    if ((y - y1) * (y - y2) > 0 || y1 === y2) continue;
    borde = Math.max(borde, lado * (x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
  }
  if (!Number.isFinite(borde)) borde = RADIO_CARA;
  const x = (dx: number): number => r2(lado * (borde + dx));
  return [
    {
      d: `M ${x(-3)} -22 L ${x(-0.4)} -22 Q ${x(3.6)} -18.6 ${x(2.6)} -16.6 Q ${x(1.9)} -15.2 ${x(-0.6)} -15.6 L ${x(-3)} -15.6 Z`,
      fill: 'piel',
      stroke: false,
      pieza: 'nariz',
    },
    {
      d: `M ${x(-0.4)} -22 Q ${x(3.6)} -18.6 ${x(2.6)} -16.6 Q ${x(1.9)} -15.2 ${x(-0.6)} -15.6`,
      fill: 'oscuro',
      trazo: GROSOR_LINEA,
      pieza: 'nariz',
    },
  ];
}

/**
 * Los puntos por los que pasa una ruta absoluta de M, L, Q y Z, con las curvas
 * muestreadas (los puntos de control no cuentan: una boca redonda los lleva muy
 * por fuera de su trazo). Para medir contra la barbilla.
 */
export function puntosDe(d: string, pasos = 10): [number, number][] {
  if (/[^MLQZ\d\s.,-]/.test(d)) throw new Error(`puntosDe solo sabe de M, L, Q y Z: ${d}`);
  const t = d.match(/[MLQZ]|-?\d+(\.\d+)?/g) ?? [];
  const puntos: [number, number][] = [];
  let i = 0;
  let orden = '';
  let actual: [number, number] = [0, 0];
  let inicio: [number, number] = [0, 0];
  const par = (): [number, number] => [Number(t[i++]), Number(t[i++])];
  while (i < t.length) {
    const tok = t[i] ?? '';
    if (/[MLQZ]/.test(tok)) {
      orden = tok;
      i++;
      if (orden === 'Z') puntos.push((actual = inicio));
      continue;
    }
    if (orden === 'M') {
      actual = inicio = par();
      puntos.push(actual);
      orden = 'L';
    } else if (orden === 'L') {
      actual = par();
      puntos.push(actual);
    } else if (orden === 'Q') {
      const [cx, cy] = par();
      const [ex, ey] = par();
      const [sx, sy] = actual;
      for (let k = 1; k <= pasos; k++) {
        const u = k / pasos;
        const a = (1 - u) ** 2;
        const b = 2 * (1 - u) * u;
        const c = u * u;
        puntos.push([a * sx + b * cx + c * ex, a * sy + b * cy + c * ey]);
      }
      actual = [ex, ey];
    } else {
      throw new Error(`ruta sin orden: ${d}`);
    }
  }
  return puntos;
}

/**
 * Lo mas bajo que puede llegar un rasgo en cada x de una cabeza: el contorno de
 * su mandibula menos medio trazo (el borde de dentro de la linea) y una holgura.
 */
const HOLGURA_BARBILLA = 0.6;
const BARBILLAS = new Map<Shape[], (x: number) => number>();
export function bordeDeBarbilla(cabeza: Shape[]): (x: number) => number {
  const hecho = BARBILLAS.get(cabeza);
  if (hecho !== undefined) return hecho;
  const contorno = puntosDe(cabeza[0]?.d ?? '');
  const borde = (x: number): number => {
    let abajo = -Infinity;
    for (let k = 0; k + 1 < contorno.length; k++) {
      const [x1, y1] = contorno[k]!;
      const [x2, y2] = contorno[k + 1]!;
      if ((x - x1) * (x - x2) > 0 || x1 === x2) continue;
      abajo = Math.max(abajo, y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
    }
    return abajo - GROSOR_LINEA / 2 - HOLGURA_BARBILLA;
  };
  BARBILLAS.set(cabeza, borde);
  return borde;
}

/**
 * Una boca que no se sale de la barbilla. En las mandibulas cortas la boca
 * abierta pasaba por debajo de la linea de la cara: se encoge desde su borde de
 * arriba (sigue colgando de la nariz), en alto lo justo para caber y a lo ancho
 * menos (la raiz), contando su trazo y donde la deja el giro de la cabeza. Solo
 * en alto, en la cabeza girada se quedaba en una ranura. Donde cabe, no cambia.
 */
const BOCAS_ENCAJADAS = new Map<Shape[], Map<number, Map<Shape[], Shape[]>>>();
function encajarBoca(
  boca: Shape[],
  cabeza: Shape[],
  giro: number,
  g: Pick<ReturnType<typeof giroDeCabeza>, 'punto' | 'cara'>,
): Shape[] {
  // Hay pocas combinaciones (cabeza, giro y boca) y medir cuesta: se mide una
  // vez. Las bocas son listas fijas del modulo (`mellar` tambien da siempre la
  // misma), asi que la propia lista sirve de clave.
  const porCabeza = BOCAS_ENCAJADAS.get(cabeza) ?? new Map<number, Map<Shape[], Shape[]>>();
  BOCAS_ENCAJADAS.set(cabeza, porCabeza);
  const porGiro = porCabeza.get(giro) ?? new Map<Shape[], Shape[]>();
  porCabeza.set(giro, porGiro);
  const hecha = porGiro.get(boca);
  if (hecha !== undefined) return hecha;
  const encajada = medirYEncajar(boca, cabeza, g);
  porGiro.set(boca, encajada);
  return encajada;
}

function medirYEncajar(
  boca: Shape[],
  cabeza: Shape[],
  { punto, cara }: Pick<ReturnType<typeof giroDeCabeza>, 'punto' | 'cara'>,
): Shape[] {
  const borde = bordeDeBarbilla(cabeza);
  const puntos = boca.flatMap((s) => puntosDe(s.d));
  const arriba = Math.min(...puntos.map(([, y]) => y));
  const xs = puntos.map(([x]) => x);
  const centro = (Math.min(...xs) + Math.max(...xs)) / 2;
  const encoge = (k: number): Shape[] =>
    boca.map((s) => ({
      ...s,
      d: s.d.replace(
        /(-?\d+(?:\.\d+)?)([ ,]+)(-?\d+(?:\.\d+)?)/g,
        (_m, x: string, sep: string, y: string) =>
          `${r2(centro + (Number(x) - centro) * Math.sqrt(k))}${sep}${r2(arriba + (Number(y) - arriba) * k)}`,
      ),
    }));
  const cabe = (formas: Shape[]): boolean =>
    cara(formas).every((s) => {
      const medio = (s.trazo ?? (s.stroke === false ? 0 : GROSOR_LINEA)) / 2;
      return puntosDe(s.d).every(([x, y]) => y <= borde(x) - medio);
    });
  // El factor que deja cada punto justo en el borde que le toca. Encoger mueve
  // la boca a lo ancho, y con ella el borde: se repite desde la ultima medida
  // (converge en dos o tres pasos) y se comprueba al final: si aun roza (el
  // redondeo, o una boca recta, que solo cabe estrechandola), se encoge a pasos.
  // Se mide con numeros, punto a punto (rehacer las rutas en cada tanteo era
  // lo caro); las rutas de verdad solo se comprueban al final.
  const muestras = boca.flatMap((s) => {
    const medio = (s.trazo ?? (s.stroke === false ? 0 : GROSOR_LINEA)) / 2;
    return puntosDe(s.d, 4).map(([x, y]) => [x, y, medio] as const);
  });
  const medir = (k: number): number => {
    let siguiente = Infinity;
    const ancho = Math.sqrt(k);
    for (const [x0, y0, medio] of muestras) {
      if (y0 <= arriba) continue;
      const y = arriba + (y0 - arriba) * k;
      const x = punto(centro + (x0 - centro) * ancho, y);
      siguiente = Math.min(siguiente, (k * (borde(x) - medio - arriba)) / (y - arriba));
    }
    return siguiente;
  };
  let k = 1;
  for (let i = 0; i < 4; i++) {
    k = Math.min(1, Math.max(0.2, medir(k)));
    if (i === 0 && k === 1 && cabe(boca)) return boca;
  }
  let encogida = encoge(k);
  while (!cabe(encogida) && k > 0.2) encogida = encoge((k *= 0.97));
  return encogida;
}

/**
 * Como `moverX`, pero sabe de circulos (`circulo`): con arcos relativos, la
 * forma se mueve entera lo que se mueve su centro.
 */
function moverCara(
  d: string,
  f: (x: number, y: number) => number,
  ancho?: (x: number, y: number) => number,
): string {
  const arco = /^M (-?[\d.]+) (-?[\d.]+) a (-?[\d.]+) /.exec(d);
  if (arco !== null && ancho !== undefined) {
    // A un cuarto el circulo, ademas, se estrecha como la bola donde cae.
    if (/[ACLQHVSTMlqhvst]/.test(d.slice(1))) throw new Error(`circulo raro: ${d}`);
    const r = Number(arco[3]);
    const y = Number(arco[2]);
    const centro = Number(arco[1]) + r;
    const rx = r2(r * ancho(centro, y));
    const x = r2(f(centro, y));
    return `M ${r2(x - rx)} ${y} a ${rx} ${r} 0 1 0 ${r2(2 * rx)} 0 a ${rx} ${r} 0 1 0 ${r2(-2 * rx)} 0 Z`;
  }
  if (arco !== null) {
    if (/[ACLQHVSTMlqhvst]/.test(d.slice(1))) throw new Error(`circulo raro: ${d}`);
    const x = Number(arco[1]);
    const centro = x + Number(arco[3]);
    return d.replace(arco[1]!, String(r2(x + f(centro, Number(arco[2])) - centro)));
  }
  if (/[a-y]/.test(d)) throw new Error(`la cara solo sabe de rutas absolutas: ${d}`);
  return moverX(d, f);
}

// --- Armas: una silueta por categoria, con variacion segun las stats ---

export type { WeaponCategory };

/** Lo que hace falta para dibujar un arma. Con `id`, la que tenga silueta propia. */
export interface ArmaVista {
  id?: string;
  category: WeaponCategory;
  reach: number;
}

/**
 * La silueta de cada arma del catalogo; la de categoria (`ARMAS`) queda para un arma
 * nueva que aun no tenga la suya. La Hachuela es media, pero dibujada como un
 * cuchillo grande no se entendia que es lo que se lanza y queda en el suelo: mango
 * hasta la punta y la hoja a un lado, en el extremo.
 */
const ARMAS_PROPIAS: Partial<Record<string, Shape[]>> = {
  // Las de un solo tiro son vasijas: con la silueta de piedra de su categoria
  // nadie esperaba que se hicieran anicos. Cuelgan del puno cogidas por el
  // cuello, de pie (boca arriba, base abajo en reposo): tumbadas a lo largo del
  // brazo se leian como una raqueta. La boca queda bajo el puno.
  // Botija: panza redonda, cuello corto, labio oscuro y un brillo de vidriado.
  botija: [
    {
      d: 'M 1 3 L 7 3 L 7 6 Q 14 8 14 14 Q 14 20 9 21 L -1 21 Q -6 20 -6 14 Q -6 8 1 6 Z',
      fill: 'barro',
    },
    { d: 'M -0.5 0 L 8.5 0 L 8.5 3.5 L -0.5 3.5 Z', fill: 'cuero' },
    { d: 'M -3 11 Q -3.6 14 -2 17', fill: 'trapo', trazo: 1.6 },
  ],
  // Garrafa: mas grande, de cuello largo y con su faja de esparto trenzado.
  garrafa: [
    {
      d: 'M 1 3 L 7 3 L 7 9 Q 17 11 17 20 Q 17 29 9 30 L -1 30 Q -9 29 -9 20 Q -9 11 1 9 Z',
      fill: 'barro',
    },
    { d: 'M -0.5 0 L 8.5 0 L 8.5 3.5 L -0.5 3.5 Z', fill: 'barro' },
    { d: 'M -8.4 16 L 16.4 16 L 16.8 24.5 L -8.8 24.5 Z', fill: 'madera' },
    {
      d: 'M -6 16.5 L -2 24 M -1 16.5 L 3 24 M 4 16.5 L 8 24 M 9 16.5 L 13 24',
      fill: 'cuero',
      trazo: 1.3,
    },
  ],
  hachuela: [
    { d: 'M 0 -2 L 27 -2 L 27 2 L 0 2 Z', fill: 'madera' },
    { d: 'M 19 -4 L 28 -4 L 28 1 Q 33 4 34 11 Q 26 12 19 9 Q 21 4 19 1 Z', fill: 'metal' },
  ],
  // Cada arma con su silueta (antes, una por categoria: la chaira y la puntilla
  // salian iguales, las tres largas tambien y los cuchillos de tiro eran una piedra).
  // Origen en el puno, la punta hacia +x. Sin arcos: `cajaFormas` no los cuenta.
  // Chaira: navaja de cachas de madera, virola de metal y punta recortada.
  // Las hojas de los cuchillos miden al menos 6 de alto: con 4 o 5, el trazo
  // (GROSOR 3) se comia el acero y en el movil la hoja era una raya negra.
  chaira: [
    { d: 'M -1 -2.2 Q 4 -3 10 -2.4 L 10 2.6 Q 4 3.4 -1 2.6 Q -2.5 0.2 -1 -2.2 Z', fill: 'madera' },
    { d: 'M 10 -3.6 L 12 -3.6 L 12 3.8 L 10 3.8 Z', fill: 'metal' },
    { d: 'M 12 -3.2 L 23 -3.6 L 30 -1.6 Q 27.5 3 22 3.6 L 12 3.4 Z', fill: 'metal' },
  ],
  // Puntilla: daga corta y estrecha, con su cruz.
  puntilla: [
    { d: 'M 0 -2.2 L 6 -2.2 L 6 2.2 L 0 2.2 Z', fill: 'cuero' },
    { d: 'M 6 -5 L 8 -5 L 8 5 L 6 5 Z', fill: 'metal' },
    { d: 'M 8 -3.2 L 19 -2.6 L 26 0 L 19 2.6 L 8 3.2 Z', fill: 'metal' },
  ],
  // Jifero: cuchillo de matarife, hoja ancha con el filo abajo y la punta subida.
  jifero: [
    { d: 'M 0 -2.2 L 8 -2.2 L 8 2.4 L 0 2.4 Z', fill: 'madera' },
    { d: 'M 8 -3 L 26 -3 Q 31 -3 31 0 Q 29 5 23 6.5 L 8 6.5 Z', fill: 'metal' },
  ],
  // Porra de corchete: palo que engorda hacia la punta, zuncho de hierro y correa.
  porra: [
    {
      d: 'M 0 -2 L 10 -2 Q 24 -3.8 29 -3.6 Q 32.5 -3 32.5 0 Q 32.5 3 29 3.6 Q 24 3.8 10 2 L 0 2 Z',
      fill: 'madera',
    },
    { d: 'M 25 -3.9 L 27.4 -3.9 L 27.4 3.9 L 25 3.9 Z', fill: 'metal' },
    { d: 'M -1 1.5 Q -6 6 -3 10', fill: 'cuero', trazo: 1.4 },
  ],
  // Verduguillo: espada fina con cazoleta y la crucecita cerca de la punta.
  verduguillo: [
    { d: 'M 0 -1.6 L 7 -1.6 L 7 1.6 L 0 1.6 Z', fill: 'cuero' },
    { d: 'M 7 -4.6 Q 10.5 -4.6 10.5 0 Q 10.5 4.6 7 4.6 Z', fill: 'metal' },
    { d: 'M 10.5 -1.2 L 44 -0.6 L 49 0 L 44 0.6 L 10.5 1.2 Z', fill: 'metal' },
    { d: 'M 40 -2.6 L 41.6 -2.6 L 41.6 2.6 L 40 2.6 Z', fill: 'metal' },
  ],
  // Defensora, el arma del campeon: espada ancha con la guarda y el pomo dorados.
  // Provisional: la definitiva la dibuja Kevin (docs/arte/plantilla-defensora.svg).
  defensora: [
    { d: 'M 0 -2 L 9 -2 L 9 2 L 0 2 Z', fill: 'cuero' },
    { d: 'M -12 0 Q -12 -4 -8 -4 L -4 -3 L -4 3 L -8 4 Q -12 4 -12 0 Z', fill: 'dorado' },
    { d: 'M 13 -4.6 L 42 -3.8 L 52 0 L 42 3.8 L 13 4.6 Z', fill: 'metal' },
    { d: 'M 16 0 L 37 0', fill: 'oscuro', trazo: 1.1 },
    { d: 'M 8 -10 L 14.5 -11 L 14.5 11 L 8 10 Z', fill: 'dorado' },
  ],
  // Chuzo de sereno: asta larga con moharra de hoja y un gancho a un lado.
  chuzo: [
    { d: 'M 0 -1.8 L 38 -1.8 L 38 1.8 L 0 1.8 Z', fill: 'madera' },
    { d: 'M 38 -2.8 Q 39 -7.5 43.5 -8.4 L 44 -6.8 Q 41.2 -6 40.6 -2.8 Z', fill: 'metal' },
    { d: 'M 36 -2.6 L 40.5 -2.6 L 40.5 2.6 L 36 2.6 Z', fill: 'metal' },
    { d: 'M 40.5 -2.2 Q 46 -4.4 53 0 Q 46 4.4 40.5 2.2 Z', fill: 'metal' },
  ],
  // Vara de fresno: un palo y ya, que se afina hacia la punta, con sus nudos.
  vara: [
    { d: 'M -3 -2.3 L 50 -1.4 Q 52 0 50 1.4 L -3 2.3 Z', fill: 'madera' },
    { d: 'M 15 -2 L 17.5 -0.6', fill: 'oscuro', trazo: 1 },
    { d: 'M 31 1.8 L 33.5 0.5', fill: 'oscuro', trazo: 1 },
    { d: 'M 43 -1.6 L 45 -0.5', fill: 'oscuro', trazo: 1 },
  ],
  // Banqueta: un taburete de perfil (dos patas, el asiento y un travesano bajo),
  // tumbado y cogido por una pata: el asiento queda en la punta y la otra pata,
  // abierta, cuelga por debajo. De frente, con tres patas, se leia como un rastrillo.
  banqueta: [
    { d: 'M 2 14.5 L 20 12.6 L 20 16.4 L 2.4 18.6 Z', fill: 'madera' },
    { d: 'M 9 1.6 L 11.2 1.6 L 11.2 15.4 L 9 15.6 Z', fill: 'madera' },
    { d: 'M 0 -2 L 20 -2 L 20 2 L 0 2 Z', fill: 'madera' },
    { d: 'M 19 -4.5 Q 25 -5 25.5 -3 L 25.5 17.5 Q 25 19.5 19 19 Z', fill: 'madera' },
  ],
  // Tranca de porton: viga gruesa con dos fajas de hierro y un clavo.
  tranca: [
    { d: 'M 0 -3 L 33 -4.6 L 37 -3 L 37 3 L 33 4.6 L 0 3 Z', fill: 'madera' },
    { d: 'M 14 -4 L 16.6 -4 L 16.6 4 L 14 4 Z', fill: 'metal' },
    { d: 'M 28.5 -4.6 L 31.1 -4.6 L 31.1 4.6 L 28.5 4.6 Z', fill: 'metal' },
    { d: 'M 21.5 -1 L 23.3 -1 L 23.3 0.8 L 21.5 0.8 Z', fill: 'oscuro' },
  ],
  // Camote (id `cascote`): un trozo de cuneta, con la cara gastada mas oscura y una grieta.
  cascote: [
    { d: 'M 3 -7 L 17 -8 L 18.5 -2 L 15.5 1 L 17.5 7 L 3 7.5 L 1 0 Z', fill: 'cemento' },
    { d: 'M 3 -7 L 10 -7.5 L 8 -4.4 L 3.8 -4.6 Z', fill: 'cementoHondo' },
    { d: 'M 11 -6 L 13 -1.5 L 11.2 3', fill: 'oscuro', trazo: 1 },
  ],
  // Cuchillos de tiro: hoja de doble filo, sin cruz, y el mango encordado.
  cuchillos: [
    { d: 'M 0 -1.8 L 8 -1.8 L 8 1.8 L 0 1.8 Z', fill: 'cuero' },
    { d: 'M 2.4 -1.8 L 2.4 1.8 M 5 -1.8 L 5 1.8', fill: 'trapo', trazo: 0.9 },
    { d: 'M 8 -3.4 L 20 -1.8 L 26 0 L 20 1.8 L 8 3.4 Z', fill: 'metal' },
  ],
};

const ARMAS: Record<WeaponCategory, Shape[]> = {
  rapida: [
    { d: 'M 0 -2 L 3 -2 L 3 3 L 0 3 Z', fill: 'madera' },
    { d: 'M 3 -2.5 L 22 -1.5 L 24 0.5 L 22 2.5 L 3 3.5 Z', fill: 'metal' },
  ],
  media: [
    { d: 'M 0 -2.5 L 5 -2.5 L 5 3 L 0 3 Z', fill: 'madera' },
    { d: 'M 5 -4 L 7 -4 L 7 4 L 5 4 Z', fill: 'metal' },
    { d: 'M 7 -4 L 26 -3 L 30 0 L 26 4 L 7 5 Z', fill: 'metal' },
  ],
  pesada: [
    { d: 'M 0 -2 L 20 -2 L 20 2 L 0 2 Z', fill: 'madera' },
    { d: 'M 18 -7 L 31 -6 Q 34 0 31 6 L 18 7 Z', fill: 'metal' },
  ],
  larga: [
    { d: 'M 0 -1.8 L 34 -1.8 L 34 1.8 L 0 1.8 Z', fill: 'madera' },
    { d: 'M 34 -4 L 45 0 L 34 4 Z', fill: 'metal' },
  ],
  arrojadiza: [{ d: 'M 4 -8 L 15 -9 L 19 0 L 14 8 L 4 7 L 1 -1 Z', fill: 'madera' }],
};

/**
 * Los cascos de una vasija que revienta: trozos de barro de formas distintas,
 * centrados en su origen para girar sobre si mismos. Siete, de mayor a menor:
 * los grandes caen cerca y los pequenos salen mas lejos. Ninguno baja de unos
 * 10 de ancho: mas pequenos, el trazo de tinta se come el barro.
 */
export const CASCOS: Shape[] = [
  { d: 'M -9 -5.4 L 7.2 -7.2 L 10.8 3.6 L -3.6 7.2 Z', fill: 'barro' },
  { d: 'M -7.2 -7.2 L 9 -1.8 L 1.8 7.2 L -9 3.6 Z', fill: 'barro' },
  { d: 'M -7.2 -3.6 Q 0 -9 7.2 -3.6 L 5.4 5.4 L -5.4 3.6 Z', fill: 'barro' },
  { d: 'M -5.4 -5.4 L 7.2 -3.6 L 0 5.4 Z', fill: 'barro' },
  { d: 'M -5.4 -3.6 L 5.4 -5.4 L 3.6 3.6 L -3.6 5.4 Z', fill: 'barro' },
  { d: 'M -5 -4.5 L 6 -1 L -2 5 Z', fill: 'barro' },
  { d: 'M -5 -2.5 L 5 -4.5 L 2.5 4.5 L -3 3 Z', fill: 'barro' },
];

/** Lo que salpica al reventar cada vasija. La que no esta, no lleva nada dentro. */
export const LIQUIDO_DE: Partial<Record<string, Tinte>> = { botija: 'vino', garrafa: 'agua' };

/**
 * Mascotas de perfil, mirando a la derecha. Pies en y=0, el cuerpo crece hacia
 * -y, igual que el peleon, y el origen cae mas o menos en medio del cuerpo: de
 * ahi cuelgan su barra y su nombre. Cada una con su silueta y su pelaje, que no
 * sale de la paleta del peleon: el bicho es el mismo lo lleve quien lo lleve.
 *
 * Todo lo que hace borde lleva trazo; sin el, una cola o unas cerdas se leen
 * como una mancha suelta. Solo van sin trazo los detalles de dentro (ojos,
 * hocico, la mancha del chucho). Las patas y el cuello van antes que el cuerpo,
 * que les tapa el arranque. Rutas solo con M/L/Q/Z, salvo los puntos de arco:
 * `cajaMascota` las mide.
 */
export const MASCOTAS: Record<string, Shape[]> = {
  chucho: [
    // Rabo enroscado hacia arriba.
    { d: 'M -21 -23 Q -29 -26 -28 -34 Q -27 -38 -24 -36 Q -25 -30 -19 -26 Z', fill: 'pelajeClaro' },
    // Las patas del otro lado, mas oscuras: si no, cada par se lee como una pata gorda.
    { d: 'M -14 -16 L -10 -16 L -10 0 L -14 0 Z', fill: 'pelajeClaroHondo' },
    { d: 'M -2 -15 L 2 -15 L 1 0 L -3 0 Z', fill: 'pelajeClaroHondo' },
    { d: 'M -21 -17 L -16 -16 L -17 0 L -21 0 Z', fill: 'pelajeClaro' },
    { d: 'M 4 -16 L 8 -16 L 8 0 L 4 0 Z', fill: 'pelajeClaro' },
    // Oreja de punta, nacida de la cabeza.
    { d: 'M 10 -39 L 11 -49 L 17 -41 Z', fill: 'pelajeClaro' },
    // Cuello y cabeza, con el hocico largo.
    {
      d: 'M 3 -24 L 7 -35 Q 8 -42 15 -42 Q 20 -42 21 -37 L 27 -35 Q 29 -34 28 -31 L 21 -30 Q 16 -28 12 -29 L 9 -21 Z',
      fill: 'pelajeClaro',
    },
    // Lomo flaco y barriga recogida.
    {
      d: 'M -23 -21 Q -23 -27 -16 -27 L 1 -28 Q 8 -28 9 -21 Q 9 -14 3 -12 Q -6 -15 -16 -14 Q -23 -14 -23 -21 Z',
      fill: 'pelajeClaro',
    },
    // La mancha del ojo.
    {
      d: 'M 10 -39 Q 13 -43 17 -40 Q 17 -36 13 -35 Q 10 -36 10 -39 Z',
      fill: 'cuero',
      stroke: false,
    },
    { d: 'M 19 -38 a 1.4 1.4 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
    { d: 'M 26.5 -34.5 a 1.7 1.7 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],

  mastin: [
    // Rabo grueso, colgando.
    { d: 'M -29 -32 Q -37 -28 -36 -16 Q -34 -14 -32 -16 Q -32 -25 -27 -28 Z', fill: 'pelajeGris' },
    { d: 'M -18 -20 L -12 -20 L -12 0 L -18 0 Z', fill: 'pelajeGrisHondo' },
    { d: 'M -2 -18 L 4 -18 L 4 0 L -2 0 Z', fill: 'pelajeGrisHondo' },
    { d: 'M -28 -21 L -21 -21 L -21 0 L -28 0 Z', fill: 'pelajeGris' },
    { d: 'M 6 -18 L 13 -18 L 13 0 L 6 0 Z', fill: 'pelajeGris' },
    // Cabeza plana y adelantada, morro cuadrado y belfo colgando: la redonda y alta se leia como una oveja.
    {
      d: 'M 4 -33 L 7 -43 Q 9 -49 17 -49 Q 23 -49 25 -45 L 33 -44 Q 36 -43 36 -39 L 36 -35 Q 36 -32 33 -32 L 32 -28 Q 29 -25 26 -28 L 24 -31 Q 17 -30 13 -32 L 10 -24 Z',
      fill: 'pelajeGris',
    },
    // Pecho hondo delante y grupa recogida.
    {
      d: 'M -31 -30 Q -31 -40 -20 -40 L 2 -42 Q 14 -44 17 -32 Q 19 -15 9 -13 Q -4 -18 -22 -19 Q -31 -20 -31 -26 Z',
      fill: 'pelajeGris',
    },
    // Collar de cuero con su argolla: perro de guarda, no de salon. Va antes que la oreja, que lo tapa por arriba.
    { d: 'M 2 -43 L 9 -45 L 14 -28 L 7 -26 Z', fill: 'cuero' },
    { d: 'M 10.5 -26.5 a 2.2 2.2 0 1 0 0.1 0 Z', fill: 'metal' },
    // Oreja en triangulo colgante: la espiral parecia un cuerno.
    { d: 'M 12 -47 Q 18 -49 20 -45 L 17 -36 Q 15 -35 14 -37 Z', fill: 'pelajeGrisHondo' },
    { d: 'M 22.5 -45 a 1.5 1.5 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
    { d: 'M 34 -40 a 1.9 1.9 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],

  jabali: [
    // Rabo corto.
    { d: 'M -29 -28 Q -34 -27 -34 -21 L -32 -20 Q -32 -25 -28 -25 Z', fill: 'pelajeHosco' },
    { d: 'M -18 -15 L -14 -15 L -14 0 L -18 0 Z', fill: 'pelajeHoscoHondo' },
    { d: 'M -2 -15 L 2 -15 L 2 0 L -2 0 Z', fill: 'pelajeHoscoHondo' },
    { d: 'M -26 -16 L -21 -16 L -21 0 L -26 0 Z', fill: 'pelajeHosco' },
    { d: 'M 6 -16 L 11 -16 L 11 0 L 6 0 Z', fill: 'pelajeHosco' },
    // Cerdas del lomo: el lomo tapa su base y quedan los dientes.
    {
      d: 'M -16 -36 L -14 -43 L -10 -39 L -7 -46 L -4 -42 L 0 -49 L 3 -44 L 7 -49 L 9 -43 L 13 -46 L 13 -36 Z',
      fill: 'pelajeHosco',
    },
    { d: 'M 13 -41 L 11 -50 L 18 -44 Z', fill: 'pelajeHosco' },
    // Cuna: cruz alta y grupa baja.
    {
      d: 'M -30 -24 Q -31 -32 -22 -35 Q -8 -44 4 -45 Q 14 -45 16 -34 L 16 -22 Q 14 -14 6 -13 L -22 -13 Q -30 -14 -30 -24 Z',
      fill: 'pelajeHosco',
    },
    // Cabeza baja, en punta hacia el suelo.
    {
      d: 'M 9 -40 Q 18 -44 24 -36 L 32 -27 Q 34 -24 32 -21 L 27 -20 Q 20 -19 14 -22 Q 8 -27 9 -40 Z',
      fill: 'pelajeHosco',
    },
    { d: 'M 29 -29 Q 36 -28 36 -23 Q 36 -18 31 -18 Q 28 -21 29 -29 Z', fill: 'jeta' },
    // Colmillo curvo, hacia arriba.
    { d: 'M 22 -21 Q 30 -20 31 -33 Q 34 -28 33 -22 Q 31 -17 22 -18 Z', fill: 'trapo' },
    // Ojo claro: negro sobre pelo hosco no se ve.
    { d: 'M 20 -36 a 1.9 1.9 0 1 0 0.1 0 Z', fill: 'trapo', stroke: false },
    { d: 'M 20 -35.6 a 1 1 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],
};

/**
 * Las mismas mascotas, echadas: tumbadas sobre la barriga con la cabeza alta, las
 * manos estiradas delante y la pata de atras recogida bajo el anca. Las pinta la
 * ficha, a los pies de su peleon; en el combate siempre van de pie. Mismo sistema
 * que `MASCOTAS` (pies en y=0, mirando a la derecha) y mismas reglas de trazo. El
 * orden: lo del otro lado primero, luego cuerpo, anca y la mano de este lado.
 */
export const MASCOTAS_ECHADAS: Record<string, Shape[]> = {
  chucho: [
    // El rabo, enroscado en el suelo.
    { d: 'M -24 -5 Q -32 -4 -33 -9 Q -33 -12 -30 -11 Q -29 -7 -23 -8 Z', fill: 'pelajeClaro' },
    { d: 'M 4 -6 L 20 -5 L 20 -1 L 4 -1 Z', fill: 'pelajeClaroHondo' },
    { d: 'M 10 -30 L 11 -40 L 17 -32 Z', fill: 'pelajeClaro' },
    {
      d: 'M 3 -15 L 7 -26 Q 8 -33 15 -33 Q 20 -33 21 -28 L 27 -26 Q 29 -25 28 -22 L 21 -21 Q 16 -19 12 -20 L 9 -12 Z',
      fill: 'pelajeClaro',
    },
    {
      d: 'M -24 -8 Q -24 -18 -14 -19 L 2 -20 Q 10 -20 11 -12 Q 11 -4 4 -2 L -18 -1 Q -24 -2 -24 -8 Z',
      fill: 'pelajeClaro',
    },
    // El anca: la pata de atras recogida, que asoma sobre el cuerpo.
    {
      d: 'M -22 -4 Q -22 -15 -13 -15 Q -6 -15 -6 -7 Q -6 -1 -12 0 L -20 0 Q -22 -1 -22 -4 Z',
      fill: 'pelajeClaro',
    },
    { d: 'M 2 -4 L 22 -3 Q 24 -1 22 0 L 2 0 Z', fill: 'pelajeClaro' },
    {
      d: 'M 10 -30 Q 13 -34 17 -31 Q 17 -27 13 -26 Q 10 -27 10 -30 Z',
      fill: 'cuero',
      stroke: false,
    },
    { d: 'M 19 -29 a 1.4 1.4 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
    { d: 'M 26.5 -25.5 a 1.7 1.7 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],

  mastin: [
    { d: 'M -30 -8 Q -40 -8 -42 -3 Q -41 0 -38 -1 Q -37 -5 -29 -4 Z', fill: 'pelajeGris' },
    { d: 'M 6 -7 L 26 -6 L 26 -1 L 6 -2 Z', fill: 'pelajeGrisHondo' },
    {
      d: 'M 4 -21 L 7 -31 Q 9 -37 17 -37 Q 23 -37 25 -33 L 33 -32 Q 36 -31 36 -27 L 36 -23 Q 36 -20 33 -20 L 32 -16 Q 29 -13 26 -16 L 24 -19 Q 17 -18 13 -20 L 10 -12 Z',
      fill: 'pelajeGris',
    },
    {
      d: 'M -32 -12 Q -32 -26 -20 -27 L 2 -30 Q 14 -32 17 -20 Q 19 -5 9 -2 Q -4 -1 -24 -1 Q -32 -2 -32 -12 Z',
      fill: 'pelajeGris',
    },
    {
      d: 'M -30 -6 Q -30 -20 -19 -20 Q -10 -20 -9 -10 Q -9 -1 -17 0 L -27 0 Q -30 -1 -30 -6 Z',
      fill: 'pelajeGris',
    },
    { d: 'M 4 -6 L 29 -5 Q 32 -3 30 0 L 4 0 Z', fill: 'pelajeGris' },
    { d: 'M 2 -31 L 9 -33 L 14 -16 L 7 -14 Z', fill: 'cuero' },
    { d: 'M 10.5 -14.5 a 2.2 2.2 0 1 0 0.1 0 Z', fill: 'metal' },
    { d: 'M 12 -35 Q 18 -37 20 -33 L 17 -24 Q 15 -23 14 -25 Z', fill: 'pelajeGrisHondo' },
    { d: 'M 22.5 -33 a 1.5 1.5 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
    { d: 'M 34 -28 a 1.9 1.9 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],

  // El jabali echado apoya la jeta en el suelo: la cabeza ya iba baja.
  jabali: [
    { d: 'M -29 -16 Q -34 -15 -34 -9 L -32 -8 Q -32 -13 -28 -13 Z', fill: 'pelajeHosco' },
    { d: 'M 8 -5 L 22 -4 L 22 0 L 8 -1 Z', fill: 'pelajeHoscoHondo' },
    {
      d: 'M -16 -24 L -14 -31 L -10 -27 L -7 -34 L -4 -30 L 0 -37 L 3 -32 L 7 -37 L 9 -31 L 13 -34 L 13 -24 Z',
      fill: 'pelajeHosco',
    },
    { d: 'M 13 -29 L 11 -38 L 18 -32 Z', fill: 'pelajeHosco' },
    {
      d: 'M -30 -11 Q -31 -20 -22 -23 Q -8 -32 4 -33 Q 14 -33 16 -22 L 16 -10 Q 14 -2 6 -1 L -22 -1 Q -30 -2 -30 -11 Z',
      fill: 'pelajeHosco',
    },
    {
      d: 'M -29 -5 Q -29 -16 -20 -16 Q -12 -16 -12 -8 Q -12 -1 -18 0 L -26 0 Q -29 -1 -29 -5 Z',
      fill: 'pelajeHosco',
    },
    { d: 'M 4 -5 L 18 -4 Q 20 -2 18 0 L 4 0 Z', fill: 'pelajeHosco' },
    {
      d: 'M 9 -28 Q 18 -32 24 -24 L 32 -15 Q 34 -12 32 -9 L 27 -8 Q 20 -7 14 -10 Q 8 -15 9 -28 Z',
      fill: 'pelajeHosco',
    },
    { d: 'M 29 -17 Q 36 -16 36 -11 Q 36 -6 31 -6 Q 28 -9 29 -17 Z', fill: 'jeta' },
    { d: 'M 22 -9 Q 30 -8 31 -21 Q 34 -16 33 -10 Q 31 -5 22 -6 Z', fill: 'trapo' },
    { d: 'M 20 -24 a 1.9 1.9 0 1 0 0.1 0 Z', fill: 'trapo', stroke: false },
    { d: 'M 20 -23.6 a 1 1 0 1 0 0.1 0 Z', fill: 'oscuro', stroke: false },
  ],
};

/**
 * Cual de las formas de `MASCOTAS_ECHADAS` es el anca (la pata de atras recogida):
 * la ficha la mueve aparte para que el bicho se rasque.
 */
export const ANCA_ECHADA: Record<string, number> = { chucho: 5, mastin: 4, jabali: 5 };

/** Ninguna mascota usa los tintes del peleon, pero `colorOf` los pide. */
export const COLORES_MASCOTA: Look['colors'] = {
  piel: PALETA.trapo,
  pelo: PALETA.trapo,
  ropa: PALETA.trapo,
  ropa2: PALETA.trapo,
};

/**
 * Lo grande que sale cada bicho en escena, sobre el dibujo de `MASCOTAS`. El
 * tamano dice lo que cuesta: con los tres a la misma altura, el jabali de 72 de
 * vida no lucia mas que el mastin de 46. Se escalan las rutas y no el
 * contenedor, para que el trazo de tinta mida lo mismo en todos.
 */
export const ESCALA_MASCOTA: Record<string, number> = { chucho: 0.85, mastin: 1, jabali: 1.2 };

/** Escala una ruta de mascota: M/L/Q/Z por pares, y en los puntos de arco solo el centro y el radio. */
function escalarRuta(d: string, k: number): string {
  const redondo = (n: number) => String(Math.round(n * k * 100) / 100);
  if (/[aA]/.test(d)) {
    // `M x y a r r 0 1 0 0.1 0 Z`: los cuatro primeros numeros son lo que mide.
    let i = 0;
    return d.replace(/-?\d+(\.\d+)?/g, (raw) => (i++ < 4 ? redondo(Number(raw)) : raw));
  }
  return d.replace(/-?\d+(\.\d+)?/g, (raw) => redondo(Number(raw)));
}

/** Las formas de una mascota al tamano con que sale en escena. Las piden los dos renderers. */
export function formasMascota(id: string, echado = false): Shape[] {
  const tabla = echado ? MASCOTAS_ECHADAS : MASCOTAS;
  const shapes = tabla[id] ?? tabla['chucho'] ?? [];
  const k = ESCALA_MASCOTA[id] ?? 1;
  return k === 1 ? shapes : shapes.map((s) => ({ ...s, d: escalarRuta(s.d, k) }));
}

export interface CajaMascota {
  /** Lo que queda detras del origen (rabo), en positivo. */
  detras: number;
  /** Lo que queda delante del origen (hocico). */
  delante: number;
  /** De los pies a lo mas alto (orejas, cerdas). */
  alto: number;
}

/**
 * La caja de una mascota ya escalada, en unidades de dibujo. Con ella se le pone la barra
 * encima de la cabeza y se reparte el sitio cuando hay varias. Los puntos de
 * arco son ojos, siempre dentro de la silueta, y no cuentan.
 */
export function cajaMascota(id: string, echado = false): CajaMascota {
  const shapes = formasMascota(id, echado);
  let izq = 0;
  let der = 0;
  let arriba = 0;
  for (const shape of shapes) {
    if (/[aA]/.test(shape.d)) continue;
    const numeros = (shape.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < numeros.length; i += 2) {
      const x = numeros[i] ?? 0;
      const y = numeros[i + 1] ?? 0;
      izq = Math.min(izq, x);
      der = Math.max(der, x);
      arriba = Math.min(arriba, y);
    }
  }
  return { detras: -izq, delante: der, alto: -arriba };
}

// --- Resolucion desde la apariencia ---

export interface Look {
  /** La cabeza de `parts` lleva la cara neutral; `cabeza` trae todas. */
  parts: Partial<Record<PartName, Shape[]>>;
  cabeza: CabezaPorCapas;
  /** La cabeza en cada paso de `GIROS`, girada con el torso. */
  cabezas: CabezaPorCapas[];
  /** La cabeza a un cuarto (`cabezaAUnCuarto`), para cuando esta tumbado (`estaTumbado`). */
  cuarto: CabezaPorCapas;
  /** El torso en cada paso de `GIROS`: el del giro 0 es el de `parts.torso`. */
  torsos: Shape[][];
  /** El rig con los hombros de esta complexion. */
  rig: Joint[];
  colors: { piel: string; pelo: string; ropa: string; ropa2: string };
}

const pickFrom = <T>(list: readonly T[], index: number): T => {
  const item = list[index % list.length];
  if (item === undefined) throw new Error('lista de variantes vacia');
  return item;
};

/**
 * Pieles retiradas, y con cual se pintan mientras. La 4 ('#6f4529') hasta que el
 * dibujo deje leer cejas, boca y brazos sobre ella: la tinta no pasa de 2:1 y ni
 * trazos mas gruesos, ni brillos, ni otro contorno lo arreglaron
 * (ARTE-Y-TOKENS.md §1.5). El motor la sigue sorteando y la apariencia guardada no
 * cambia: al quitarla de aqui, todos los que la tienen la recuperan, tambien los
 * creados mientras.
 */
export const PIELES_RETIRADAS: Readonly<Record<number, number>> = { 4: 3 };

function pielDe(skinColor: number): string {
  return pickFrom(PALETA.piel, PIELES_RETIRADAS[skinColor] ?? skinColor);
}

/**
 * De la apariencia guardada (derivada del nombre en la fase 1) al conjunto de
 * piezas y colores. `Appearance` genera rangos mas amplios de los que hay
 * dibujados: el modulo reparte y sigue siendo determinista.
 */
export function lookFrom(appearance: Appearance, slug: string): Look {
  return montarLook(appearance, slug, true);
}

/**
 * Lo mismo sin los giros, que son casi todo el trabajo: para una figura quieta y de frente
 * (`REST`). En cualquier otra pose se veria sin girar.
 */
export function lookDeFrente(appearance: Appearance, slug: string): Look {
  return montarLook(appearance, slug, false);
}

function montarLook(appearance: Appearance, slug: string, conGiros: boolean): Look {
  const ropa = pickFrom(PALETA.ropa, appearance.clothColor);
  // Si la faja sale del mismo color que el jubon, desaparece dentro: se coge la
  // siguiente de la lista (ARTE-Y-TOKENS.md §1.6).
  const iFaja = appearance.clothColor2 ?? clothColor2For(slug);
  const faja =
    pickFrom(PALETA.ropa, iFaja) === ropa
      ? pickFrom(PALETA.ropa, iFaja + 1)
      : pickFrom(PALETA.ropa, iFaja);

  const { hombro } = pickFrom(COMPLEXIONES, appearance.body);
  const rig = RIG.map((joint): Joint => {
    if (joint.name === 'armFront') return { ...joint, at: [hombro, joint.at[1]] };
    if (joint.name === 'armBack') return { ...joint, at: [-hombro, joint.at[1]] };
    return joint;
  });

  const rasgos: Rasgos = {
    head: appearance.head,
    hair: appearance.hair,
    beard: appearance.beard ?? campoDeApariencia(slug, 'beard'),
    brow: appearance.brow ?? campoDeApariencia(slug, 'brow'),
    mouth: appearance.mouth ?? campoDeApariencia(slug, 'mouth'),
    mark: appearance.mark ?? campoDeApariencia(slug, 'mark'),
    gender: appearance.gender,
  };
  const cabeza = cabezaPorCapas(rasgos);

  const atuendo = pickFrom(ATUENDOS, appearance.outfit ?? campoDeApariencia(slug, 'outfit'));
  const torso = atuendo.torso(
    pickFrom(appearance.gender === 'female' ? CUERPOS_MUJER : CUERPOS, appearance.body),
  );

  return {
    rig,
    cabeza,
    cabezas: GIROS.map((giro) =>
      giro === 0 || !conGiros ? cabeza : cabezaPorCapas(rasgos, undefined, giro),
    ),
    cuarto: conGiros ? cabezaPorCapas(rasgos, undefined, GIRO_A_UN_CUARTO) : cabeza,
    torsos: GIROS.map((giro) => (conGiros ? torsoGirado(torso, giro) : torso)),
    parts: {
      torso,
      head: [...cabeza.debajo, ...cabeza.caras.neutral, ...cabeza.encima],
      ...vestirPiernas(
        pickFrom(appearance.gender === 'female' ? PIERNAS_MUJER : PIERNAS, appearance.body),
        atuendo,
      ),
      armBack: atuendo.brazo,
      armFront: atuendo.brazo,
      forearmBack: ANTEBRAZO_ATRAS,
      forearmFront: ANTEBRAZO,
    },
    colors: {
      piel: pielDe(appearance.skinColor),
      pelo: pickFrom(PALETA.pelo, appearance.hairColor),
      ropa,
      ropa2: faja,
    },
  };
}

/** Color final de una forma, ya resuelto con la paleta del personaje. */
export const colorOf = (fill: Tinte, colors: Look['colors']): string =>
  fill === 'piel' || fill === 'pelo' || fill === 'ropa' || fill === 'ropa2'
    ? colors[fill]
    : PALETA[fill];

/**
 * El arma en la mano. Comparten silueta por categoria y varian de largo; las de
 * `ARMAS_PROPIAS` llevan la suya, sin estirar: su largo ya es el que es.
 */
export function weaponShapes({ id, category, reach }: ArmaVista): Shape[] {
  const propia = id === undefined ? undefined : ARMAS_PROPIAS[id];
  if (propia !== undefined) return propia;
  const largo = 0.75 + reach * 0.12;
  return ARMAS[category].map((shape) => ({ ...shape, d: scalePath(shape.d, largo) }));
}

/** Los colores de un arma suelta: el puno lleva una piel media, el resto son de paleta fija. */
export const COLORES_ARMA: Look['colors'] = {
  piel: PALETA.piel[2] ?? '#c68a5e',
  pelo: PALETA.trapo,
  ropa: PALETA.trapo,
  ropa2: PALETA.trapo,
};

/**
 * Un arma sola, fuera de la mano (el glosario): la misma que lleva el peleon. Los
 * punos no son un arma dibujada; sin esto saldrian con la silueta de las ligeras,
 * que es un cuchillo.
 */
export function formasArmaSuelta(id: string): Shape[] {
  if (id === FISTS.id) return PUNO;
  const { category, reach } = getWeapon(id);
  return weaponShapes({ id, category, reach });
}

/**
 * La caja de unas formas, en unidades de dibujo: lo justo para un viewBox. Cuenta
 * los puntos de las rutas (los de control tambien, que quedan cerca); los arcos son
 * ojos y remaches, siempre dentro de la silueta, y no cuentan.
 */
export function cajaFormas(shapes: Shape[]): { x: number; y: number; ancho: number; alto: number } {
  let izq = Infinity;
  let der = -Infinity;
  let arriba = Infinity;
  let abajo = -Infinity;
  for (const shape of shapes) {
    if (/[aA]/.test(shape.d)) continue;
    const numeros = (shape.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < numeros.length; i += 2) {
      const x = numeros[i] ?? 0;
      const y = numeros[i + 1] ?? 0;
      izq = Math.min(izq, x);
      der = Math.max(der, x);
      arriba = Math.min(arriba, y);
      abajo = Math.max(abajo, y);
    }
  }
  return { x: izq, y: arriba, ancho: der - izq, alto: abajo - arriba };
}

/**
 * Escala solo el eje x de una ruta: alarga el arma sin engordarla.
 *
 * Da por hecho que los numeros van en pares x,y, que es cierto para M/L/Q/Z.
 * En un arco (a/A) no lo es: siete parametros de los que solo dos son un punto.
 * Antes eso corrompia la forma en silencio; ahora revienta al escribirla.
 */
export function scaleForTest(d: string, factor = 2): string {
  return scalePath(d, factor);
}

function scalePath(d: string, factor: number): string {
  if (/[aA]/.test(d)) {
    throw new Error(`scalePath no sabe escalar arcos, y esta ruta lleva uno: ${d}`);
  }
  let index = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (raw) => {
    const value = Number(raw);
    // En una ruta los numeros van por pares x,y salvo en los arcos, que aqui no hay.
    const scaled = index++ % 2 === 0 ? value * factor : value;
    return String(Math.round(scaled * 100) / 100);
  });
}

/**
 * El arma que se lleva al retrato: la de mas alcance, que es la que mas luce.
 * Vive aqui porque es una decision de dibujo, y la tenian copiada la arena y
 * la ficha.
 */
export function armaVisible(ids: string[]): ArmaVista | undefined {
  const arma = ids.map(getWeapon).sort((a, b) => b.reach - a.reach)[0];
  if (arma === undefined) return undefined;
  // Siempre el mismo objeto por arma: con uno nuevo, el `memo` de Fighter no serviria.
  let vista = VISTAS.get(arma.id);
  if (vista === undefined) {
    vista = { id: arma.id, category: arma.category, reach: arma.reach };
    VISTAS.set(arma.id, vista);
  }
  return vista;
}

const VISTAS = new Map<string, ArmaVista>();
