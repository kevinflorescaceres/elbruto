/**
 * El mismo peleon, montado como rig de contenedores Pixi. Cada parte es un
 * Container colocado en su articulacion: girarlo gira todo lo que cuelga.
 *
 * Comparte rutas y paleta con `Fighter.tsx` (PLAN.md fase 5).
 */
import { Container, Graphics } from 'pixi.js';
import type { Appearance } from '@camorra/engine';
import {
  brazoAtrasDelante,
  brazoDelanteLejano,
  colorOf,
  EXPRESIONES,
  GIROS,
  GROSOR,
  MANO,
  pasoDeGiro,
  lookFrom,
  PUNO,
  TRAZO,
  weaponShapes,
  profundidad,
  Z_DELANTE,
  Z_LEJANO,
  Z_ORDER,
  type Expresion,
  type Look,
  type PartName,
  type Shape,
  type ArmaVista,
} from './parts.js';
import { REST } from './poses.js';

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
}

export function buildRig(appearance: Appearance, slug: string, weapon?: ArmaVista): Rig {
  const look = lookFrom(appearance, slug);
  const parts = new Map<PartName, Container>();
  const caras = new Map<Expresion, Container>();
  const torsos: Graphics[] = [];
  const cabezas: Graphics[][] = GIROS.map(() => []);
  const root = new Container();

  for (const spec of look.rig) {
    const node = new Container();
    const pose = REST.parts[spec.name] ?? {};
    node.x = spec.at[0] + (pose.x ?? 0);
    node.y = spec.at[1] + (pose.y ?? 0);
    node.rotation = pose.rot ?? 0;
    node.zIndex = profundidad(spec.name);
    node.sortableChildren = true;

    // La cabeza va en capas para poder cambiarle la cara (ver `cabezaPorCapas`).
    const shapes = spec.name === 'head' ? undefined : look.parts[spec.name];
    if (spec.name === 'head') {
      // Una por paso de giro; solo se ve la del paso en que esta el torso.
      const porPaso = (capa: (i: number) => Shape[]): Container => {
        const grupo = new Container();
        for (const i of look.cabezas.keys()) {
          const g = grupo.addChild(drawShapes(capa(i), look.colors));
          g.visible = i === pasoDeGiro(0);
          cabezas[i]?.push(g);
        }
        return grupo;
      };
      const pieza = (i: number) => look.cabezas[i] ?? look.cabeza;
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

  for (const spec of look.rig) {
    const node = parts.get(spec.name);
    if (node === undefined) continue;
    if (spec.parent === null) root.addChild(node);
    else parts.get(spec.parent)?.addChild(node);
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
  };
  setWeapon(rig, weapon);
  root.onRender = () => {
    girarTorso(rig);
    ordenarBrazoAtras(rig);
  };
  return rig;
}

/** Enciende el torso y la cabeza del paso de giro que toca. Corre antes de cada pintado. */
export function girarTorso(rig: Rig): void {
  const paso = pasoDeGiro(rig.giro.valor);
  for (const [i, torso] of rig.torsos.entries()) {
    const visible = i === paso;
    if (torso.visible !== visible) torso.visible = visible;
  }
  for (const [i, capas] of rig.cabezas.entries()) {
    for (const capa of capas) {
      const visible = i === paso;
      if (capa.visible !== visible) capa.visible = visible;
    }
  }
}

/**
 * Pone el brazo de atras delante o detras del torso segun la pose que tenga
 * en este fotograma (ver `brazoAtrasDelante`). Corre antes de cada pintado,
 * asi que da igual que animacion, o cuantas a la vez, movieron el brazo.
 */
export function ordenarBrazoAtras(rig: Rig): void {
  const brazo = rig.parts.get('armBack');
  const antebrazo = rig.parts.get('forearmBack');
  const base = rig.base.get('armBack');
  if (brazo === undefined || antebrazo === undefined || base === undefined) return;
  const delante = brazoAtrasDelante(
    brazo.x - base.x,
    brazo.rotation,
    antebrazo.rotation,
    rig.giro.valor,
  );
  const z = delante ? Z_DELANTE : profundidad('armBack');
  // Cambiar el zIndex reordena el padre: solo cuando cambia de verdad.
  if (brazo.zIndex !== z) brazo.zIndex = z;
  // Con el torso girado, el brazo del arma es el lejano (ver `Z_LEJANO`).
  const delanteBrazo = rig.parts.get('armFront');
  const zDelante = brazoDelanteLejano(rig.giro.valor) ? Z_LEJANO : profundidad('armFront');
  if (delanteBrazo !== undefined && delanteBrazo.zIndex !== zDelante) {
    delanteBrazo.zIndex = zDelante;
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
