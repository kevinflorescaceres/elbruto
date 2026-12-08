/**
 * Animaciones del rig, como tablas de keyframes (PLAN.md fase 5). Puro: datos,
 * ni Pixi ni GSAP. El renderer interpola entre frames y estira la animacion a
 * lo que dure el evento.
 *
 * Rotaciones en radianes. Una parte cuelga hacia abajo en reposo (rot 0), asi
 * que girar a negativo la lleva hacia delante y a positivo hacia atras.
 *
 * OJO: eso vale para lo que cuelga (brazos, piernas). El TORSO apunta hacia
 * ARRIBA, asi que en el se invierte: negativo lo lleva hacia delante y positivo
 * hacia atras. Seguir la regla de arriba al pie de la letra es lo que tumbaba
 * al muerto sobre sus propias piernas en vez de de espaldas.
 *
 * "Delante" es siempre hacia el rival: el cuerpo se voltea con `facing`, asi
 * que el +x local apunta al contrario en los dos bandos.
 */
import { mulberry32 } from '@camorra/engine';
import {
  ANTEBRAZO_HASTA_PUNO,
  LARGO_BRAZO,
  girar,
  hombrosGirados,
  MANO,
  type PartName,
} from './parts.js';

export interface Pose {
  rot?: number;
  x?: number;
  y?: number;
  /**
   * Solo el torso: cuanto gira hacia el rival, de 0 a 1, o hacia atras, en
   * negativo (ver `GIROS` en parts.ts).
   */
  giro?: number;
  /** Solo el antebrazo de delante: lo que gira la mano del arma sobre `MANO`. */
  muneca?: number;
  /** Solo el antebrazo de delante: lo que ha subido la mano por el mango del arma. */
  empuna?: number;
  /**
   * Solo la cadera: 1 si esta tumbado boca arriba (la muerte). Se anima como el
   * giro y cuenta a partir de 0.5: el brazo lejano pasa detras del torso y la
   * bota de atras se espeja, para que las dos miren al cielo (ver `capaDe` y
   * `botaEspejada` en parts.ts).
   */
  tumbado?: number;
}

export interface Frame {
  /** Momento dentro de la animacion, de 0 a 1. */
  t: number;
  /**
   * Curva con la que se LLEGA a este frame, en el vocabulario de GSAP
   * ('power4.in', 'expo.in'...). Es solo un nombre: este modulo sigue sin
   * saber de GSAP. Sin ella, 'power1.inOut'.
   */
  ease?: string;
  parts: Partial<Record<PartName, Pose>>;
}

export interface Animation {
  frames: Frame[];
  loop?: boolean;
  /**
   * Momento del impacto, de 0 a 1. La linea de tiempo estira la animacion para
   * que este frame caiga al final del turno de ataque, justo cuando el rival
   * acusa el golpe; lo que va despues (la recuperacion) pisa el turno siguiente.
   */
  contacto?: number;
  /**
   * Parte de la animacion que suena ANTES de su turno, de 0 a 1. Para gestos
   * que tienen que estar hechos cuando llega el golpe: una guardia que sube
   * despues del choque no para nada.
   */
  adelanto?: number;
  /**
   * Lo que pega. Sin el, el brazo de delante, que es el que lleva el arma. La
   * patada de Desjarrete pega con la pierna de delante.
   */
  brazo?: Pegador;
}

/** El miembro que da el golpe. */
export type Pegador = 'armFront' | 'armBack' | 'legFront';

export type AnimName =
  | 'idle'
  | 'walk'
  | 'attackRapida'
  | 'attackPesada'
  | 'attackLarga'
  | 'attackArrojadiza'
  | 'attackCruzado'
  | 'attackPatada'
  | 'hit'
  | 'evade'
  | 'block'
  | 'throw'
  | 'death'
  | 'victory'
  | 'victoryBiceps'
  | 'victorySalto'
  | 'victoryChulo';

/**
 * Donde y cuando cae la esquiva: detras de donde estaba, en el sistema del rig.
 * Si va a contraatacar se queda ahi (ver `ESQUIVA_DE_CONTRA`).
 */
export const ESQUIVA_CAE = { t: 0.5, x: -34 } as const;

/** Reposo: todo a cero. Sirve de base a la que volver. */
export const REST: Frame = {
  t: 0,
  parts: {
    hips: { rot: 0, x: 0, y: 0 },
    torso: { rot: 0, x: 0, y: 0 },
    head: { rot: 0 },
    armBack: { rot: 0 },
    forearmBack: { rot: 0 },
    armFront: { rot: 0 },
    forearmFront: { rot: 0 },
    legBack: { rot: 0 },
    legFront: { rot: 0 },
    shinBack: { rot: 0 },
    shinFront: { rot: 0 },
  },
};

/**
 * La guardia de combate: el peleon entre golpe y golpe. El torso, girado tres
 * cuartos hacia el rival (`giro` 0.5): de frente, con los brazos colgando, se
 * leia como alguien esperando el autobus, y el giro de cada golpe salia de la
 * nada. El brazo libre en guardia baja, el puno a la altura del pecho; el del
 * arma, con el codo un poco adelantado y el arma apuntando al rival; y las
 * piernas algo abiertas, asentado.
 *
 * Las animaciones salen de aqui y vuelven aqui (ver `enGuardia`), salvo la
 * muerte y la victoria. La ficha sigue en `REST`: es un retrato, no un combate.
 */
export const COMBATE: Frame = {
  t: 0,
  parts: {
    ...REST.parts,
    torso: { rot: 0, x: 0, y: 0, giro: 0.5 },
    armBack: { rot: -0.5, x: 0, y: 0 },
    forearmBack: { rot: -1.7 },
    armFront: { rot: -0.55, x: 0, y: 0 },
    forearmFront: { rot: -1.0, muneca: 0.9, empuna: 0 },
    legBack: { rot: 0.12 },
    legFront: { rot: -0.12 },
  },
};

/*
 * El brazo que no pega no cuelga muerto: sube a tapar la barbilla mientras el
 * otro carga y, al soltar el golpe, se recoge contra el pecho. Es el contrapeso
 * del giro del torso, y lo que hace que el golpe parezca de todo el cuerpo.
 *
 * Con el torso girado hacia delante (rot negativa), el brazo cuelga ya un poco
 * adelantado: por eso la recogida tiene MENOS rotacion que la guardia, no mas.
 * El puno se queda a la altura de la mandibula y a un lado: delante de la cara
 * tapaba la boca, y con ella el gesto de esfuerzo.
 */
const GUARDIA: Partial<Record<PartName, Pose>> = {
  armBack: { rot: -0.45, x: 0 },
  forearmBack: { rot: -1.75 },
};
const RECOGIDA: Partial<Record<PartName, Pose>> = {
  armBack: { rot: -0.15, x: 0 },
  forearmBack: { rot: -2.05 },
};
/** La misma guardia para el brazo de delante, cuando pega el de atras. */
const GUARDIA_DELANTE: Partial<Record<PartName, Pose>> = {
  armFront: { rot: -0.7 },
  forearmFront: { rot: -1.9 },
};
const RECOGIDA_DELANTE: Partial<Record<PartName, Pose>> = {
  armFront: { rot: -0.15 },
  forearmFront: { rot: -2.4 },
};
const BRAZO_ATRAS_SUELTO: Partial<Record<PartName, Pose>> = {
  armBack: { rot: 0, x: 0, y: 0 },
  forearmBack: { rot: 0 },
};

/**
 * Pone el brazo libre en guardia durante un ataque del brazo de delante: sube
 * con la carga, se recoge en el contacto y el sosten, y baja en la vuelta. El
 * primer frame no lo toca, para que arranque desde donde este.
 */
function conGuardia(anim: Animation): Animation {
  const i = anim.frames.findIndex((f) => f.t === anim.contacto);
  const frames = anim.frames.map((frame, j): Frame => {
    if (j === 0) return frame;
    const extra = j === anim.frames.length - 1 ? BRAZO_ATRAS_SUELTO : j < i ? GUARDIA : RECOGIDA;
    return { ...frame, parts: { ...frame.parts, ...extra } };
  });
  return { ...anim, frames };
}

/**
 * Lo que da de si un hombro: se adelanta hacia el mango o hacia el golpe, pero sin despegarse
 * del torso. Mas que esto y el brazo se lee suelto, como un palo clavado.
 */
const JUEGO_HOMBRO = 4;

/** Del hombro al puno con el brazo casi estirado: estirado del todo se lee rigido. */
const ALCANCE = (LARGO_BRAZO + ANTEBRAZO_HASTA_PUNO) * 0.97;

/** La rotacion del rig que hace colgar una parte en la direccion (vx, vy). */
const rumbo = (vx: number, vy: number) => Math.atan2(-vx, vy);

/** El mismo angulo, a menos de media vuelta de `cerca`: interpolado, no da la vuelta entera. */
const junto = (rot: number, cerca: number) =>
  rot + Math.round((cerca - rot) / (2 * Math.PI)) * 2 * Math.PI;

/** El hombro de delante de una complexion media: con el se disenan los golpes a dos manos. */
const HOMBRO_TIPO = { x: 17, y: -25 };

/**
 * La pose del brazo del arma para un golpe a dos manos, dicha como se piensa:
 * donde esta el puno (en el sistema del torso) y hacia donde apunta el arma en
 * pantalla (0 al rival, positivo hacia abajo), con el torso girado `giro` e
 * inclinado `inclina`. El brazo llega al puno desde su hombro con el codo
 * abajo, y la muneca orienta el arma. La otra mano la pone `aDosManos`.
 */
function manos(p: {
  x: number;
  y: number;
  apunta: number;
  giro: number;
  inclina: number;
}): Partial<Record<PartName, Pose>> {
  const hombro = {
    x: HOMBRO_TIPO.x + hombrosGirados(HOMBRO_TIPO.x, -HOMBRO_TIPO.x, p.giro).delante,
    y: HOMBRO_TIPO.y,
  };
  const { brazo, antebrazo } = dosHuesos(p.x - hombro.x, p.y - hombro.y, 0, 0);
  const redondo = (n: number) => Math.round(n * 100) / 100;
  return {
    armFront: { rot: redondo(brazo) },
    forearmFront: {
      rot: redondo(antebrazo),
      muneca: redondo(enVuelta(p.apunta - p.inclina - (brazo + antebrazo) - MANO)),
    },
  };
}

/** Un angulo en (-pi, pi]. */
const enVuelta = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Brazo y antebrazo (rotaciones del rig) que llevan el puno a (vx, vy) desde el
 * hombro, con el codo abajo. Si no llega, el brazo estirado hacia alli. Las
 * rotaciones quedan a menos de media vuelta de las de antes, para que al
 * interpolar el brazo no de la vuelta entera.
 */
function dosHuesos(
  vx: number,
  vy: number,
  antesBrazo: number,
  antesAntebrazo: number,
): { brazo: number; antebrazo: number } {
  const a = LARGO_BRAZO;
  const b = ANTEBRAZO_HASTA_PUNO;
  const d = Math.min(Math.hypot(vx, vy), ALCANCE);
  // Dos huesos: el angulo en el hombro por el teorema del coseno.
  const abre = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const recto = rumbo(vx, vy);
  // De las dos soluciones, la del codo mas bajo.
  const [bajo] = [recto + abre, recto - abre]
    .map((rot) => [rot, girar(0, a, rot)[1]] as const)
    .sort((p, q) => q[1] - p[1])[0]!;
  const brazo = junto(bajo, antesBrazo);
  const [ex, ey] = girar(0, a, brazo);
  const antebrazo = junto(rumbo(vx - ex, vy - ey) - brazo, antesAntebrazo);
  return { brazo, antebrazo };
}

/** Donde acaban las manos y hacia donde apunta el arma al pegar (ver `manos`). */
interface Mazazo {
  x: number;
  y: number;
  apunta: number;
  inclina: number;
}

/**
 * Pesada: se carga con el torso enroscado hacia atras (giro negativo), el arma
 * sobre el hombro de atras y el cuerpo echado atras; y se descarga desde arriba,
 * desenroscando hasta quedar girado al rival, con el cuerpo echado sobre el golpe
 * y el arma cayendo en diagonal. Antes acababa con el arma recta al frente a la
 * altura del pecho, y la banqueta y la tranca se leian como una lanza.
 */
function pesada(golpe: Mazazo, sosten: Mazazo): Animation {
  return conGuardia({
    contacto: 0.55,
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          head: { rot: 0 },
          hips: { x: 0, y: 0 },
        },
      },
      {
        t: 0.36,
        ease: 'power2.out',
        parts: {
          ...manos({ x: -12, y: -29, apunta: -2.3, giro: -0.5, inclina: -0.22 }),
          torso: { rot: -0.22, giro: -0.5 },
          head: { rot: 0.1 },
          hips: { x: -6, y: -3 },
        },
      },
      {
        t: 0.44,
        ease: 'sine.inOut',
        parts: {
          ...manos({ x: -13, y: -30, apunta: -2.4, giro: -0.5, inclina: -0.25 }),
          torso: { rot: -0.25, giro: -0.5 },
        },
      },
      {
        t: 0.55,
        ease: 'expo.in',
        parts: {
          ...manos({ ...golpe, giro: 1 }),
          torso: { rot: golpe.inclina, giro: 1 },
          head: { rot: -0.15 },
          hips: { x: 11, y: 3 },
        },
      },
      {
        t: 0.7,
        ease: 'none',
        parts: {
          ...manos({ ...sosten, giro: 1 }),
          torso: { rot: sosten.inclina, giro: 1 },
          hips: { x: 11, y: 3 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          head: { rot: 0 },
          hips: { x: 0, y: 0 },
        },
      },
    ],
  });
}

/**
 * A una mano (la banqueta) el brazo llega estirado y el arma se estampa hacia
 * abajo. A dos manos (la tranca) la mano de atras no llega tan lejos desde su
 * hombro (`aDosManos` dobla el brazo de delante hasta que llega): estirado, el
 * agarre recogia los brazos al pecho y la tranca quedaba colgando como una
 * escoba. Por eso pega con las manos altas, a la altura de la barbilla.
 */
const PESADA_UNA_MANO = pesada(
  { x: 38, y: -14, apunta: 0.95, inclina: -0.2 },
  { x: 37, y: -10, apunta: 1.05, inclina: -0.18 },
);
const PESADA_DOS_MANOS = pesada(
  { x: 30, y: -32, apunta: 0.7, inclina: -0.2 },
  { x: 30, y: -28, apunta: 0.85, inclina: -0.18 },
);

/**
 * Lo que gira la mano del arma en cada victoria, para que el arma apunte al
 * cielo: sin girarla, con el brazo en alto apuntaba hacia atras y quedaba
 * escondida detras de la cabeza.
 */
const MUNECA_VICTORIA = 1.9;
const MUNECA_BICEPS = 2.1;
const MUNECA_SALTO = 1.5;
const MUNECA_CHULO = -1.3;

/** Lo que deja la guardia para celebrar: torso de frente y piernas juntas. */
const DE_FRENTE: Frame['parts'] = {
  torso: { rot: 0, giro: 0 },
  legBack: { rot: 0 },
  legFront: { rot: 0 },
};

/** Para que la tirada de la victoria no sea la misma que la de nada mas. */
const SAL_VICTORIA = 0x5a1e;

/** Las poses de victoria, una por combate (`victoriaDe`). */
/**
 * Las chulerias de la ficha: lo que hace el peleon de frente, en reposo, de vez en
 * cuando. Salen del reposo (`REST`) y vuelven a el: los ceros del primer y el ultimo
 * frame son colgar recto. Nunca despegan los pies del suelo. El brazo libre es el
 * de atras; el del arma, el de delante.
 */
export const CHULERIAS_FICHA = {
  /** «Ven aqui»: el brazo libre fuera y el antebrazo llamando, tres veces. */
  ven: {
    frames: [
      {
        t: 0,
        parts: {
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
          armFront: { rot: 0 },
          head: { rot: 0 },
        },
      },
      {
        t: 0.2,
        ease: 'power2.out',
        parts: {
          armBack: { rot: 1.25 },
          forearmBack: { rot: 0.4 },
          armFront: { rot: -0.12 },
          head: { rot: 0.1 },
        },
      },
      { t: 0.32, parts: { forearmBack: { rot: 1.9 } } },
      { t: 0.44, parts: { forearmBack: { rot: 0.5 } } },
      { t: 0.56, parts: { forearmBack: { rot: 1.9 } } },
      { t: 0.68, parts: { forearmBack: { rot: 0.5 } } },
      { t: 0.8, parts: { forearmBack: { rot: 1.9 } } },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
          armFront: { rot: 0 },
          head: { rot: 0 },
        },
      },
    ],
  },

  /** Se sacude el polvo del hombro, con la nariz para otro lado. */
  polvo: {
    frames: [
      { t: 0, parts: { armBack: { rot: 0 }, forearmBack: { rot: 0 }, head: { rot: 0 } } },
      {
        t: 0.22,
        ease: 'power2.out',
        parts: { armBack: { rot: -1.3 }, forearmBack: { rot: -2.6 }, head: { rot: -0.12 } },
      },
      { t: 0.34, parts: { armBack: { rot: -1.0 }, forearmBack: { rot: -2.3 } } },
      { t: 0.46, parts: { armBack: { rot: -1.3 }, forearmBack: { rot: -2.6 } } },
      { t: 0.58, parts: { armBack: { rot: -1.0 }, forearmBack: { rot: -2.3 } } },
      { t: 0.7, parts: { armBack: { rot: -1.3 }, forearmBack: { rot: -2.6 } } },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: { armBack: { rot: 0 }, forearmBack: { rot: 0 }, head: { rot: 0 } },
      },
    ],
  },

  /** Soberbio: el arma (o el puño) al hombro y la otra mano atusandose la barbilla. */
  soberbio: {
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
          head: { rot: 0 },
        },
      },
      {
        t: 0.2,
        ease: 'power2.out',
        parts: { armFront: { rot: -0.9 }, forearmFront: { rot: -2.2, muneca: -0.6 } },
      },
      {
        t: 0.35,
        ease: 'power2.out',
        parts: { armBack: { rot: -0.55 }, forearmBack: { rot: -2.45 }, head: { rot: -0.18 } },
      },
      { t: 0.5, parts: { forearmBack: { rot: -2.3 } } },
      { t: 0.6, parts: { forearmBack: { rot: -2.45 } } },
      { t: 0.7, parts: { forearmBack: { rot: -2.3 } } },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
          head: { rot: 0 },
        },
      },
    ],
  },
} satisfies Record<string, Animation>;

export const VICTORIAS = ['victory', 'victoryBiceps', 'victorySalto', 'victoryChulo'] as const;

/**
 * La victoria de un combate. Sale de la semilla, asi que al verlo otra vez es
 * la misma. Mezclada: el escenario tambien sale de la semilla (`escenarioDe`),
 * y con el mismo resto cada escenario tendria siempre la misma victoria.
 */
export function victoriaDe(seed: number): (typeof VICTORIAS)[number] {
  // Una tirada propia (la sal), no la primera de la semilla, que es la del combate.
  const tirada = mulberry32(Math.trunc(seed) ^ SAL_VICTORIA)();
  return VICTORIAS[Math.floor(tirada * VICTORIAS.length)] ?? 'victory';
}

/**
 * Momentos de la muerte (`death`), de 0 a 1: cuando el golpe le arranca el arma
 * de la mano y cuando la espalda toca el suelo. Ahi la linea de tiempo suelta
 * el arma, hace temblar el mundo y saca las estrellitas.
 */
export const MUERTE = { suelta: 0.1, suelo: 0.72 } as const;

/** Lo que gira la mano del arma en la carga de la rapida: la hoja, hacia el rival. */
const MUNECA_CARGA_RAPIDA = 1.29;

const CRUDAS: Record<AnimName, Animation> = {
  idle: {
    loop: true,
    frames: [
      { t: 0, parts: { torso: { rot: 0 }, head: { rot: 0 }, hips: { y: 0 } } },
      { t: 0.5, parts: { torso: { rot: 0.035 }, head: { rot: -0.03 }, hips: { y: 1.5 } } },
      { t: 1, parts: { torso: { rot: 0 }, head: { rot: 0 }, hips: { y: 0 } } },
    ],
  },

  /**
   * Dos zancadas y los pies plantados. Empieza y acaba en reposo: si acabara a
   * media zancada, el peleon se quedaba con las piernas abiertas el resto de
   * la pelea, porque nada mas las devuelve a su sitio.
   */
  walk: {
    frames: [
      // Sin brazos: el primer frame se fija de golpe, y la retirada empieza
      // cuando el brazo del golpe aun esta volviendo. Fijarlo a 0 lo hacia
      // saltar; asi el braceo arranca desde donde este.
      { t: 0, parts: { legBack: { rot: 0 }, legFront: { rot: 0 }, hips: { y: 0 } } },
      {
        t: 0.22,
        ease: 'sine.out',
        parts: {
          legBack: { rot: 0.45 },
          legFront: { rot: -0.45 },
          armBack: { rot: -0.35 },
          armFront: { rot: 0.35 },
          hips: { y: -3 },
        },
      },
      {
        t: 0.55,
        ease: 'sine.inOut',
        parts: {
          legBack: { rot: -0.45 },
          legFront: { rot: 0.45 },
          armBack: { rot: 0.35 },
          armFront: { rot: -0.35 },
          hips: { y: -3 },
        },
      },
      {
        t: 1,
        ease: 'power2.out',
        parts: {
          legBack: { rot: 0 },
          legFront: { rot: 0 },
          armBack: { rot: 0 },
          armFront: { rot: 0 },
          hips: { y: 0 },
        },
      },
    ],
  },

  /*
   * Los cuatro ataques siguen el mismo compas: carga despacio, sale de golpe,
   * se CONGELA en el contacto (el hit-stop: dos frames iguales) y recupera sin
   * prisa. `contacto` marca el frame del impacto; la linea de tiempo estira la
   * animacion para que ese frame caiga justo cuando el rival acusa el golpe.
   */

  // Rapida: poco recorrido, mucha punta. Es una punalada, no un mandoble.
  attackRapida: conGuardia({
    contacto: 0.45,
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0 },
        },
      },
      {
        t: 0.32,
        ease: 'power2.out',
        parts: {
          // El puno recogido al costado, con el codo atras: un golpe a punto de
          // salir. Antes cruzaba el brazo delante del pecho, que es el gesto de
          // taparse, y la hoja quedaba escondida contra el hombro. Ahora asoma
          // hacia el rival, fuera de la silueta.
          armFront: { rot: 0.9 },
          forearmFront: { rot: -2.0, muneca: MUNECA_CARGA_RAPIDA },
          // Sigue a tres cuartos, como en la guardia: sin girar de frente y
          // volver en cada golpe, que es el que mas se repite.
          torso: { rot: 0.16, giro: 0.5 },
          hips: { x: -3 },
        },
      },
      {
        t: 0.45,
        ease: 'power4.in',
        parts: {
          armFront: { rot: -1.75 },
          forearmFront: { rot: -0.15, muneca: 0 },
          torso: { rot: -0.24, giro: 0.5 },
          hips: { x: 9 },
        },
      },
      {
        t: 0.6,
        ease: 'none',
        parts: {
          armFront: { rot: -1.7 },
          forearmFront: { rot: -0.15 },
          torso: { rot: -0.22, giro: 0.5 },
          hips: { x: 9 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0 },
        },
      },
    ],
  }),

  /*
   * La patada de Desjarrete (motor 8): una barrida baja a las corvas del rival.
   * El arma sigue en la mano y los brazos en guardia; pega la pierna de delante.
   * Recoge la pierna atras, la suelta de golpe hacia delante y abajo, con el
   * torso echado atras para compensar (rot negativa: la positiva va hacia el
   * rival), y se congela en el contacto como los demas.
   */
  attackPatada: conGuardia({
    contacto: 0.45,
    brazo: 'legFront',
    frames: [
      {
        t: 0,
        parts: {
          legFront: { rot: 0 },
          legBack: { rot: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0, y: 0 },
        },
      },
      {
        t: 0.32,
        ease: 'power2.out',
        parts: {
          legFront: { rot: 0.4 },
          legBack: { rot: -0.05 },
          torso: { rot: 0.06, giro: 0.5 },
          hips: { x: -4, y: 1 },
        },
      },
      {
        t: 0.45,
        ease: 'power4.in',
        parts: {
          legFront: { rot: -1.1 },
          legBack: { rot: 0.2 },
          torso: { rot: -0.2, giro: 0.5 },
          hips: { x: 10, y: -2 },
        },
      },
      {
        t: 0.6,
        ease: 'none',
        parts: {
          legFront: { rot: -1.05 },
          legBack: { rot: 0.2 },
          torso: { rot: -0.19, giro: 0.5 },
          hips: { x: 10, y: -2 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          legFront: { rot: 0 },
          legBack: { rot: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0, y: 0 },
        },
      },
    ],
  }),

  attackPesada: PESADA_UNA_MANO,

  // Larga, a dos manos: el asta se recoge a la cadera, horizontal y apuntando
  // al rival, y sale recta con el cuerpo entero detras.
  attackLarga: conGuardia({
    contacto: 0.48,
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          legFront: { rot: 0 },
          hips: { x: 0 },
        },
      },
      {
        t: 0.32,
        ease: 'power2.out',
        parts: {
          ...manos({ x: 12, y: -10, apunta: -0.1, giro: 1, inclina: -0.1 }),
          torso: { rot: -0.1, giro: 1 },
          hips: { x: -6 },
        },
      },
      {
        t: 0.48,
        ease: 'power4.in',
        parts: {
          ...manos({ x: 28, y: -20, apunta: -0.05, giro: 1, inclina: 0.2 }),
          torso: { rot: 0.2, giro: 1 },
          legFront: { rot: -0.55 },
          hips: { x: 14 },
        },
      },
      {
        t: 0.63,
        ease: 'none',
        parts: {
          ...manos({ x: 28, y: -20, apunta: -0.03, giro: 1, inclina: 0.19 }),
          torso: { rot: 0.19, giro: 1 },
          hips: { x: 14 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0, muneca: 0 },
          torso: { rot: 0, giro: 0 },
          legFront: { rot: 0 },
          hips: { x: 0 },
        },
      },
    ],
  }),

  // Al lanzar, el torso se enrosca un poco hacia atras con el brazo y suelta
  // girado hacia el rival.
  attackArrojadiza: conGuardia({
    contacto: 0.48,
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0 },
        },
      },
      {
        t: 0.34,
        ease: 'power2.out',
        parts: {
          armFront: { rot: 1.45 },
          forearmFront: { rot: 0.85 },
          torso: { rot: 0.22, giro: -0.5 },
          hips: { x: -4 },
        },
      },
      {
        t: 0.48,
        ease: 'power4.in',
        parts: {
          armFront: { rot: -1.35 },
          forearmFront: { rot: -0.4 },
          torso: { rot: -0.24, giro: 0.5 },
          hips: { x: 7 },
        },
      },
      {
        t: 0.63,
        ease: 'none',
        parts: { armFront: { rot: -1.3 }, torso: { rot: -0.22, giro: 0.5 }, hips: { x: 7 } },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0 },
        },
      },
    ],
  }),

  /**
   * El "dos" del uno-dos a punos: pega el brazo de atras, que sale del hombro
   * lejano y por eso necesita mas giro de torso y mas cadera para llegar. El
   * de delante, que acaba de pegar, vuelve a la guardia mientras tanto. Solo
   * suena encadenado, asi que no tiene frame de partida: arranca desde donde
   * haya dejado los brazos el golpe anterior.
   */
  // El hombro de atras se adelanta con el giro del torso (todo el paso, no
  // medio: es el golpe que mas gira) y da su juego (`JUEGO_HOMBRO`). El torso
  // se echa hacia el rival, con el peso: echado atras, el puno subia a la cara
  // y se quedaba pegado al pecho. Antes el hombro se corria 30 sin girar nada y
  // los dos brazos salian del mismo sitio.
  attackCruzado: {
    contacto: 0.45,
    brazo: 'armBack',
    frames: [
      { t: 0, parts: {} },
      {
        t: 0.3,
        ease: 'power2.out',
        parts: {
          armBack: { rot: 0.35, x: -3 },
          forearmBack: { rot: -1.7 },
          // Enroscado hacia atras para cargar: el hombro de atras se aleja y su
          // brazo pasa por detras del torso (la capa sale del giro, `capaDe`).
          torso: { rot: 0.14, giro: -0.5 },
          hips: { x: -2 },
          ...GUARDIA_DELANTE,
        },
      },
      {
        t: 0.45,
        ease: 'power4.in',
        parts: {
          armBack: { rot: -1.72, x: JUEGO_HOMBRO },
          forearmBack: { rot: -0.05 },
          torso: { rot: 0.12, giro: 1 },
          hips: { x: 20 },
          ...RECOGIDA_DELANTE,
          armFront: { ...RECOGIDA_DELANTE.armFront, x: -6 },
        },
      },
      {
        t: 0.6,
        ease: 'none',
        parts: {
          armBack: { rot: -1.68, x: JUEGO_HOMBRO },
          forearmBack: { rot: -0.05 },
          torso: { rot: 0.11, giro: 1 },
          hips: { x: 20 },
          ...RECOGIDA_DELANTE,
          armFront: { ...RECOGIDA_DELANTE.armFront, x: -6 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armBack: { rot: 0, x: 0 },
          forearmBack: { rot: 0 },
          armFront: { rot: 0, x: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0, giro: 0 },
          hips: { x: 0 },
        },
      },
    ],
  },

  /**
   * El golpe llega de una vez (el latigazo, en el primer 12%) y se recupera
   * despacio. Lo dicen el torso, la cabeza y la cadera; los brazos acompanan: la
   * guardia cede y se abre, el puno libre baja del pecho y el arma deja de
   * apuntar al rival. Antes los brazos iban a una rotacion fija, pensada para
   * brazos colgando: desde la guardia daban un latigazo del doble hacia atras,
   * con los antebrazos aun doblados, y se leia una guardia doblada, no rota.
   */
  hit: {
    frames: [
      {
        t: 0,
        parts: {
          torso: { rot: 0 },
          head: { rot: 0 },
          hips: { x: 0 },
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
        },
      },
      {
        t: 0.12,
        ease: 'power4.out',
        parts: {
          torso: { rot: 0.3 },
          head: { rot: 0.28 },
          hips: { x: -15 },
          armFront: { rot: -0.2 },
          forearmFront: { rot: -0.6 },
          armBack: { rot: -0.15 },
          forearmBack: { rot: -1.1 },
        },
      },
      {
        t: 0.42,
        ease: 'sine.out',
        parts: { torso: { rot: 0.24 }, head: { rot: 0.18 }, hips: { x: -17 } },
      },
      {
        // Suave en las dos puntas: con 'power2.out' arrancaba de golpe y se
        // enderezaba contra el puno, que aun no se habia retirado.
        t: 1,
        ease: 'sine.inOut',
        parts: {
          torso: { rot: 0 },
          head: { rot: 0 },
          hips: { x: 0 },
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          armBack: { rot: 0 },
          forearmBack: { rot: 0 },
        },
      },
    ],
  },

  /** Salto atras rapido y caida con peso. */
  evade: {
    frames: [
      {
        t: 0,
        parts: {
          hips: { x: 0, y: 0 },
          torso: { rot: 0 },
          legBack: { rot: 0 },
          legFront: { rot: 0 },
        },
      },
      {
        t: 0.35,
        ease: 'power3.out',
        parts: {
          // Hacia atras de verdad: con 18 el puno seguia tocandole el hombro.
          hips: { x: -40, y: -14 },
          torso: { rot: 0.2 },
          legBack: { rot: 0.7 },
          legFront: { rot: -0.5 },
        },
      },
      {
        t: ESQUIVA_CAE.t,
        ease: 'power2.in',
        parts: {
          // Cae agachado: el peso se ve en la flexion, no en el tiempo.
          hips: { x: ESQUIVA_CAE.x, y: 4 },
          torso: { rot: -0.08 },
          legBack: { rot: 0.35 },
          legFront: { rot: -0.3 },
        },
      },
      {
        // La vuelta a su sitio, sin prisa: en un 30% del turno se deslizaba
        // 45 px con los pies quietos.
        t: 1,
        ease: 'sine.inOut',
        parts: {
          hips: { x: 0, y: 0 },
          torso: { rot: 0 },
          legBack: { rot: 0 },
          legFront: { rot: 0 },
        },
      },
    ],
  },

  /**
   * La guardia sube antes de que llegue el golpe y aguanta el choque. Con
   * `adelanto` 0.3, el frame 0.3 cae justo en el contacto: los brazos ya estan
   * arriba y el empujon llega con la chispa.
   */
  block: {
    adelanto: 0.3,
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0 },
          hips: { x: 0 },
        },
      },
      {
        t: 0.22,
        ease: 'power3.out',
        parts: {
          armFront: { rot: -1.9 },
          forearmFront: { rot: 1.6 },
          torso: { rot: 0.08 },
          hips: { x: -2 },
          // El otro brazo tambien sube, a tapar la cara por si el golpe pasa.
          ...GUARDIA,
        },
      },
      {
        t: 0.3,
        ease: 'none',
        parts: { armFront: { rot: -1.9 }, torso: { rot: 0.08 }, hips: { x: -2 }, ...GUARDIA },
      },
      {
        t: 0.42,
        ease: 'power4.out',
        parts: { torso: { rot: 0.22 }, hips: { x: -10 } },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0 },
          hips: { x: 0 },
          ...BRAZO_ATRAS_SUELTO,
        },
      },
    ],
  },

  throw: {
    frames: [
      {
        t: 0,
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0 },
          hips: { x: 0 },
        },
      },
      {
        t: 0.38,
        ease: 'power2.out',
        parts: {
          armFront: { rot: 2.2 },
          forearmFront: { rot: 1.1 },
          torso: { rot: 0.32 },
          hips: { x: -7 },
        },
      },
      {
        t: 0.52,
        ease: 'power4.in',
        parts: {
          armFront: { rot: -2 },
          forearmFront: { rot: -0.5 },
          torso: { rot: -0.3 },
          hips: { x: 8 },
        },
      },
      {
        t: 1,
        ease: 'power2.inOut',
        parts: {
          armFront: { rot: 0 },
          forearmFront: { rot: 0 },
          torso: { rot: 0 },
          hips: { x: 0 },
        },
      },
    ],
  },

  /**
   * Cae de espaldas. El torso en reposo apunta ARRIBA, asi que girarlo en
   * negativo lo tumba hacia atras (lejos del rival) y en positivo lo doblaba
   * hacia delante sobre si mismo, que era lo que se veia.
   *
   * Tumbado, cada miembro busca su angulo en el MUNDO, no en su padre:
   * - piernas (cuelgan de la cadera, sin girar): -1.5 las deja apuntando al frente.
   * - brazos (cuelgan del torso, ya girado -1.5): casi a 0, pegados al
   *   costado. Cualquier giro hacia el suelo los clava en el.
   *
   * Tres tiempos, como un KO de taberna: el golpe lo echa atras con latigazo de
   * cabeza, se le van las piernas hacia delante (la cadera baja antes de que
   * el torso se tumbe, asi los pies no despegan del suelo) y se desploma. Al
   * tocar el suelo las piernas rebotan hacia arriba y la cabeza llega tarde.
   * Antes se quedaba casi medio segundo de pie con los ojos en X y caia de golpe
   * como un tablon, basculando sobre la cadera con los pies en el aire.
   *
   * La cadera mide 42 de alto: para que un pie toque el suelo con la cadera a
   * `h`, su pierna va a `acos(h / 42)`. Las piernas van hacia delante: es caer
   * sentado de espaldas, no dar un paso.
   */
  death: {
    frames: [
      {
        t: 0,
        parts: {
          torso: { rot: 0 },
          hips: { rot: 0, y: 0, x: 0, tumbado: 0 },
          head: { rot: 0 },
          shinBack: { rot: 0 },
          shinFront: { rot: 0 },
        },
      },
      // Le entra el golpe: la cadera atras y algo abajo (cede, no se levanta),
      // la cabeza se va hacia atras y los brazos, por inercia, hacia delante.
      // Los pies siguen donde estaban: las piernas se inclinan lo que se ha ido la cadera.
      {
        t: 0.1,
        ease: 'power3.out',
        parts: {
          torso: { rot: -0.3, giro: 0 },
          head: { rot: -0.5 },
          hips: { y: 3, x: -12 },
          armFront: { rot: -0.6 },
          forearmFront: { rot: -0.4, muneca: 0, empuna: 0 },
          armBack: { rot: -0.35 },
          forearmBack: { rot: -0.3 },
          legBack: { rot: -0.3 },
          legFront: { rot: -0.3 },
        },
      },
      // Grogui: se le doblan las piernas y empieza a irse de espaldas. La cadera
      // ya gira (es la raiz: lleva torso y piernas con ella) y el torso se pone
      // de perfil, que es como se vera tumbado. La cabeza le cae hacia delante y
      // los brazos se quedan colgando atras.
      {
        t: 0.4,
        ease: 'power2.inOut',
        parts: {
          hips: { rot: -0.3, y: 14, x: -14 },
          torso: { rot: -0.3, giro: 0.5 },
          head: { rot: 0.3 },
          armFront: { rot: 0.5 },
          forearmFront: { rot: 0.2 },
          armBack: { rot: 0.6 },
          forearmBack: { rot: 0.1 },
          // Se le doblan las rodillas, como quien se sienta de golpe: los muslos
          // se van delante y las canillas atras, con los pies aun debajo.
          legBack: { rot: -0.95 },
          shinBack: { rot: 0.95 },
          legFront: { rot: -1.1 },
          shinFront: { rot: 1.05 },
        },
      },
      // Al suelo, boca arriba y de perfil. Tumba la cadera, no solo el torso: si
      // solo giraba el torso, las piernas seguian colgando en paralelo una encima
      // de otra y el torso de frente ensenaba el ancho de hombros, como visto desde
      // arriba. Con la cadera a -1.5 las piernas salen una sobre otra (el anclaje
      // gira con ella) y el torso con giro 1 ensena el pecho al cielo. Cadera a
      // ~12 del suelo: lo que mide de grueso el torso de perfil.
      // Valores relativos a la cadera: torso, piernas y brazos van con ella.
      // Las piernas llegan un poco despues que la espalda (aun algo bajadas).
      {
        t: 0.72,
        ease: 'power2.in',
        parts: {
          hips: { rot: -1.5, y: 30, x: -14, tumbado: 1 },
          torso: { rot: -0.05, giro: 1 },
          head: { rot: 0.3 },
          legBack: { rot: 0 },
          shinBack: { rot: 0.5 },
          legFront: { rot: -0.25 },
          shinFront: { rot: 0.9 },
          armFront: { rot: 0.35 },
          armBack: { rot: 0.1 },
        },
      },
      // El rebote: la cadera salta, los pies se levantan y la cabeza da contra el suelo.
      {
        t: 0.8,
        ease: 'power2.out',
        parts: {
          hips: { rot: -1.42, y: 24 },
          torso: { rot: 0 },
          head: { rot: -0.35 },
          legBack: { rot: -0.15 },
          shinBack: { rot: 0.15 },
          legFront: { rot: -0.4 },
          shinFront: { rot: 0.55 },
          // Del lado del cielo (armFront) negativo es hacia arriba: el brazo salta
          // con el rebote. El del suelo (armBack) no baja, que se clavaria.
          armFront: { rot: -0.45 },
          forearmFront: { rot: -0.3 },
          armBack: { rot: -0.15 },
          forearmBack: { rot: 0 },
        },
      },
      {
        t: 0.9,
        ease: 'power2.in',
        parts: {
          hips: { rot: -1.5, y: 30 },
          torso: { rot: -0.05 },
          head: { rot: -0.1 },
          legBack: { rot: 0.08 },
          shinBack: { rot: 0.12 },
          legFront: { rot: -0.4 },
          shinFront: { rot: 0.7 },
          armFront: { rot: -0.5 },
          forearmFront: { rot: 0.4 },
          armBack: { rot: -0.05 },
          forearmBack: { rot: 0.15 },
        },
      },
      // Se queda flojo: la cabeza caida hacia el suelo con la barbilla al cielo
      // (en positivo se levantaba, como mirandose el pecho), el brazo cercano
      // tirado en el suelo hacia nosotros con el codo algo doblado, el lejano
      // escondido tras el torso (`tumbado`) y las piernas juntas, la de abajo
      // tapando a la de arriba (`capaDe`). Lo que se descarto: las manos juntas
      // sobre la barriga (una momia), el brazo lejano por encima de la cabeza
      // (tapado, o en alto como quien pide la palabra), su puno sobre el pecho
      // (tenso), las piernas en V (menos real que juntas) y el torso mas de
      // perfil estirando `torsoGirado` (una tabla: le faltan pecho y barriga).
      {
        t: 1,
        ease: 'power1.out',
        parts: {
          hips: { rot: -1.5, y: 30 },
          torso: { rot: -0.2 },
          // El giro hacia el suelo va repartido entre torso y cabeza, y la cabeza
          // se hunde un poco en el escote: girada solo ella sobre la base del
          // cuello, este salia del torso como una bisagra. Bajo el torso no
          // vale: esconde el menton.
          head: { rot: -0.28, y: 3 },
          // Con estas piernas tan cortas una rodilla doblada no se lee: alzada
          // con el pie apoyado era un bulto junto a la cadera.
          legBack: { rot: 0.05 },
          shinBack: { rot: 0.1 },
          legFront: { rot: 0.12 },
          shinFront: { rot: 0.15 },
          armBack: { rot: 0.6 },
          forearmBack: { rot: 0.3 },
          armFront: { rot: -0.15 },
          forearmFront: { rot: 0.2 },
        },
      },
    ],
  },

  /*
   * Las victorias. Cada combate elige una (`victoriaDe`). Todas celebran de
   * frente, al publico: dejan la guardia (torso sin girar, piernas juntas, la
   * mano en la culata). El primer frame solo toca la cadera: con los brazos a
   * cero, saltaban de la guardia a colgar antes de subir.
   */

  /**
   * El puno del arma al cielo y el otro recogido delante del cuerpo: un "toma"
   * de quien ha ganado una pelea. Con los dos brazos arriba en V y el torso de
   * frente, los dos salian de lo alto de los hombros como alas.
   */
  victory: {
    frames: [
      { t: 0, parts: { hips: { y: 0 } } },
      {
        t: 0.3,
        ease: 'power3.out',
        parts: {
          ...DE_FRENTE,
          armFront: { rot: -2.6 },
          // La muneca vuelve el arma hacia arriba: sin girarla, con el brazo en
          // alto apuntaba hacia atras y quedaba escondida detras de la cabeza.
          forearmFront: { rot: -0.3, muneca: MUNECA_VICTORIA, empuna: 0 },
          armBack: { rot: 0.4 },
          forearmBack: { rot: -1.9 },
          hips: { y: -4 },
        },
      },
      { t: 0.55, parts: { hips: { y: 0 }, armFront: { rot: -2.45 } } },
      // Y lo vuelve a clavar arriba.
      {
        t: 0.8,
        ease: 'power3.out',
        parts: { armFront: { rot: -2.85 }, forearmFront: { rot: -0.1 } },
      },
      {
        t: 1,
        parts: {
          armFront: { rot: -2.75 },
          forearmFront: { rot: -0.2 },
          armBack: { rot: 0.35 },
          forearmBack: { rot: -1.7 },
        },
      },
    ],
  },

  /** Saca bola: los dos brazos en jarra hacia arriba, y aprieta dos veces. */
  victoryBiceps: {
    frames: [
      { t: 0, parts: { hips: { y: 0 } } },
      {
        t: 0.3,
        ease: 'power3.out',
        parts: {
          ...DE_FRENTE,
          armFront: { rot: -1.75 },
          forearmFront: { rot: -1.45, muneca: MUNECA_BICEPS, empuna: 0 },
          armBack: { rot: 1.75 },
          forearmBack: { rot: 1.45 },
          torso: { rot: 0.05, giro: 0 },
        },
      },
      {
        t: 0.45,
        parts: { forearmFront: { rot: -1.75 }, forearmBack: { rot: 1.75 }, hips: { y: 2 } },
      },
      {
        t: 0.6,
        parts: { forearmFront: { rot: -1.45 }, forearmBack: { rot: 1.45 }, hips: { y: 0 } },
      },
      {
        t: 0.75,
        parts: { forearmFront: { rot: -1.75 }, forearmBack: { rot: 1.75 }, hips: { y: 2 } },
      },
      { t: 1, parts: { forearmFront: { rot: -1.6 }, forearmBack: { rot: 1.6 }, hips: { y: 0 } } },
    ],
  },

  /**
   * Dos saltos con los brazos arriba. Los codos, doblados hacia el cielo: los
   * brazos estirados en V salian de lo alto de los hombros como alas.
   */
  victorySalto: {
    frames: [
      { t: 0, parts: { hips: { y: 0 } } },
      {
        t: 0.25,
        ease: 'power2.out',
        parts: {
          ...DE_FRENTE,
          armFront: { rot: -2.0 },
          forearmFront: { rot: -0.7, muneca: MUNECA_SALTO, empuna: 0 },
          armBack: { rot: 2.0 },
          forearmBack: { rot: 0.7 },
          hips: { y: -24 },
          legBack: { rot: 0.25 },
          legFront: { rot: -0.25 },
        },
      },
      {
        t: 0.45,
        ease: 'power2.in',
        parts: { hips: { y: 0 }, legBack: { rot: 0 }, legFront: { rot: 0 } },
      },
      {
        t: 0.7,
        ease: 'power2.out',
        parts: {
          hips: { y: -16 },
          legBack: { rot: 0.2 },
          legFront: { rot: -0.2 },
          armFront: { rot: -2.2 },
          armBack: { rot: 2.2 },
        },
      },
      {
        t: 0.88,
        ease: 'power2.in',
        parts: { hips: { y: 0 }, legBack: { rot: 0 }, legFront: { rot: 0 } },
      },
      { t: 1, parts: { armFront: { rot: -2.0 }, armBack: { rot: 2.0 } } },
    ],
  },

  /**
   * Se cruza de brazos y levanta la barbilla, echado un poco atras: la
   * chuleria del que ni se ha despeinado.
   */
  victoryChulo: {
    frames: [
      { t: 0, parts: { hips: { y: 0 } } },
      {
        t: 0.35,
        ease: 'power2.out',
        parts: {
          ...DE_FRENTE,
          armFront: { rot: 0.15 },
          forearmFront: { rot: 1.75, muneca: MUNECA_CHULO, empuna: 0 },
          armBack: { rot: -0.1 },
          forearmBack: { rot: -1.85 },
          torso: { rot: 0.07, giro: 0 },
          head: { rot: 0.14 },
        },
      },
      // Un cabeceo, mirando por encima del hombro.
      { t: 0.6, parts: { head: { rot: 0.22 } } },
      { t: 1, parts: { head: { rot: 0.12 } } },
    ],
  },
};

/**
 * La animacion, saliendo de la guardia de combate y volviendo a ella. Las
 * animaciones se escriben contra el reposo (0 es colgar recto, de frente), y
 * su primer y su ultimo frame dicen "a reposo" con ceros: aqui esos ceros pasan
 * a ser la guardia (`COMBATE`). Lo de en medio no se toca: es el gesto.
 */
function enGuardia(anim: Animation): Animation {
  const ultimo = anim.frames.length - 1;
  const frames = anim.frames.map((frame, j): Frame => {
    if (j !== 0 && j !== ultimo) return frame;
    const parts: Frame['parts'] = {};
    for (const [name, pose] of Object.entries(frame.parts) as [PartName, Pose][]) {
      const guardia = COMBATE.parts[name] ?? {};
      const out: Pose = { ...pose };
      for (const campo of Object.keys(pose) as (keyof Pose)[]) {
        const valor = guardia[campo];
        if (pose[campo] === 0 && valor !== undefined) out[campo] = valor;
      }
      parts[name] = out;
    }
    return { ...frame, parts };
  });
  return { ...anim, frames };
}

/** La muerte y las victorias acaban en su pose, de frente: no vuelven a la guardia. */
const SIN_GUARDIA: ReadonlySet<AnimName> = new Set(['death', ...VICTORIAS]);

export const ANIMATIONS = Object.fromEntries(
  (Object.entries(CRUDAS) as [AnimName, Animation][]).map(([name, anim]) => [
    name,
    SIN_GUARDIA.has(name) ? anim : enGuardia(anim),
  ]),
) as Record<AnimName, Animation>;

/*
 * El mismo ataque cuando el rival lo PARA. El brazo sale igual (el que ataca no
 * sabe que le van a parar), pero apunta mas bajo, a la guardia y no a la cara,
 * y en el contacto no se congela: rebota hacia atras, como contra algo duro.
 * El rebote ocupa el sitio del hit-stop; la recuperacion parte de ahi.
 */
const BAJADA = 0.4;

/** El rebote contra la guardia, del brazo (o la pierna) que pega. */
function rebote(brazo: Pegador): Partial<Record<PartName, Pose>> {
  if (brazo === 'legFront') return { legFront: { rot: 0.5 }, torso: { rot: 0.1 }, hips: { x: -6 } };
  const antebrazo = brazo === 'armFront' ? 'forearmFront' : 'forearmBack';
  return {
    [brazo]: { rot: 0.5 },
    [antebrazo]: { rot: 0.45 },
    torso: { rot: 0.1 },
    hips: { x: -6 },
  };
}

function desplazar(parts: Frame['parts'], delta: Frame['parts']): Frame['parts'] {
  const out: Frame['parts'] = {};
  for (const [name, pose] of Object.entries(parts) as [PartName, Pose][]) {
    const d = delta[name] ?? {};
    out[name] = {
      ...pose,
      ...(pose.rot !== undefined && { rot: pose.rot + (d.rot ?? 0) }),
      ...(pose.x !== undefined && { x: pose.x + (d.x ?? 0) }),
      ...(pose.y !== undefined && { y: pose.y + (d.y ?? 0) }),
    };
  }
  return out;
}

function contraLaGuardia(anim: Animation): Animation {
  const i = anim.frames.findIndex((f) => f.t === anim.contacto);
  const golpe = anim.frames[i];
  const sosten = anim.frames[i + 1];
  if (golpe === undefined || sosten === undefined) return anim;
  const brazo = anim.brazo ?? 'armFront';
  const contacto = desplazar(golpe.parts, { [brazo]: { rot: BAJADA } });
  const frames = [...anim.frames];
  frames[i] = { ...golpe, parts: contacto };
  frames[i + 1] = { ...sosten, ease: 'power3.out', parts: desplazar(contacto, rebote(brazo)) };
  return { ...anim, frames };
}

/**
 * Cuanto se carga un golpe que encadena con el anterior. El brazo viene de
 * estar estirado: volver a cargar entero se leia como dos ataques sueltos, no
 * como un combo. Con poco mas de la mitad, el segundo sale casi del rebote.
 */
const CARGA_ENCADENADA = 0.55;
/** El ultimo del combo es el remate: casi se carga entero. */
const CARGA_REMATE = 0.9;
/**
 * Lo que se aguanta el golpe anterior antes de cargar el siguiente. Va a la
 * par del sosten de cada ataque (del contacto al frame siguiente, un 15%), o
 * la carga nueva se comeria el final del hit-stop.
 */
const RESPIRO = 0.16;

/**
 * El mismo ataque cuando sigue a otro del mismo turno. Sin frame de partida:
 * el primero fijaba los brazos en reposo de golpe, y entre impacto e impacto
 * el brazo saltaba de estirado a colgando. La carga se acorta, y la guardia
 * (lo que no estaba en el frame de partida) no se toca: no baja entre golpes.
 */
function encadenado(anim: Animation, fuerza: number): Animation {
  const [partida, carga, ...resto] = anim.frames;
  if (partida === undefined || carga === undefined || anim.contacto === undefined) return anim;
  const recortar = new Set(Object.keys(partida.parts));
  const parts: Frame['parts'] = {};
  for (const [name, pose] of Object.entries(carga.parts) as [PartName, Pose][]) {
    if (!recortar.has(name)) {
      parts[name] = pose;
      continue;
    }
    // Se acorta hacia el reposo, no hacia la guardia: el golpe encadenado sale
    // del contacto del anterior. Hacia la guardia, el brazo del cuchillo apenas
    // cargaba y la muneca, entera, dejaba la hoja colgando sobre el pantalon.
    parts[name] = {
      ...(pose.rot !== undefined && { rot: pose.rot * fuerza }),
      ...(pose.x !== undefined && { x: pose.x * fuerza }),
      ...(pose.y !== undefined && { y: pose.y * fuerza }),
      // El giro no se recorta: viene girado del golpe anterior y asi sigue.
      ...(pose.giro !== undefined && { giro: pose.giro }),
      ...(pose.muneca !== undefined && { muneca: pose.muneca }),
      ...(pose.empuna !== undefined && { empuna: pose.empuna }),
    };
  }
  // El frame vacio de en medio deja sonar el hit-stop del golpe anterior: la
  // carga empieza alli y no en el instante del contacto, que lo borraba.
  return {
    ...anim,
    frames: [{ t: 0, parts: {} }, { t: RESPIRO, parts: {} }, { ...carga, parts }, ...resto],
  };
}

/** Hasta donde se estira el sosten del remate, en fraccion de la animacion. */
const SOSTEN_REMATE = 0.25;

/**
 * El ultimo golpe del combo. Tres iguales seguidos sonaban a metronomo: el
 * remate entra mas alto (a la mandibula), con mas cadera y mas giro, y se
 * queda clavado el doble de tiempo antes de volver.
 */
function remate(anim: Animation): Animation {
  const i = anim.frames.findIndex((f) => f.t === anim.contacto);
  const golpe = anim.frames[i];
  const sosten = anim.frames[i + 1];
  if (golpe === undefined || sosten === undefined || anim.contacto === undefined) return anim;
  const brazo = anim.brazo ?? 'armFront';
  const mas: Frame['parts'] = { [brazo]: { rot: -0.15 }, torso: { rot: -0.08 }, hips: { x: 5 } };
  const frames = [...anim.frames];
  const clavado = desplazar(golpe.parts, mas);
  frames[i] = { ...golpe, parts: clavado };
  // Congelado del todo: el sosten normal se deja ir un poco, el remate no.
  frames[i + 1] = {
    ...sosten,
    t: Math.max(sosten.t, anim.contacto + SOSTEN_REMATE),
    parts: clavado,
  };
  return { ...anim, frames };
}

/**
 * Las armas que se cogen a dos manos, y lo que sube por su mango la mano de
 * delante, en unidades a lo largo del arma. El arma cuelga del puno por la
 * culata; a dos manos, la mano de delante se corre hacia la punta y la de atras
 * coge cerca de la culata, por detras de ella (cogiendo mas alla del puno, hacia
 * la punta, los brazos se cruzaban).
 *
 * Va por arma y no por categoria: el verduguillo es una espada de esgrima y la
 * banqueta se coge por una pata, y las dos se manejan con una mano. Subiendo la
 * mano por el verduguillo, se agarraba la hoja.
 */
const A_DOS_MANOS: Partial<Record<string, number>> = { tranca: 12, chuzo: 16, vara: 16 };

/** Si esta arma se coge a dos manos en los golpes de cuerpo entero. */
export function seCogeADosManos(arma: string): boolean {
  return A_DOS_MANOS[arma] !== undefined;
}

/** Si la animacion gira el torso: solo entonces se coge el arma a dos manos. */
const conGiro = (anim: Animation): boolean =>
  anim.frames.some((frame) => (frame.parts.torso?.giro ?? 0) !== 0);

/** Lo que queda de culata por detras de la mano de atras. */
const CULATA = 3;

/**
 * Con el torso enroscado hacia atras (la carga de la tranca), la mano de atras
 * coge por ENCIMA de la de delante, hacia la punta, como un bateador: asi su
 * brazo sube desde su hombro hasta el mango por fuera del torso y se ve que
 * agarra. Cogiendo junto a la culata, la mano quedaba tapada por el pecho y el
 * brazo parecia ir suelto por detras de la espalda.
 */
const AGARRE_ENROSCADO = 9;

/**
 * Las armas pesadas y largas se cogen a dos manos, con el torso girado hacia
 * el rival (`giro` en el torso de sus frames). Los hombros siguen al torso
 * girado (`hombrosGirados`) y cada uno da de si `JUEGO_HOMBRO` como mucho.
 *
 * Con eso la mano de atras no llega a un mango que el brazo de delante lleva
 * estirado: de frente, quedaba a mas del doble de lo que mide el brazo. Asi que
 * el arma se coge como se coge de verdad, con las dos manos delante del pecho:
 * el brazo de delante se dobla lo justo para traer el mango al alcance, sin
 * cambiar el angulo del arma (el del antebrazo), que es lo que dice el golpe.
 * El alcance lo pone el arma, no un brazo estirado.
 *
 * Las medidas van en el sistema del torso, con los hombros de cada complexion:
 * por eso se calcula por peleon y no va en la tabla de animaciones.
 */
function aDosManos(
  anim: Animation,
  empuna: number,
  hombros: { delante: { x: number; y: number }; atras: { x: number; y: number } },
): Animation {
  let actual = { rot: 0, antebrazo: 0, x: 0, y: 0, giro: 0, muneca: 0 };
  let antes = { brazo: 0, antebrazo: 0 };
  const ultimo = anim.frames.length - 1;
  const frames = anim.frames.map((frame, j): Frame => {
    const brazo = frame.parts.armFront;
    const antebrazo = frame.parts.forearmFront;
    const torso = frame.parts.torso;
    actual = {
      rot: brazo?.rot ?? actual.rot,
      antebrazo: antebrazo?.rot ?? actual.antebrazo,
      x: brazo?.x ?? actual.x,
      y: brazo?.y ?? actual.y,
      giro: torso?.giro ?? actual.giro,
      muneca: antebrazo?.muneca ?? actual.muneca,
    };
    if (j === 0) return frame;
    const corrido = hombrosGirados(hombros.delante.x, hombros.atras.x, actual.giro);
    // Al volver al reposo suelta el mango: cada brazo a su sitio.
    if (j === ultimo) {
      const armFront = { ...brazo, x: actual.x };
      // Y la mano baja otra vez a la culata.
      const forearmFront = { ...antebrazo, empuna: 0 };
      return {
        ...frame,
        parts: { ...frame.parts, armFront, forearmFront, ...BRAZO_ATRAS_SUELTO },
      };
    }
    if (brazo === undefined && antebrazo === undefined && torso?.giro === undefined) return frame;

    const delante = {
      x: hombros.delante.x + actual.x + corrido.delante,
      y: hombros.delante.y + actual.y,
    };
    const atras = { x: hombros.atras.x + corrido.atras, y: hombros.atras.y };
    // El angulo del arma manda: el del antebrazo de delante no se toca.
    const angulo = actual.rot + actual.antebrazo;
    const [px, py] = girar(0, ANTEBRAZO_HASTA_PUNO, angulo);
    // La mano de atras coge junto a la culata: por detras del puno de delante,
    // que ha subido `empuna` por el mango. Enroscado, por encima del puno, que
    // no ha subido. La mano va girada `MANO` y la muneca.
    const enroscado = actual.giro < 0;
    const subida = enroscado ? 0 : empuna;
    const agarre = enroscado ? AGARRE_ENROSCADO : CULATA - empuna;
    const [dx, dy] = girar(agarre, 0, angulo + MANO + actual.muneca);
    const mango = (rot: number): [number, number] => {
      const [cx, cy] = girar(0, LARGO_BRAZO, rot);
      return [delante.x + cx + px + dx, delante.y + cy + py + dy];
    };
    const lejos = (rot: number) => {
      const [tx, ty] = mango(rot);
      return Math.hypot(tx - atras.x, ty - atras.y);
    };
    // El brazo de delante, lo menos doblado que deje llegar a la otra mano.
    let rotDelante = actual.rot;
    if (lejos(rotDelante) > ALCANCE + JUEGO_HOMBRO) {
      let mejor = { rot: rotDelante, lejos: lejos(rotDelante) };
      for (let paso = 0.02; paso <= 2.4; paso += 0.02) {
        for (const rot of [actual.rot + paso, actual.rot - paso]) {
          const l = lejos(rot);
          if (l < mejor.lejos) mejor = { rot, lejos: l };
        }
        if (mejor.lejos <= ALCANCE + JUEGO_HOMBRO) break;
      }
      rotDelante = mejor.rot;
    }
    const [tx, ty] = mango(rotDelante);

    // El hombro de atras da de si lo que falte, hasta su juego.
    let vx = tx - atras.x;
    let vy = ty - atras.y;
    const l = Math.hypot(vx, vy);
    const da = Math.min(JUEGO_HOMBRO, Math.max(0, l - ALCANCE));
    const sx = (vx / l) * da;
    const sy = (vy / l) * da;
    vx -= sx;
    vy -= sy;
    const { brazo: rotBrazo, antebrazo: rotAntebrazo } = dosHuesos(
      vx,
      vy,
      antes.brazo,
      antes.antebrazo,
    );
    antes = { brazo: rotBrazo, antebrazo: rotAntebrazo };
    return {
      ...frame,
      parts: {
        ...frame.parts,
        // En la pose va solo lo que da de si cada hombro: adonde lo lleva el
        // giro lo pone el pintado (`colocarHombros` en pixiRig.ts).
        armFront: { ...brazo, rot: rotDelante, x: actual.x },
        forearmFront: { rot: angulo - rotDelante, muneca: actual.muneca, empuna: subida },
        armBack: { rot: rotBrazo, x: sx, y: sy },
        forearmBack: { rot: rotAntebrazo },
      },
    };
  });
  return { ...anim, frames };
}

export interface Variante {
  /** El rival lo para: apunta a la guardia y rebota. */
  parada?: boolean;
  /** Sigue a otro golpe del mismo turno: arranca de donde este el brazo. */
  encadena?: boolean;
  /** El ultimo golpe del combo. Solo cuenta si encadena. */
  remata?: boolean;
  /**
   * Hombros del peleon, en el sistema del torso: para coger el arma a dos
   * manos. Adonde los lleva el giro del torso lo pone el pintado, no la pose.
   */
  hombros?: { delante: { x: number; y: number }; atras: { x: number; y: number } };
  /** El arma en la mano: decide si el golpe va a dos manos (`A_DOS_MANOS`). */
  arma?: string;
  /** La esquiva de quien va a contraatacar: no vuelve a su sitio. */
  contra?: boolean;
}

/**
 * La esquiva de quien contraataca: se levanta donde cae en vez de volver
 * deslizandose. La linea de tiempo pasa ese hueco de la cadera a la raiz al
 * caer (`ESQUIVA_CAE`), y el golpe de la contra lo recorre: sale de la esquiva
 * como un muelle, en vez de volver a casa y pegar sin moverse.
 */
const ESQUIVA_DE_CONTRA: Animation = (() => {
  const esquiva = ANIMATIONS.evade;
  const frames = esquiva.frames.map((frame): Frame => {
    if (frame.t <= ESQUIVA_CAE.t) return frame;
    const hips = frame.parts.hips;
    if (hips === undefined) return frame;
    // Sin x: la cadera ya esta en su sitio y la raiz donde cayo.
    const { x: _x, ...resto } = hips;
    return { ...frame, parts: { ...frame.parts, hips: resto } };
  });
  return { ...esquiva, frames };
})();

const variantes = new Map<string, Animation>();

/**
 * La animacion que toca: segun si el golpe entra o lo paran, si abre el turno,
 * encadena con el anterior o lo remata, y con que manos se coge el arma.
 */
export function animacion(anim: AnimName, variante: Variante = {}): Animation {
  const base = ANIMATIONS[anim];
  const cruda = CRUDAS[anim];
  if (anim === 'evade' && variante.contra === true) return ESQUIVA_DE_CONTRA;
  if (base.contacto === undefined) return base;
  const { parada = false, encadena = false, hombros } = variante;
  const remata = encadena && variante.remata === true;
  // En la cruda: en guardia, todas giran el torso.
  const gira = hombros !== undefined && conGiro(cruda);
  // Solo los golpes de cuerpo entero cogen el arma a dos manos.
  const dosManos = anim === 'attackPesada' || anim === 'attackLarga';
  const empuna =
    gira && dosManos && variante.arma !== undefined ? A_DOS_MANOS[variante.arma] : undefined;
  if (!parada && !encadena && empuna === undefined) return base;
  const cuerpo = empuna === undefined ? '' : `${JSON.stringify(hombros)}:${empuna}`;
  const clave = `${anim}:${parada}:${encadena}:${remata}:${cuerpo}`;
  let hecha = variantes.get(clave);
  if (hecha === undefined) {
    // La pesada a dos manos pega desde otro sitio (ver `PESADA_DOS_MANOS`).
    const origen = anim === 'attackPesada' && empuna !== undefined ? PESADA_DOS_MANOS : cruda;
    let paso = encadena ? encadenado(origen, remata ? CARGA_REMATE : CARGA_ENCADENADA) : origen;
    if (remata) paso = remate(paso);
    if (parada) paso = contraLaGuardia(paso);
    if (empuna !== undefined && hombros !== undefined) paso = aDosManos(paso, empuna, hombros);
    hecha = enGuardia(paso);
    variantes.set(clave, hecha);
  }
  return hecha;
}
