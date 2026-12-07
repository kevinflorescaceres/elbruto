/**
 * El mismo peleon, montado como rig de contenedores Pixi. Cada parte es un
 * Container colocado en su articulacion: girarlo gira todo lo que cuelga.
 *
 * Comparte rutas y paleta con `Fighter.tsx` (PLAN.md fase 5).
 */
import { Container, Graphics } from 'pixi.js';
import type { Appearance } from '@camorra/engine';
import {
  botaEspejada,
  capaDe,
  estaTumbado,
  colorOf,
  EXPRESIONES,
  GIROS,
  GROSOR,
  hombrosGirados,
  MANO,
  pasoDeGiro,
  lookFrom,
  PUNO,
  TRAZO,
  weaponShapes,
  profundidad,
  Z_ORDER,
  type Expresion,
  type Look,
  type PartName,
  type Shape,
  type ArmaVista,
} from './parts.js';
import { REST, type Frame } from './poses.js';

function drawShapes(shapes: Shape[], colors: Look['colors']): Graphics {
  const svg = shapes
    .map(
      (shape) =>
        `<path d="${shape.d}" fill="${shape.trazo === undefined ? colorOf(shape.fill, colors) : 'none'}"` +
        (shape.stroke === false
          ? ' stroke="none"'
          : ` stroke="${shape.trazo === undefined ? TRAZO : colorOf(shape.fill, colors)}"` +
            ` stroke-width="${shape.trazo ?? GROSOR}" stroke-linejoin="round" stroke-linecap="round"`) +
        ' />',
    )
    .join('');
  return new Graphics().svg(`<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`);
}

export interface Rig {
  root: Container;
  parts: Map<PartName, Container>;
  /** La mano derecha: aqui se cuelga y se cambia el arma. */
  hand: Container;
  /**
   * El arma, dentro de la mano: se desliza por ella (`empuna` en la pose) cuando
   * la mano sube por el mango para coger el arma a dos manos.
   */
  arma: Container;
  colors: Look['colors'];
  /** Reposo de cada articulacion: las animaciones suman sus x/y sobre esto. */
  base: Map<PartName, { x: number; y: number }>;
  /**
   * Una Graphics por expresion, todas ya montadas en la cabeza y solo una a la
   * vista (`alpha` 1). Cambiar de cara es apagar una y encender otra: crearlas
   * sobre la marcha dejaria la escena a medias al saltar o repetir.
   */
  caras: Map<Expresion, Container>;
  /**
   * Una Graphics por paso de `GIROS`, como las caras: solo una a la vista.
   * La linea de tiempo anima `giro.valor` y el pintado elige el torso.
   */
  torsos: Graphics[];
  /**
   * La cabeza en cada paso de `GIROS`: las capas de ese paso (debajo, la de
   * cada cara y encima). Cada cara es un `Container` con una por paso, asi el
   * gesto se enciende y se apaga igual gire o no.
   */
  cabezas: Graphics[][];
  giro: { valor: number };
  /** El `tumbado` de la cadera: lo anima la linea de tiempo, como el giro. */
  tumbado: { valor: number };
  /**
   * Entre el torso y cada brazo, un contenedor que lleva el hombro adonde lo
   * deja el giro del torso (`colocarHombros`). Las poses solo dicen lo que da
   * de si el hombro; el giro lo pone el pintado, en todas las animaciones.
   */
  hombros: Map<Brazo, Container>;
}

type Brazo = 'armFront' | 'armBack';
const esBrazo = (name: PartName): name is Brazo => name === 'armFront' || name === 'armBack';

export function buildRig(appearance: Appearance, slug: string, weapon?: ArmaVista): Rig {
  const look = lookFrom(appearance, slug);
  const parts = new Map<PartName, Container>();
  const caras = new Map<Expresion, Container>();
  const torsos: Graphics[] = [];
  // Una por paso de giro y, la ultima, la de un cuarto (`PASO_CUARTO`).
  const cabezas: Graphics[][] = [...GIROS, 'cuarto'].map(() => []);
  const root = new Container();

  for (const spec of look.rig) {
    const node = new Container();
    const pose = REST.parts[spec.name] ?? {};
    node.x = spec.at[0] + (pose.x ?? 0);
    node.y = spec.at[1] + (pose.y ?? 0);
    node.rotation = pose.rot ?? 0;
    node.zIndex = capaDe(spec.name);
    node.sortableChildren = true;

    // La cabeza va en capas para poder cambiarle la cara (ver `cabezaPorCapas`).
    const shapes = spec.name === 'head' ? undefined : look.parts[spec.name];
    if (spec.name === 'head') {
      // Una por paso de giro; solo se ve la del paso en que esta el torso.
      const porPaso = (capa: (i: number) => Shape[]): Container => {
        const grupo = new Container();
        for (const i of cabezas.keys()) {
          const g = grupo.addChild(drawShapes(capa(i), look.colors));
          g.visible = i === pasoDeGiro(0);
          cabezas[i]?.push(g);
        }
        return grupo;
      };
      const pieza = (i: number) =>
        i === PASO_CUARTO ? look.cuarto : (look.cabezas[i] ?? look.cabeza);
      const capas = [
        porPaso((i) => pieza(i).debajo),
        ...EXPRESIONES.map((e) => {
          const cara = porPaso((i) => pieza(i).caras[e]);
          cara.alpha = e === 'neutral' ? 1 : 0;
          caras.set(e, cara);
          return cara;
        }),
        porPaso((i) => pieza(i).encima),
      ];
      // Todas a la misma profundidad: con `sortableChildren` el orden de alta
      // decide, y es el de pintado.
      for (const capa of capas) {
        capa.zIndex = profundidad(spec.name);
        node.addChild(capa);
      }
    } else if (spec.name === 'torso') {
      // Un torso por paso de giro, todos a la misma profundidad; solo uno a la vista.
      for (const [i, formas] of look.torsos.entries()) {
        const torso = node.addChild(drawShapes(formas, look.colors));
        torso.zIndex = profundidad(spec.name);
        torso.visible = i === pasoDeGiro(0);
        torsos.push(torso);
      }
    } else if (shapes !== undefined) {
      const graphics = node.addChild(drawShapes(shapes, look.colors));
      graphics.zIndex = profundidad(spec.name);
    }

    parts.set(spec.name, node);
  }

  const hombros = new Map<Brazo, Container>();
  for (const spec of look.rig) {
    const node = parts.get(spec.name);
    if (node === undefined) continue;
    if (spec.parent === null) {
      root.addChild(node);
      continue;
    }
    const padre = parts.get(spec.parent);
    if (!esBrazo(spec.name)) {
      padre?.addChild(node);
      continue;
    }
    // La capa del brazo la lleva su hombro, que es el hijo del torso.
    const hombro = new Container();
    hombro.zIndex = node.zIndex;
    hombro.addChild(node);
    padre?.addChild(hombro);
    hombros.set(spec.name, hombro);
  }

  const hand = new Container();
  hand.y = 16;
  hand.rotation = MANO;
  hand.zIndex = Z_ORDER.length;
  parts.get('forearmFront')?.addChild(hand);
  // El puno siempre encima del arma, que se cambia sin tocarlo.
  const arma = hand.addChild(new Container());
  hand.addChild(drawShapes(PUNO, look.colors));

  const base = new Map(look.rig.map((spec) => [spec.name, { x: spec.at[0], y: spec.at[1] }]));
  const rig: Rig = {
    root,
    parts,
    hand,
    arma,
    colors: look.colors,
    base,
    caras,
    torsos,
    cabezas,
    giro: { valor: 0 },
    tumbado: { valor: 0 },
    hombros,
  };
  setWeapon(rig, weapon);
  root.onRender = () => {
    girarTorso(rig);
    colocarHombros(rig);
    ordenarBrazos(rig);
    espejarBota(rig);
  };
  return rig;
}

/** La cabeza a un cuarto va tras las de los pasos de giro (ver `cabezas` en el rig). */
const PASO_CUARTO = GIROS.length;

/**
 * Enciende el torso y la cabeza del paso de giro que toca; tumbado, la cabeza a
 * un cuarto (`Look.cuarto`). Corre antes de cada pintado.
 */
export function girarTorso(rig: Rig): void {
  const paso = pasoDeGiro(rig.giro.valor);
  for (const [i, torso] of rig.torsos.entries()) {
    const visible = i === paso;
    if (torso.visible !== visible) torso.visible = visible;
  }
  const pasoCabeza = estaTumbado(rig.tumbado.valor) ? PASO_CUARTO : paso;
  for (const [i, capas] of rig.cabezas.entries()) {
    for (const capa of capas) {
      const visible = i === pasoCabeza;
      if (capa.visible !== visible) capa.visible = visible;
    }
  }
}

/**
 * Pone cada brazo a su capa segun el giro del torso en este fotograma (ver
 * `capaDe`). Corre antes de cada pintado, asi que da igual que animacion, o
 * cuantas a la vez, giraron el torso.
 */
export function ordenarBrazos(rig: Rig): void {
  for (const [name, hombro] of rig.hombros) {
    const z = capaDe(name, rig.giro.valor, rig.tumbado.valor);
    // Cambiar el zIndex reordena el padre: solo cuando cambia de verdad.
    if (hombro.zIndex !== z) hombro.zIndex = z;
  }
  // La cabeza tambien cambia de capa, tumbada (ver `capaDe`).
  const cabeza = rig.parts.get('head');
  const z = capaDe('head', rig.giro.valor, rig.tumbado.valor);
  if (cabeza !== undefined && cabeza.zIndex !== z) cabeza.zIndex = z;
}

/** Espeja la bota de atras si esta tumbado (`botaEspejada`). Corre antes de cada pintado. */
export function espejarBota(rig: Rig): void {
  const pierna = rig.parts.get('legBack');
  if (pierna === undefined) return;
  const x = botaEspejada('legBack', rig.tumbado.valor) ? -1 : 1;
  if (pierna.scale.x !== x) pierna.scale.x = x;
  // Y la pone encima de la otra (`capaDe`): tumbado, es la que tenemos mas cerca.
  const z = capaDe('legBack', rig.giro.valor, rig.tumbado.valor);
  if (pierna.zIndex !== z) pierna.zIndex = z;
}

/**
 * Lleva cada hombro adonde lo deja el giro del torso (`hombrosGirados`): con el
 * torso girado, los dos se juntan hacia el centro. Corre antes de cada pintado,
 * como `girarTorso`, asi que vale para cualquier animacion que gire el torso,
 * no solo para las que lo traian calculado en sus fotogramas.
 */
export function colocarHombros(rig: Rig): void {
  const delante = rig.base.get('armFront')?.x ?? 0;
  const atras = rig.base.get('armBack')?.x ?? 0;
  const corrido = hombrosGirados(delante, atras, rig.giro.valor);
  const x = { armFront: corrido.delante, armBack: corrido.atras };
  for (const [name, hombro] of rig.hombros) {
    if (hombro.x !== x[name]) hombro.x = x[name];
  }
}

/**
 * Pone el rig en una pose de una vez, sin animar: el combate empieza con los
 * peleones ya en guardia (`COMBATE`). La linea de tiempo anima desde ahi.
 */
export function posar(rig: Rig, parts: Frame['parts']): void {
  for (const [name, pose] of Object.entries(parts) as [PartName, (typeof parts)[PartName]][]) {
    const node = rig.parts.get(name);
    const base = rig.base.get(name);
    if (node === undefined || base === undefined || pose === undefined) continue;
    if (pose.rot !== undefined) node.rotation = pose.rot;
    if (pose.x !== undefined) node.x = base.x + pose.x;
    if (pose.y !== undefined) node.y = base.y + pose.y;
    if (pose.giro !== undefined) rig.giro.valor = pose.giro;
    if (pose.tumbado !== undefined) rig.tumbado.valor = pose.tumbado;
    if (pose.muneca !== undefined) rig.hand.rotation = MANO + pose.muneca;
    if (pose.empuna !== undefined) rig.arma.x = -pose.empuna;
  }
}

/** Formas sueltas del arte (los cascos de una vasija), con su trazo de tinta. */
export function dibujarFormas(shapes: Shape[], colors: Look['colors']): Graphics {
  return drawShapes(shapes, colors);
}

/** El arma sola, como la lleva la mano: para la que sale volando y queda en el suelo. */
export function dibujarArma(weapon: ArmaVista, colors: Look['colors']): Graphics {
  return drawShapes(weaponShapes(weapon), colors);
}

/** Cambia el arma sin rehacer el rig. El puno, que va encima, no se toca. */
export function setWeapon(rig: Rig, weapon: ArmaVista | undefined): void {
  rig.arma.removeChildren().forEach((child) => child.destroy());
  if (weapon !== undefined) {
    rig.arma.addChild(drawShapes(weaponShapes(weapon), rig.colors));
  }
}
