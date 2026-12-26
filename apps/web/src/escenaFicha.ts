/**
 * El escenario de la ficha: el peleon de frente, respirando, con sus bichos echados
 * a los pies, y de vez en cuando una chuleria (las celebraciones del combate, con
 * cara socarrona). Tocar un arma se la pone en la mano y la usa; tocar una maña le
 * hace su gesto, el mismo que en el combate: para eso se pone en guardia y luego
 * vuelve a quedarse de frente. Puro Pixi y GSAP: el componente (`EscenaFicha.tsx`)
 * solo lo monta y le pasa los gestos.
 */
import { gsap } from 'gsap';
import { Container, Graphics, type Application } from 'pixi.js';
import { getSkill, getWeapon, type Appearance } from '@camorra/engine';
import { aEntero, TOKENS } from '@camorra/shared';
import {
  ANCA_ECHADA,
  cajaFormas,
  cajaMascota,
  COLORES_MASCOTA,
  formasMascota,
  MANO,
  TRAZO,
  type Expresion,
  type PartName,
} from './art/parts.js';
import { dibujarFormas, posar, setWeapon, type Rig } from './art/pixiRig.js';
import {
  animacion,
  CHULERIAS_FICHA,
  COMBATE,
  REST,
  type AnimName,
  type Frame,
  type Pose,
} from './art/poses.js';
import { attackAnim } from './fightScene.js';
import { drawActor, makeFloater, makeRing, weaponOf, type ActorView } from './pixiScene.js';
import { playAnimation, tocarFrames } from './timeline.js';

/** El lienzo, en px de dibujo. El CSS lo escala a lo que ocupe su columna. */
export const LIENZO_FICHA = { width: 600, height: 500 };

/** El borde de arriba del suelo. */
const SUELO = Math.round(LIENZO_FICHA.height * 0.8);

/**
 * Donde pisan: dentro de la franja del suelo, no sobre su canto. Con los pies en el
 * canto, el peleon parecia flotar por encima de la linea.
 */
const PISA = SUELO + 18;

/**
 * El tercer bicho no cabe en la fila: se echa un plano mas adelante, mas cerca de
 * quien mira, y se pinta por delante de todo.
 */
const PISA_DELANTE = SUELO + 52;

/** Px de lienzo por unidad de dibujo. El de combate es 1.75 en un lienzo de 420 de alto. */
const ESCALA = 2.8;

/** Los bichos, algo menores que el peleon: a su escala el jabali no cabia delante. */
const ESCALA_BICHO = 2.2;

/** Donde se planta el peleon, en fraccion del ancho. */
const SITIO_PELEON = 0.46;

/** Px que la ficha le quita al paso atras de la esquiva (ver `anima`). */
const ACORTA_ESQUIVA = 75;

/** Aire entre un bicho y el borde del lienzo. */
const MARGEN = 12;

/**
 * Donde se echa cada bicho: el primero delante del peleon, pegado al borde derecho;
 * el segundo detras, pegado al izquierdo, fuera de la esquiva (que lleva la cadera
 * 34 unidades atras: si no, el peleon le caia encima); el tercero, que entre el
 * peleon y el primero no cabe, un plano mas adelante (`PISA_DELANTE`), centrado en
 * ese hueco. Se mide cada uno, que el jabali ocupa el doble que el chucho.
 */
function sitioDeBicho(petId: string, i: number, delantero: number): number {
  const { delante, detras } = cajaMascota(petId, true);
  // Los de la derecha van vueltos (ver `miraAlPeleon`): el hocico, a la izquierda.
  if (i === 0) return LIENZO_FICHA.width - MARGEN - detras * ESCALA_BICHO;
  if (i === 1) return MARGEN + detras * ESCALA_BICHO;
  const hueco = (LIENZO_FICHA.width * SITIO_PELEON + delantero) / 2;
  return hueco + ((delante - detras) / 2) * ESCALA_BICHO;
}

/** Todos miran al peleon: solo el de la izquierda (el segundo) mira a la derecha. */
const miraAlPeleon = (i: number): 1 | -1 => (i === 1 ? 1 : -1);

const COLOR = {
  maña: 0xccaa33,
  cura: 0x44aa77,
  parada: 0x4477cc,
  esquiva: 0xf4efe4,
  rotulo: aEntero(TOKENS.papelClaro),
} as const;

/** Lo que dura cada gesto, en segundos: algo mas lento que en combate, que aqui se mira. */
const DURA: Partial<Record<AnimName, number>> = {
  attackRapida: 0.55,
  attackCruzado: 0.55,
  attackPatada: 0.65,
  attackPesada: 0.85,
  attackLarga: 0.8,
  attackArrojadiza: 0.75,
  evade: 0.7,
  block: 0.7,
  hit: 0.55,
};

/** De frente y con los brazos colgando: el retrato. El arma, recta en la mano. */
const FRENTE: Frame['parts'] = {
  ...REST.parts,
  torso: { rot: 0, x: 0, y: 0, giro: 0 },
  forearmFront: { rot: 0, muneca: 0, empuna: 0 },
};

/** Lo que tarda en ponerse en guardia antes de un gesto, y en volver de frente. */
const A_GUARDIA = 0.22;
const A_FRENTE = 0.45;

/**
 * Las chulerias de reposo, con su cara: sacar bola (la del combate) y las de la ficha
 * (`CHULERIAS_FICHA`). Ninguna despega los pies. `queda` es lo que sostiene la ultima
 * pose antes de volver de frente.
 */
const CHULERIAS: { frames: readonly Frame[]; dura: number; queda: number; cara: Expresion }[] = [
  { frames: animacion('victoryBiceps').frames, dura: 1.5, queda: 0.4, cara: 'socarrona' },
  { frames: CHULERIAS_FICHA.ven.frames, dura: 2.2, queda: 0, cara: 'socarrona' },
  { frames: CHULERIAS_FICHA.polvo.frames, dura: 2.0, queda: 0, cara: 'socarrona' },
  { frames: CHULERIAS_FICHA.soberbio.frames, dura: 2.8, queda: 0, cara: 'socarrona' },
];

/** Cada cuanto se rasca un bicho echado, en segundos. */
const ENTRE_RASCADAS = { min: 24, max: 36 };

/** Cada cuanto, en segundos, entre una chuleria y la siguiente. */
const ENTRE_CHULERIAS = { min: 6, max: 11 };

/** Lleva el rig a una pose con un tween: `posar`, pero sin salto. */
function haciaPose(rig: Rig, parts: Frame['parts'], dura: number): gsap.core.Timeline {
  const tl = gsap.timeline();
  const ease = 'power2.inOut';
  for (const [name, pose] of Object.entries(parts) as [PartName, Pose | undefined][]) {
    const node = rig.parts.get(name);
    const base = rig.base.get(name);
    if (node === undefined || base === undefined || pose === undefined) continue;
    const destino: gsap.TweenVars = {};
    if (pose.rot !== undefined) destino['rotation'] = pose.rot;
    if (pose.x !== undefined) destino['x'] = base.x + pose.x;
    if (pose.y !== undefined) destino['y'] = base.y + pose.y;
    tl.to(node, { ...destino, duration: dura, ease }, 0);
    if (pose.giro !== undefined) tl.to(rig.giro, { valor: pose.giro, duration: dura, ease }, 0);
    if (pose.muneca !== undefined)
      tl.to(rig.hand, { rotation: MANO + pose.muneca, duration: dura, ease }, 0);
    if (pose.empuna !== undefined) tl.to(rig.arma, { x: -pose.empuna, duration: dura, ease }, 0);
  }
  return tl;
}

export type Gesto = { tipo: 'arma'; id: string } | { tipo: 'mana'; id: string };

export interface EscenaFicha {
  hacer(gesto: Gesto): void;
  /** Cambia lo que lleva en la mano, sin gesto. */
  empunar(id: string): void;
  /** El bicho elegido se levanta en guardia; los demas, y el al soltarlo, se echan. */
  enfocarBicho(indice: number | null): void;
  /** Le cambia el aspecto ahi mismo: una nube de polvo, sale el nuevo y lo celebra. */
  vestir(appearance: Appearance): void;
  destruir(): void;
}

interface Datos {
  appearance: Appearance;
  slug: string;
  name: string;
  /** El arma que lleva en la mano al empezar: la mas vistosa, o los punos. */
  arma: string;
  pets: string[];
}

/** El decorado: papel hondo y un suelo de tinta suave con su canto. Quieto. */
function decorado(): Container {
  const c = new Container();
  const { width, height } = LIENZO_FICHA;
  c.addChild(
    new Graphics().rect(0, 0, width, height).fill(aEntero(TOKENS.papelHondo)),
    new Graphics().rect(0, SUELO, width, height - SUELO).fill(aEntero(TOKENS.tintaSuave)),
    new Graphics().rect(0, SUELO - 2, width, 4).fill(aEntero(TRAZO)),
  );
  return c;
}

interface BichoVista {
  root: Container;
  /** Lo que respira: el bicho entero, echado o de pie. */
  respira: Container;
  echado: Container;
  /** La pata de atras recogida, aparte, para rascarse. */
  anca: Container;
  dePie: Container;
  enPie: boolean;
  /** La altura a la que pisa: la fila, o el plano de delante. */
  pisa: number;
}

/**
 * Un bicho a los pies del peleon: echado, con el anca aparte para rascarse, y de pie
 * (el dibujo del combate) para cuando se le elige. Una sola sombra para los dos.
 */
function montarBicho(petId: string, x: number, pisa: number, mira: 1 | -1): BichoVista {
  const root = new Container();
  root.position.set(x, pisa);
  root.scale.x = mira;
  const { delante, detras } = cajaMascota(petId, true);
  const sombra = new Graphics()
    .ellipse(
      ((delante - detras) / 2) * ESCALA_BICHO,
      0,
      ((delante + detras) / 2) * ESCALA_BICHO * 0.95,
      8,
    )
    .fill({ color: aEntero(TRAZO), alpha: 0.22 });

  const formas = formasMascota(petId, true);
  const corte = ANCA_ECHADA[petId] ?? -1;
  const echado = new Container();
  const anca = new Container();
  if (corte < 0) {
    echado.addChild(dibujarFormas(formas, COLORES_MASCOTA));
  } else {
    const suya = formas.slice(corte, corte + 1);
    const caja = cajaFormas(suya);
    // Gira sobre su apoyo, atras y abajo: al rascarse la pata se levanta hacia la
    // cabeza. Sobre su centro no se notaba, que el anca es casi un circulo.
    anca.pivot.set(caja.x, caja.y + caja.alto);
    anca.position.copyFrom(anca.pivot);
    anca.addChild(dibujarFormas(suya, COLORES_MASCOTA));
    echado.addChild(
      dibujarFormas(formas.slice(0, corte), COLORES_MASCOTA),
      anca,
      dibujarFormas(formas.slice(corte + 1), COLORES_MASCOTA),
    );
  }
  const dePie = new Container();
  dePie.addChild(dibujarFormas(formasMascota(petId), COLORES_MASCOTA));
  dePie.alpha = 0;

  const respira = new Container();
  respira.scale.set(ESCALA_BICHO);
  respira.addChild(echado, dePie);
  root.addChild(sombra, respira);
  return { root, respira, echado, anca, dePie, enPie: false, pisa };
}

export function montarEscenaFicha(
  app: Application,
  datos: Datos,
  menosMovimiento: boolean,
  sinLetrero = false,
): EscenaFicha {
  const stage = app.stage;
  stage.addChild(decorado());

  // El mas grande delante, a la derecha, donde hay sitio; el mas chico detras, que
  // es donde cae la esquiva. `bichos` sigue el orden de la ficha: lo tocado lo busca
  // por su indice.
  const largo = (id: string) => {
    const { delante, detras } = cajaMascota(id, true);
    return delante + detras;
  };
  const pets = datos.pets.slice(0, 3);
  const puesto = pets
    .map((id, i) => ({ id, i }))
    .sort((a, b) => largo(b.id) - largo(a.id))
    .map(({ i }) => i);
  const primero = pets[puesto[0] ?? -1];
  const delantero =
    primero === undefined
      ? LIENZO_FICHA.width
      : sitioDeBicho(primero, 0, 0) - cajaMascota(primero, true).delante * ESCALA_BICHO;
  const bichos = pets.map((id, i) =>
    montarBicho(
      id,
      sitioDeBicho(id, puesto.indexOf(i), delantero),
      puesto.indexOf(i) === 2 ? PISA_DELANTE : PISA,
      miraAlPeleon(puesto.indexOf(i)),
    ),
  );
  // El de detras va antes que el peleon; el de delante y el del plano de delante, despues.
  const tercero = bichos[puesto[2] ?? -1];
  for (const [i, b] of bichos.entries())
    if (i !== puesto[0] && i !== puesto[2]) stage.addChild(b.root);

  let arma = datos.arma;
  const plantar = (appearance: Appearance): ActorView => {
    const v = drawActor({
      id: 'yo',
      name: datos.name,
      side: 'A',
      isPet: false,
      maxHp: 1,
      weapon: arma,
      appearance,
      slug: datos.slug,
      petId: null,
      home: { x: 0, y: 0 },
      facing: 1,
    });
    v.root.position.set(LIENZO_FICHA.width * SITIO_PELEON, PISA);
    v.body.scale.set(ESCALA);
    v.sombra.scale.set(ESCALA / 1.75);
    if (v.rig !== null) posar(v.rig, FRENTE);
    return v;
  };
  // `vestir` los cambia por los del aspecto nuevo.
  let view = plantar(datos.appearance);
  let rig = view.rig;
  stage.addChild(view.root);
  const delante = bichos[puesto[0] ?? -1];
  if (delante !== undefined) stage.addChild(delante.root);
  if (tercero !== undefined) stage.addChild(tercero.root);

  /** Pone una cara y apaga las demas. */
  const cara = (tl: gsap.core.Timeline, nombre: Expresion, at: number) => {
    if (rig === null) return;
    for (const [n, c] of rig.caras) tl.set(c, { alpha: n === nombre ? 1 : 0 }, at);
  };

  // El reposo: respira en bucle. Con menos movimiento, quieto.
  const respirar = () => {
    const tl = gsap.timeline({ repeat: -1, paused: menosMovimiento });
    playAnimation(tl, view, 'idle', 0, 2.4, 1);
    return tl;
  };
  let reposo = respirar();
  // Los bichos respiran, cada uno a su ritmo, y de vez en cuando se rascan.
  const respiros = bichos.map((b, i) =>
    gsap.to(b.respira.scale, {
      y: ESCALA_BICHO * 1.06,
      duration: 1.15 + i * 0.3,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      paused: menosMovimiento,
    }),
  );
  const rascadas: (gsap.core.Tween | null)[] = bichos.map(() => null);
  const rascar = (i: number) => {
    const b = bichos[i];
    if (b === undefined) return;
    if (!b.enPie) {
      // La pata sacude deprisa y el cuerpo se ladea hacia ella.
      const tl = gsap.timeline();
      tl.to(b.respira, { rotation: -0.06, duration: 0.15, ease: 'power2.out' }, 0);
      tl.to(b.anca, { rotation: -0.55, duration: 0.15, ease: 'power2.out' }, 0);
      tl.to(
        b.anca,
        { rotation: -0.3, duration: 0.07, ease: 'sine.inOut', yoyo: true, repeat: 13 },
        0.15,
      );
      tl.to(b.anca, { rotation: 0, duration: 0.2, ease: 'power2.inOut' }, 1.15);
      tl.to(b.respira, { rotation: 0, duration: 0.2, ease: 'power2.inOut' }, 1.15);
    }
    programarRascada(i, ENTRE_RASCADAS.min, ENTRE_RASCADAS.max);
  };
  const programarRascada = (i: number, min: number, max: number) => {
    if (menosMovimiento) return;
    rascadas[i] = gsap.delayedCall(min + Math.random() * (max - min), () => rascar(i));
  };
  // La primera, antes: que se vea sin esperar medio minuto.
  for (const i of bichos.keys()) programarRascada(i, 6 + i * 5, 16 + i * 5);

  function enfocarBicho(indice: number | null): void {
    for (const [i, b] of bichos.entries()) {
      const enPie = i === indice;
      if (enPie === b.enPie) continue;
      b.enPie = enPie;
      gsap.killTweensOf([b.echado, b.dePie, b.root]);
      if (menosMovimiento) {
        b.echado.alpha = enPie ? 0 : 1;
        b.dePie.alpha = enPie ? 1 : 0;
        continue;
      }
      // Se levanta (o se echa) de un respingo: sube un poco y cae ya cambiado.
      const tl = gsap.timeline();
      tl.to(b.root, { y: b.pisa - 12, duration: 0.12, ease: 'power2.out' }, 0);
      tl.set(b.echado, { alpha: enPie ? 0 : 1 }, 0.1);
      tl.set(b.dePie, { alpha: enPie ? 1 : 0 }, 0.1);
      tl.to(b.root, { y: b.pisa, duration: 0.16, ease: 'power2.in' }, 0.12);
    }
  }

  let gesto: gsap.core.Timeline | null = null;
  const efectos = new Container();
  stage.addChild(efectos);

  /** El letrero que flota sobre la cabeza, como en el combate. */
  const letrero = (tl: gsap.core.Timeline, texto: string, color: number, rotulo: boolean) => {
    if (sinLetrero) return;
    const t = makeFloater(texto, color, rotulo);
    // Junto a la cabeza, del lado al que mira: encima se salia del lienzo.
    t.position.set(Math.min(view.root.x + 100, LIENZO_FICHA.width - t.width / 2 - 36), 70);
    t.alpha = 0;
    efectos.addChild(t);
    tl.to(t, { alpha: 1, duration: 0.12 }, 0);
    if (!menosMovimiento) tl.to(t, { y: t.y - 30, duration: 1.1, ease: 'power2.out' }, 0);
    tl.to(t, { alpha: 0, duration: 0.3, onComplete: () => t.destroy() }, 1.0);
  };

  /** El aro de la maña, que se abre alrededor del pecho. */
  const aro = (tl: gsap.core.Timeline, color: number) => {
    const r = makeRing(color);
    r.position.set(view.root.x, PISA - 70 * ESCALA);
    efectos.addChild(r);
    tl.fromTo(
      r.scale,
      { x: 0.6, y: 0.6 },
      {
        x: menosMovimiento ? 1.6 : 2.6,
        y: menosMovimiento ? 1.6 : 2.6,
        duration: 0.6,
        ease: 'power2.out',
      },
      0,
    );
    tl.to(r, { alpha: 0, duration: 0.6, onComplete: () => r.destroy() }, 0);
  };

  const anima = (tl: gsap.core.Timeline, anim: AnimName, at: number): number => {
    const dura = DURA[anim] ?? 0.6;
    if (menosMovimiento) return at + dura;
    playAnimation(tl, view, anim, at, dura, 1, { arma });
    // En la ficha la esquiva se queda mas corta: la del combate lleva la cadera 34
    // unidades atras y, con el bicho de detras echado, el peleon le caia encima.
    if (anim === 'evade') {
      const casa = view.root.x;
      tl.to(view.root, { x: casa + ACORTA_ESQUIVA, duration: dura * 0.5, ease: 'power1.out' }, at);
      tl.to(view.root, { x: casa, duration: dura * 0.5, ease: 'power1.inOut' }, at + dura * 0.5);
    }
    return at + dura;
  };

  const golpe = (tl: gsap.core.Timeline, at: number, serie = 0) =>
    anima(tl, attackAnim(arma, serie), at);

  // Lo que se esta haciendo (un gesto o una chuleria) y la proxima chuleria.
  let siguiente: gsap.core.Tween | null = null;
  let ultima = -1;

  /** Para lo que hubiera, deja de respirar y abre una linea nueva. */
  function empezar(): gsap.core.Timeline {
    siguiente?.kill();
    gesto?.progress(1).kill();
    reposo.pause(0);
    const tl = gsap.timeline({
      onComplete: () => {
        if (menosMovimiento) return;
        reposo.restart();
        programar();
      },
    });
    gesto = tl;
    return tl;
  }

  function programar(): void {
    if (menosMovimiento || rig === null) return;
    const espera =
      ENTRE_CHULERIAS.min + Math.random() * (ENTRE_CHULERIAS.max - ENTRE_CHULERIAS.min);
    siguiente = gsap.delayedCall(espera, chuleria);
  }

  function chuleria(): void {
    if (rig === null) return;
    // Nunca la misma dos veces seguidas.
    let i = Math.floor(Math.random() * (CHULERIAS.length - 1));
    if (i >= ultima) i += 1;
    ultima = i;
    const c = CHULERIAS[i];
    if (c === undefined) return;
    const tl = empezar();
    cara(tl, c.cara, 0.1);
    tocarFrames(tl, rig, c.frames, 0, c.dura);
    const suelta = c.dura + c.queda;
    tl.add(haciaPose(rig, FRENTE, A_FRENTE), suelta);
    cara(tl, 'neutral', suelta + A_FRENTE * 0.6);
  }

  /** Los gestos del combate salen de la guardia: se pone en ella, lo hace y vuelve. */
  function enGuardia(tl: gsap.core.Timeline, cuerpo: gsap.core.Timeline): void {
    if (rig === null || menosMovimiento) {
      tl.add(cuerpo, 0);
      return;
    }
    cara(tl, 'neutral', 0);
    tl.add(haciaPose(rig, COMBATE.parts, A_GUARDIA), 0);
    tl.add(cuerpo, A_GUARDIA);
    tl.add(haciaPose(rig, FRENTE, A_FRENTE), A_GUARDIA + cuerpo.duration() + 0.35);
  }

  function hacer(g: Gesto): void {
    const tl = empezar();

    if (g.tipo === 'arma') {
      arma = g.id;
      if (view.rig !== null) setWeapon(view.rig, weaponOf(arma));
      letrero(tl, getWeapon(g.id).name, COLOR.rotulo, true);
      const cuerpo = gsap.timeline();
      golpe(cuerpo, 0);
      enGuardia(tl, cuerpo);
      return;
    }

    const skill = getSkill(g.id);
    aro(tl, COLOR.maña);
    letrero(tl, skill.name, COLOR.maña, false);
    const c = gsap.timeline();
    switch (skill.effect.kind) {
      case 'afterDodge':
        anima(c, 'evade', 0);
        break;
      case 'block':
      case 'armor':
        anima(c, 'block', 0);
        break;
      case 'lastStand':
        anima(c, 'hit', 0);
        break;
      case 'counter': {
        const fin = anima(c, 'evade', 0);
        golpe(c, fin - 0.15);
        break;
      }
      case 'flurry': {
        let at = 0;
        for (let i = 0; i < 3; i++) at = golpe(c, at, i) - 0.2;
        break;
      }
      case 'disarm':
        anima(c, 'attackPatada', 0);
        break;
      case 'firstBlow':
        golpe(c, 0);
        break;
      // Las de disparo (Resuello, Trago Largo) no tienen gesto propio: el aro y su nombre.
      default:
        if (skill.effect.kind === 'heal') aro(tl, COLOR.cura);
        break;
    }
    // Las de disparo no se mueven: no hace falta ponerse en guardia.
    if (c.duration() > 0) enGuardia(tl, c);
    // Sin animacion, la linea dura lo que el letrero.
    tl.to({}, { duration: 1.3 }, 0);
  }

  programar();

  function empunar(id: string): void {
    if (id === arma) return;
    arma = id;
    if (view.rig !== null) setWeapon(view.rig, weaponOf(arma));
  }

  /** Bocanadas que se abren desde el cuerpo y tapan el cambio. */
  const polvareda = (tl: gsap.core.Timeline) => {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const angulo = (i / n) * Math.PI * 2;
      const lejos = i % 2 === 0 ? 1 : 0.55;
      const nube = new Graphics()
        .circle(0, 0, 46)
        .fill(aEntero(TOKENS.papelClaro))
        .stroke({ width: 4, color: aEntero(TRAZO) });
      const x = view.root.x + Math.cos(angulo) * 55 * lejos;
      const y = PISA - 62 * ESCALA + Math.sin(angulo) * 120 * lejos;
      nube.position.set(x, y);
      nube.scale.set(0);
      efectos.addChild(nube);
      tl.to(nube.scale, { x: 1.15, y: 1.15, duration: 0.16, ease: 'power2.out' }, 0);
      tl.to(
        nube,
        {
          x: x + Math.cos(angulo) * 80,
          y: y + Math.sin(angulo) * 60 - 20,
          duration: 0.5,
          ease: 'power2.out',
        },
        0.2,
      );
      tl.to(nube.scale, { x: 0, y: 0, duration: 0.42, ease: 'power1.in' }, 0.26);
      tl.call(() => nube.destroy(), [], 0.72);
    }
  };

  function vestir(appearance: Appearance): void {
    const tl = empezar();
    reposo.kill();
    const antes = view.root;
    view = plantar(appearance);
    rig = view.rig;
    stage.addChildAt(view.root, stage.getChildIndex(antes));
    reposo = respirar();
    if (menosMovimiento || rig === null) {
      antes.destroy({ children: true });
      return;
    }
    // Parado hasta que acabe la celebracion: `empezar` lo echa a andar.
    reposo.pause(0);
    polvareda(tl);
    view.root.visible = false;
    tl.call(
      (nuevo: Container) => {
        antes.destroy({ children: true });
        nuevo.visible = true;
      },
      [view.root],
      0.2,
    );
    tl.fromTo(
      view.root.scale,
      { x: 1.12, y: 0.84 },
      { x: 1, y: 1, duration: 0.55, ease: 'elastic.out(1, 0.5)' },
      0.24,
    );
    const at = 0.75;
    cara(tl, 'alegria', at);
    tocarFrames(tl, rig, animacion('victoryBiceps').frames, at, 1.3);
    tl.add(haciaPose(rig, FRENTE, A_FRENTE), at + 1.7);
    cara(tl, 'neutral', at + 1.7 + A_FRENTE * 0.6);
  }

  return {
    hacer,
    empunar,
    vestir,
    enfocarBicho,
    destruir() {
      siguiente?.kill();
      for (const r of rascadas) r?.kill();
      gesto?.kill();
      reposo.kill();
      for (const r of respiros) r.kill();
    },
  };
}
