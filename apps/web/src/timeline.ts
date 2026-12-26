/**
 * Del guion (`fightScene.ts`) a una linea de tiempo de GSAP sobre el rig de Pixi.
 *
 * Todo lo que se anima se crea antes de reproducir: si se crearan objetos sobre
 * la marcha, saltar al final o repetir dejaria la escena a medias.
 */
import { colgarCartel, colgarMedalla } from './carteles.js';
import { gsap } from 'gsap';
import { Container, Rectangle } from 'pixi.js';
import { getWeapon, mulberry32 } from '@camorra/engine';
import { aEntero, LIENZO } from '@camorra/shared';
import { cajaMascota, girar, MANO, type PartName } from './art/parts.js';
import {
  animacion,
  ESQUIVA_CAE,
  MUERTE,
  type AnimName,
  type Frame,
  type Pose,
  type Variante,
} from './art/poses.js';
import type { Rig } from './art/pixiRig.js';
import { ESCENARIOS } from './art/escenarios.js';
import {
  finDeLaEntrada,
  pistaDeCaras,
  TIME_SCALE,
  type Move,
  type Pie,
  type Scene,
} from './fightScene.js';
import {
  changeWeapon,
  drawActor,
  drawEscenario,
  ESCALA_ACTOR,
  makeFloater,
  makeImpacto,
  makeAnicos,
  makeArmaSuelta,
  makeArmaRota,
  makeEstrellita,
  makeRing,
  SIZE,
  SUELO,
  weaponOf,
  type ActorView,
} from './pixiScene.js';
import { ENCUADRE, type Formacion } from './escala.js';
import { agruparPorTramos } from './tramos.js';

const BLANCO = 0xffffff;

/**
 * El tinte de un bicho caido. Antes se apagaba con alfa, y como Pixi lo aplica
 * a cada forma, al 0.55 se le veian las patas a traves del cuerpo. Tenido y
 * opaco se lee apagado sin transparentarse.
 */
const APAGADO = aEntero(LIENZO.suelo);

/**
 * El peleon caido, tenido hacia `APAGADO` en tres pasos (lo que se aclara cada
 * uno hacia el blanco). Menos que el bicho: tiene cara y ropa por las que
 * reconocerle, y del todo apagado se perdia contra el suelo.
 */
const CAIDO = [0.75, 0.55, 0.4];

/**
 * Las estrellitas que le dan vueltas sobre la cabeza al quedarse tumbado. Giran
 * en una elipse plana, como un aro visto de lado: delante, mas grandes. Dan
 * `vueltas` frenando y se apagan: a los `dura` segundos empiezan a apagarse, y
 * tardan `apaga`.
 */
const ESTRELLITAS = {
  cuantas: 3,
  vueltas: 2,
  dura: 2.6,
  apaga: 0.6,
  ancho: 17,
  alto: 5,
  sobre: 34,
};

/** La pierna que se afloja al final de la muerte: cuando, cuanto tarda y adonde llega. */
const AFLOJA = { tras: 0.35, dura: 0.7, muslo: 0.16, canilla: 0.1 };

/** Dos actores mas separados que esto en vertical no estan en la misma fila de suelo. */
const FILA_DE_SUELO = 40;
/** Y desde aqui, tan por delante que ni de pie se pisan en pantalla. */
const FILA_APARTE = 80;

/** Lo que mide un bicho ya en el lienzo: alto y lo que tiene delante del origen. */
function medidaDe(view: ActorView): { alto: number; delante: number } {
  const caja = cajaMascota(view.actor.petId ?? 'chucho');
  return { alto: caja.alto * ESCALA_ACTOR, delante: caja.delante * ESCALA_ACTOR };
}

/**
 * Lo que necesita cada movimiento ademas de su actor. El mundo es lo que
 * tiembla; los carteles van en HTML, encima del lienzo.
 */
interface Escena {
  mundo: Container;
  /** La capa de los actores, ordenada por zIndex. Dentro de `mundo`. */
  actores: Container;
  /** Uno contra uno: cuando cae un peleon, se acabo. */
  duelo: boolean;
  carteles: HTMLElement | null;
  menosMovimiento: boolean;
  /** Donde esta cada uno y hacia donde mira, al ir montando la linea de tiempo. */
  sitios: Map<string, Sitio>;
  /** Los letreros ya puestos, para que el siguiente no tape a uno que aun se lee. */
  letreros: Letrero[];
  /** El rotulo del arma que se esta leyendo de cada uno (ver `sujetarRotulo`). */
  rotulos: Map<string, { rotulo: Container; y: number; hasta: number }>;
  formacion: Formacion;
  /** El arma en la mano de cada uno, como algo que la linea de tiempo puede deshacer. */
  manos: Map<string, Mano>;
  /** Cuando queda libre el nombre de los bichos de cada bando (ver `NOMBRE_BICHO`). */
  nombreLibre: Map<'A' | 'B', number>;
  /** Los bichos que ya han caido: un peleon que cae encima los aparta (ver `apartarBichos`). */
  bichosCaidos: Set<string>;
  /** Los peleones ya tumbados (2v2): otro que cae encima los aparta (ver `apartarCaidos`). */
  peleonesCaidos: Set<string>;
  /**
   * El siguiente zIndex por encima de todos los actores: quien se acerca a
   * pegar pasa delante (ver el caso `approach`). Sube con cada acercamiento.
   */
  encima: number;
}

/**
 * El arma en la mano, con un accesor que GSAP sabe leer y escribir: `arma()` la
 * lee y `arma(id)` la cambia. Antes se cambiaba con `tl.call`, que solo se
 * dispara hacia delante: al volver a ver el combate, quien habia perdido el arma
 * empezaba a punos. Un `tl.set` sobre el accesor se deshace al retroceder, asi
 * que el arma sale del punto del combate en que se esta, no del camino hasta el.
 */
interface Mano {
  arma: (id?: string) => string;
}

function manoDe(view: ActorView): Mano {
  let actual = view.actor.weapon;
  return {
    arma: (id) => {
      if (id === undefined || id === actual) return actual;
      actual = id;
      changeWeapon(view, id);
      return actual;
    },
  };
}

/**
 * La linea de tiempo se monta en orden, asi que basta con ir apuntando donde
 * acaba cada movimiento. Sin esto el contacto se calculaba contra la casa del
 * rival: si el rival no estaba en casa, el atacante lo cruzaba, se quedaba
 * detras mirando al lado contrario y pegaba al aire.
 */
interface Sitio {
  x: number;
  /** Donde pisa. Solo cambia con los bichos delante: para pegarles hay que bajar a su fila. */
  y: number;
  facing: 1 | -1;
}

/**
 * Lo pone mirando hacia `facing`. Se voltea el cuerpo, no la raiz: la barra y
 * el nombre del bicho cuelgan de la raiz y no deben leerse al reves. Las poses
 * van en coordenadas del cuerpo, asi que se reflejan solas.
 */
function encarar(
  tl: gsap.core.Timeline,
  view: ActorView,
  sitio: Sitio,
  facing: 1 | -1,
  at: number,
): void {
  if (sitio.facing === facing) return;
  sitio.facing = facing;
  fijar(tl, view.body.scale, { x: facing * ESCALA_ACTOR }, at);
}

/**
 * Tinte del destello. Pixi multiplica el tinte, no lo suma: con el rojo del
 * numero (0xcc3333) el peleon entero se volvia una mancha granate y no se le
 * reconocia. Aclarado hacia el blanco, calienta el dibujo sin borrarlo.
 */
function aclarar(color: number, cuanto = 0.55): number {
  const canal = (desplazamiento: number): number => {
    const valor = (color >> desplazamiento) & 0xff;
    return Math.round(valor + (0xff - valor) * cuanto) << desplazamiento;
  };
  return canal(16) | canal(8) | canal(0);
}

/**
 * Con menos movimiento, cruzar el escenario es el desplazamiento mas grande de
 * la escena: se sustituye por un fundido corto que cambia de sitio a oscuras.
 */
function cortar(
  tl: gsap.core.Timeline,
  root: Container,
  { x, y }: { x: number; y: number },
  at: number,
  duration: number,
): void {
  const fundido = Math.min(0.08, duration / 3);
  // Hasta 0 del todo: Pixi aplica la transparencia pieza a pieza, y a medias
  // se ven los brazos a traves del torso.
  tl.to(root, { alpha: 0, duration: fundido }, at);
  fijar(tl, root, { x, y }, at + fundido);
  tl.to(root, { alpha: 1, duration: fundido }, at + fundido);
}

/** Lo que dura el destello: un parpadeo, no un estado. */
const DESTELLO = 0.11;

/**
 * Parte del beat del lanzamiento en la que el objeto sale de la mano: la pose
 * `throw` (art/poses.ts) llega al latigazo hacia delante en su 0.52.
 */
const SUELTA_DEL_TIRO = 0.5;

/**
 * Con que giro sale lo lanzado y con cual llega, en radianes. Lo ligero da dos vueltas
 * enteras y llega con el filo por delante; lo pesado, una; lo largo va de punta, como una
 * jabalina, y la baja al llegar. La vasija voltea despacio, que pesa y va llena.
 * `pasada`: lo que gira aun si lo esquivan, hasta quedar tumbado en el suelo.
 */
function giroDelTiro(weaponId: string): { de: number; a: number; pasada: number } {
  const arma = getWeapon(weaponId);
  if (arma.stock === 1) return { de: 0, a: Math.PI * 1.5, pasada: 0 };
  if (arma.category === 'larga') return { de: -0.12, a: 0.12, pasada: 0.15 };
  return { de: 0, a: Math.PI * (arma.category === 'pesada' ? 2 : 4), pasada: 2.95 };
}

/**
 * Temblor del mundo, amortiguado. La amplitud crece con el dano y tiene techo:
 * con un 30 en la cara, a pantalla completa, mas de 9 px marea.
 */
function temblor(tl: gsap.core.Timeline, mundo: Container, at: number, fuerza: number): void {
  const amplitud = Math.min(9, 2.5 + fuerza * 0.45);
  const pasos = [1, -0.7, 0.45, -0.2, 0];
  pasos.forEach((k, i) => {
    tl.to(
      mundo,
      { x: amplitud * k, y: amplitud * 0.35 * Math.abs(k), duration: 0.035, ease: 'none' },
      at + i * 0.035,
    );
  });
}

/** Medio cuerpo de cada uno. El rig mide unos 50 px de ancho, ya escalado. */
const MEDIO_CUERPO = 26 * ESCALA_ACTOR;

/**
 * Los actores se dibujan a ESCALA_ACTOR, asi que todo lo que se cuelga de ellos
 * (numeros, anillos, proyectiles) sube en la misma proporcion o se les queda por
 * la cintura. `y` va en negativo: hacia arriba.
 */
const arriba = (px: number): number => px * ESCALA_ACTOR;

/** Lo que tarda un numero de dano en subir y apagarse (COMBATE.md §5). */
const FLOTA = 0.6 * TIME_SCALE;

/** Lo que sube un letrero mientras se apaga. */
const SUBE = arriba(45);

/** Un letrero ya puesto: cuando sale, de donde y medio ancho suyo. */
interface Letrero {
  at: number;
  x: number;
  y: number;
  medio: number;
}

/** El alto de una linea de letrero, con su contorno. */
const ALTO_LETRERO = 40;
/** El hueco entre dos letreros de la misma linea. */
const AIRE_LETRERO = 8;
/** Mas lejos de su peleon, ya no se sabe de quien es. */
const LEJOS_LETRERO = 170;
/** Hasta aqui se lee: despues va casi apagado y otro puede pasarle por encima. */
const SE_LEE = FLOTA * 0.75;

/** Lo que ha subido un letrero a los `t` segundos de salir: el mismo `power2.out` de abajo. */
const subido = (t: number): number => SUBE * (1 - (1 - Math.min(1, t / FLOTA)) ** 3);

/** Cuanto se tapan dos letreros mientras se leen los dos: 0, nada; 1, uno encima del otro. */
function seTapan(antes: Letrero, nuevo: Letrero, quietos: boolean): number {
  const ancho = Math.min(
    antes.medio + nuevo.medio + AIRE_LETRERO - Math.abs(antes.x - nuevo.x),
    2 * Math.min(antes.medio, nuevo.medio) + AIRE_LETRERO,
  );
  if (ancho <= 0) return 0;
  let peor = 0;
  for (const p of [0, 0.5, 1]) {
    const t = nuevo.at + (antes.at + SE_LEE - nuevo.at) * p;
    const sube = quietos ? 0 : subido(t - antes.at) - subido(t - nuevo.at);
    peor = Math.max(peor, 1 - Math.abs(antes.y - sube - nuevo.y) / ALTO_LETRERO);
  }
  return peor;
}

/**
 * Donde sale un letrero. Sobre su peleon, si ahi no tapa a otro que aun se lee; si no, a un
 * lado de ese otro, y si a los lados no hay sitio, una linea mas abajo. Hay combos de cuatro
 * letreros en 0,4 s, y la contra pone los suyos entre los dos peleones. Hacia arriba no hay
 * sitio: ya sube hasta casi el borde. Nunca se sale de lo que se ve en un telefono.
 */
function sitioDeLetrero(
  escena: Escena,
  x0: number,
  y0: number,
  medio: number,
  at: number,
): { x: number; y: number } {
  const { izq, der } = ENCUADRE[escena.formacion].zona;
  const dentro = (x: number): number => Math.min(Math.max(x, izq + medio + 4), der - medio - 4);
  const vivos = escena.letreros.filter((l) => at - l.at < SE_LEE);
  let mejor = { x: dentro(x0), y: y0 };
  let menos = Infinity;
  for (const baja of [0, ALTO_LETRERO, 2 * ALTO_LETRERO]) {
    const lados = vivos.flatMap((l) => {
      const aparte = l.medio + medio + AIRE_LETRERO;
      return [l.x + aparte, l.x - aparte];
    });
    lados.sort((a, b) => Math.abs(a - x0) - Math.abs(b - x0));
    for (const x of [x0, ...lados].map(dentro)) {
      if (Math.abs(x - x0) > LEJOS_LETRERO) continue;
      const nuevo = { at, x, y: y0 + baja, medio };
      const tapa = Math.max(0, ...vivos.map((l) => seTapan(l, nuevo, escena.menosMovimiento)));
      if (tapa < menos) {
        menos = tapa;
        mejor = nuevo;
      }
      if (tapa === 0) break;
    }
    if (menos === 0) break;
  }
  escena.letreros.push({ at, x: mejor.x, y: mejor.y, medio });
  return mejor;
}

/** Con los bichos delante, el rotulo del arma va en el borde de abajo, bajo todos los pies. */
const ROTULO_DELANTE = 482;

/**
 * El rotulo del arma cuelga del peleon para irse con el, pero no de fila: si baja o sube a
 * otra mientras se lee, el rotulo se queda a su altura.
 */
function sujetarRotulo(
  tl: gsap.core.Timeline,
  escena: Escena,
  id: string,
  baja: number,
  at: number,
  /** Los del paso del peleon: con otra curva, el rotulo se le adelantaba y se cortaba abajo. */
  paso: { duration: number; ease: string },
): void {
  const suyo = escena.rotulos.get(id);
  if (baja === 0 || suyo === undefined || at >= suyo.hasta) return;
  suyo.y -= baja;
  tl.to(suyo.rotulo, { y: suyo.y, ...paso }, at);
}

/**
 * Lo que vuela y se queda por el suelo. Con los bichos delante, lo que cae a los pies de su
 * dueno queda detras de ellos: pintado por encima, el jabali lo llevaba en el lomo.
 */
function alSuelo(
  tl: gsap.core.Timeline,
  escena: Escena,
  pieza: Container,
  /** Donde cae, y cuando. */
  y: number,
  llega: number,
): void {
  if (escena.formacion !== 'delante' || y > SUELO + FILA_DE_SUELO) {
    escena.mundo.addChild(pieza);
    return;
  }
  pieza.zIndex = VOLANDO;
  escena.actores.addChild(pieza);
  // Sobre los caidos (0) y bajo todos los demas (desde 1).
  fijar(tl, pieza, { zIndex: 0.5 }, llega);
}
/** Por encima de cualquier `Escena.encima`. */
const VOLANDO = 1e6;

/** Cambia el arma de golpe en `at`, de forma que retroceder la devuelve. */
function cambiarArma(
  tl: gsap.core.Timeline,
  escena: Escena,
  id: string,
  arma: string,
  at: number,
): void {
  const mano = escena.manos.get(id);
  if (mano !== undefined) fijar(tl, mano, { arma }, at);
}

/** El rotulo del arma se lee entero: vive mas que un numero. */
const ROTULO = FLOTA * 1.6;

/**
 * Lo que se ve el nombre de un bicho al entrar. Los de un mismo bando entran
 * casi a la vez y montados unos sobre otros: los nombres salen de uno en uno,
 * cada uno cuando se ha apagado el anterior, o se taparian entre ellos.
 */
const NOMBRE_BICHO = FLOTA * 1.2;

/**
 * A que distancia del rival se planta quien ataca. Con punos se acercan hasta
 * casi tocarse; con un chuzo se quedan a un par de cuerpos, que para eso tiene
 * alcance (COMBATE.md §1.5).
 */
function hueco(weaponId: string): number {
  const alcance = weaponOf(weaponId)?.reach ?? 1;
  return MEDIO_CUERPO * 2 + alcance * 12 * ESCALA_ACTOR;
}

/**
 * Como salen los cascos de una vasija: hacia donde (-1 izquierda, 1 derecha,
 * sobre la direccion del tiro), cuanto se alejan y cuanto suben. Fijos, no al
 * azar: el mismo combate se ve igual cada vez, tambien al rebobinar.
 */
const ABANICO = {
  lado: [-0.9, 0.6, -0.4, 0.95, -0.15, 0.35, -0.7],
  lejos: [42, 53, 62, 70, 78, 87, 98],
  sube: [18, 26, 22, 30, 16, 34, 24],
  giro: [2.4, -3.1, 1.7, -2.2, 3.4, -1.5, 2.8],
};

/**
 * La vasija revienta en (x, y) y sus cascos saltan en abanico, rebotando un poco
 * hacia quien la tiro, y caen al suelo, donde se quedan un momento antes de
 * apagarse. Las gotas suben mas y se apagan en el aire. `u` es el tiempo del
 * vuelo: todo el estallido se mide con el, y asi sigue a la velocidad elegida.
 * Contra el suelo el abanico es bajo y abierto a los dos lados. Con menos
 * movimiento, los cascos aparecen junto al golpe y se apagan sin volar.
 */
function estallido(
  tl: gsap.core.Timeline,
  mundo: Container,
  piezas: { cascos: Container[]; gotas: Container[] },
  o: {
    x: number;
    y: number;
    pies: number;
    hacia: number;
    enSuelo: boolean;
    t: number;
    u: number;
    menosMovimiento: boolean;
  },
): void {
  const { x, y, pies, hacia, enSuelo, t, u } = o;
  const atras = enSuelo ? 0 : -hacia * 0.35;
  const altura = enSuelo ? 0.45 : 1;
  const sale = enSuelo ? 0.8 : 1;
  piezas.cascos.forEach((casco, i) => {
    casco.alpha = 0;
    mundo.addChild(casco);
    const lado = ABANICO.lado[i % 7] ?? 0;
    const dx = (lado + atras) * (ABANICO.lejos[i % 7] ?? 40) * sale;
    const giro = ABANICO.giro[i % 7] ?? 2;
    if (o.menosMovimiento) {
      fijar(tl, casco, { alpha: 1, x: x + dx * 0.25, y: y + (i % 3) * 3, rotation: giro * 0.2 }, t);
      tl.to(casco, { alpha: 0, duration: u }, t + u * 1.5);
      return;
    }
    const alto = y - (ABANICO.sube[i % 7] ?? 20) * altura;
    fromTo(
      tl,
      casco,
      { alpha: 1, x, y, rotation: 0 },
      { x: x + dx * 0.55, y: alto, rotation: giro * 0.4, duration: u * 0.55, ease: 'power2.out' },
      t,
    );
    tl.to(
      casco,
      {
        x: x + dx,
        y: pies - (i % 3) * 2,
        rotation: giro,
        duration: u * (enSuelo ? 0.5 : 0.9),
        ease: 'power2.in',
      },
      t + u * 0.55,
    );
    tl.to(casco, { alpha: 0, duration: u }, t + u * 3.5);
  });
  piezas.gotas.forEach((gota, i) => {
    gota.alpha = 0;
    mundo.addChild(gota);
    const lado = (ABANICO.lado[(i + 2) % 7] ?? 0) + atras;
    if (o.menosMovimiento) {
      fijar(tl, gota, { alpha: 1, x: x + lado * 10, y: y - 6 }, t);
      tl.to(gota, { alpha: 0, duration: u * 0.6 }, t + u * 0.6);
      return;
    }
    fromTo(
      tl,
      gota,
      { alpha: 1, x, y },
      {
        x: x + lado * (ABANICO.lejos[(i + 1) % 7] ?? 40) * 0.9,
        y: y - (ABANICO.sube[(i + 3) % 7] ?? 20) * altura * 1.6,
        duration: u * 0.6,
        ease: 'power2.out',
      },
      t,
    );
    tl.to(gota, { alpha: 0, y: `+=${12}`, duration: u * 0.5, ease: 'power1.in' }, t + u * 0.6);
  });
}

/**
 * Envoltorio de `fromTo` que fuerza `immediateRender: false`. NO usar
 * `timeline.fromTo` directamente.
 *
 * Por defecto GSAP aplica los valores de inicio al CREAR el tween, no cuando le
 * toca sonar. Como la linea de tiempo se construye entera de golpe, sin esto los
 * numeros de dano, los anillos y los proyectiles aparecen visibles desde el
 * primer fotograma y se quedan ahi quietos hasta su turno.
 *
 * Lo que va en `desde` y no en `hasta` (el `alpha: 1` con que aparece un
 * proyectil) se copia a `hasta` con el mismo valor. GSAP lo guarda aparte y,
 * sin `immediateRender`, lo pone en la primera pasada pero no tras `restart()`:
 * al ver el combate otra vez, la vasija volaba invisible y sus cascos solo se
 * veian cuando otro tween les tocaba el alpha.
 *
 * Y no es un `fromTo` de GSAP: es `desde` fijado en `at` y un `to` desde ahi. El
 * `fromTo` guarda su inicio en un tween interno que crea al sonar por primera
 * vez, y si la linea ya paso su ultimo tween (saltar al final) lo coloca pidiendo
 * `duration()`, que recorre la linea entera: ir al final de un combate largo
 * costaba el cuadrado de sus eventos. Van en el mismo instante y el fijado entra
 * antes, asi que el `to` arranca de `desde`; al rebobinar se deshacen al reves.
 */
function fromTo(
  linea: gsap.core.Timeline,
  objetivo: object,
  desde: gsap.TweenVars,
  hasta: gsap.TweenVars,
  at: number,
): void {
  fijar(linea, objetivo, desde, at);
  linea.to(objetivo, { ...desde, ...hasta, immediateRender: false }, at);
}

/**
 * Lo mismo que `timeline.set`, que NO se usa directamente: `set` pasa siempre la
 * posicion por `_parsePosition`, y este pide `duration()` aunque la posicion sea
 * un numero. Con la linea a medio montar eso recorre todos sus tweens, asi que
 * montar un combate largo crecia con el cuadrado de sus eventos. Un `to` de
 * duracion cero con la posicion en numero entra directo. `immediateRender: false`
 * es lo que `set` pone por defecto: no se aplica al crearlo, sino al sonar.
 */
function fijar(linea: gsap.core.Timeline, objetivo: object, valores: gsap.TweenVars, at: number) {
  linea.to(objetivo, { ...valores, duration: 0, immediateRender: false }, at);
}

/**
 * Toca una animacion del rig estirando sus keyframes a lo que dure el evento.
 * Las mascotas no tienen rig: se les hace un gesto equivalente de una pieza.
 */
export function playAnimation(
  tl: gsap.core.Timeline,
  view: ActorView,
  anim: AnimName,
  at: number,
  duration: number,
  facing: 1 | -1,
  variante: Pick<Variante, 'parada' | 'encadena' | 'remata' | 'arma' | 'contra'> = {},
  menosMovimiento = false,
): void {
  if (view.rig === null) {
    return playFallback(tl, view, anim, at, duration, facing, menosMovimiento);
  }

  const delante = view.rig.base.get('armFront');
  const atras = view.rig.base.get('armBack');
  const hombros = delante && atras ? { delante, atras } : undefined;
  const hecha = animacion(anim, { ...variante, hombros });
  const { contacto, adelanto } = hecha;
  let { frames } = hecha;
  // Con menos movimiento, el muerto se queda tumbado de golpe a mitad de la
  // caida, igual que el bicho (`caeDeEspaldas`): lo que cuenta es la pose final.
  if (menosMovimiento && anim === 'death') {
    frames = [{ t: 0, parts: poseFinal(frames) }];
    at += duration * 0.5;
  }
  // Un gesto que tiene que estar hecho al llegar el golpe empieza antes de su turno.
  if (adelanto !== undefined) at -= duration * adelanto;
  // Con impacto, la animacion se estira para que el contacto caiga al final del
  // turno de ataque: ahi empieza el del golpe, y el rival lo acusa en el acto.
  // La recuperacion sigue sonando por encima del turno siguiente.
  if (contacto !== undefined) duration = duration / contacto;
  tocarFrames(tl, view.rig, frames, at, duration);
}

/**
 * Los keyframes de una animacion sobre el rig, estirados a `duration`. Lo usa
 * `playAnimation` y la ficha, que tiene gestos propios que no son del combate.
 */
export function tocarFrames(
  tl: gsap.core.Timeline,
  rig: Rig,
  frames: readonly Frame[],
  at: number,
  duration: number,
): void {
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    if (frame === undefined) continue;
    const previo = i === 0 ? undefined : frames[i - 1];
    const desde = at + (previo?.t ?? 0) * duration;
    const tramo = i === 0 ? 0 : (frame.t - (previo?.t ?? 0)) * duration;

    for (const [name, pose] of Object.entries(frame.parts)) {
      const node = rig.parts.get(name as PartName);
      const base = rig.base.get(name as PartName);
      if (node === undefined || base === undefined) continue;

      // El giro del torso no es una propiedad del contenedor: lo anima el rig
      // y el pintado elige el torso del paso que toca (`girarTorso`).
      if (pose.giro !== undefined) {
        const giro = { valor: pose.giro };
        if (tramo === 0) fijar(tl, rig.giro, giro, desde);
        else
          tl.to(rig.giro, { ...giro, duration: tramo, ease: frame.ease ?? 'power1.inOut' }, desde);
      }

      // Igual el tumbado de la cadera: lo leen la capa de los brazos y la bota.
      if (pose.tumbado !== undefined) {
        const tumbado = { valor: pose.tumbado };
        if (tramo === 0) fijar(tl, rig.tumbado, tumbado, desde);
        else
          tl.to(
            rig.tumbado,
            { ...tumbado, duration: tramo, ease: frame.ease ?? 'power1.inOut' },
            desde,
          );
      }

      // La mano sube por el mango: el arma se desliza dentro de ella.
      if (pose.empuna !== undefined) {
        const arma = { x: -pose.empuna };
        if (tramo === 0) fijar(tl, rig.arma, arma, desde);
        else
          tl.to(rig.arma, { ...arma, duration: tramo, ease: frame.ease ?? 'power1.inOut' }, desde);
      }

      // La muneca gira la mano del arma, que no es una parte del rig.
      if (pose.muneca !== undefined) {
        const mano = { rotation: MANO + pose.muneca };
        if (tramo === 0) fijar(tl, rig.hand, mano, desde);
        else
          tl.to(rig.hand, { ...mano, duration: tramo, ease: frame.ease ?? 'power1.inOut' }, desde);
      }

      const destino: Record<string, number> = {};
      if (pose.rot !== undefined) destino['rotation'] = pose.rot;
      if (pose.x !== undefined) destino['x'] = base.x + pose.x;
      if (pose.y !== undefined) destino['y'] = base.y + pose.y;
      if (Object.keys(destino).length === 0) continue;

      // El primer frame se fija de golpe: es el punto de partida del gesto.
      if (tramo === 0) fijar(tl, node, destino, desde);
      else tl.to(node, { ...destino, duration: tramo, ease: frame.ease ?? 'power1.inOut' }, desde);
    }
  }
}

/**
 * Quien esquiva para contraatacar se queda donde cae (`ESQUIVA_DE_CONTRA`): al
 * caer, el hueco de la cadera pasa a la raiz en el mismo instante, y no se ve.
 * Desde ahi, la embestida de la contra recorre ese hueco hasta el rival. Un
 * bicho no salta al esquivar: no hay nada que pasar.
 */
function agazapar(
  tl: gsap.core.Timeline,
  view: ActorView,
  sitio: Sitio,
  at: number,
  duration: number,
): void {
  const hips = view.rig?.parts.get('hips');
  const base = view.rig?.base.get('hips');
  if (hips === undefined || base === undefined) return;
  const cae = at + duration * ESQUIVA_CAE.t;
  sitio.x += sitio.facing * ESCALA_ACTOR * ESQUIVA_CAE.x;
  fijar(tl, hips, { x: base.x }, cae);
  fijar(tl, view.root, { x: sitio.x }, cae);
}

/** Donde acaba cada parte: lo ultimo que dice de ella algun frame. */
function poseFinal(
  frames: readonly { parts: Partial<Record<PartName, Pose>> }[],
): Partial<Record<PartName, Pose>> {
  const final: Partial<Record<PartName, Pose>> = {};
  for (const frame of frames) {
    for (const [name, pose] of Object.entries(frame.parts) as [PartName, Pose][]) {
      final[name] = { ...final[name], ...pose };
    }
  }
  return final;
}

/**
 * Las estrellitas sobre la cabeza del que se queda tumbado. Donde esta la cabeza
 * sale de la pose final de la muerte: la cadera y lo que miden torso y cuello,
 * girados lo que la pose los gira. Van en el mundo, por encima de todo, y no en
 * el peleon, que se ha ido al fondo de la capa de actores.
 */
function estrellitas(
  tl: gsap.core.Timeline,
  escena: Escena,
  view: ActorView,
  sitio: Sitio,
  at: number,
): void {
  const rig = view.rig;
  if (rig === null) return;
  const final = poseFinal(animacion('death').frames);
  const cadera = rig.base.get('hips') ?? { x: 0, y: 0 };
  const cuello = rig.base.get('head') ?? { x: 0, y: 0 };
  // La cadera es la raiz y tambien gira: torso y cabeza van sobre su giro.
  const torso = (final.hips?.rot ?? 0) + (final.torso?.rot ?? 0);
  const cabeza = torso + (final.head?.rot ?? 0);
  // Del cuello al centro de la cabeza: lo que hay hasta los ojos.
  const MEDIA_CABEZA = 22;
  const [cx, cy] = girar(cuello.x, cuello.y, torso);
  const [hx, hy] = girar(0, -MEDIA_CABEZA, cabeza);
  const x = cadera.x + (final.hips?.x ?? 0) + cx + hx;
  const y = cadera.y + (final.hips?.y ?? 0) + cy + hy - ESTRELLITAS.sobre;
  const centroX = sitio.x + x * ESCALA_ACTOR * sitio.facing;
  const centroY = sitio.y + y * ESCALA_ACTOR;
  const { cuantas, ancho, alto } = ESTRELLITAS;
  const rx = ancho * ESCALA_ACTOR;
  const ry = alto * ESCALA_ACTOR;
  const piezas = Array.from({ length: cuantas }, () => {
    const estrella = makeEstrellita();
    estrella.alpha = 0;
    escena.mundo.addChild(estrella);
    return estrella;
  });
  const colocar = (angulo: number): void => {
    piezas.forEach((estrella, i) => {
      const a = angulo + (Math.PI * 2 * i) / cuantas;
      // Por delante del aro (seno positivo), algo mas grandes.
      const cerca = 0.85 + 0.25 * Math.sin(a);
      estrella.position.set(centroX + Math.cos(a) * rx, centroY + Math.sin(a) * ry);
      estrella.scale.set(cerca);
      estrella.rotation = a * 0.5;
    });
  };
  colocar(0);
  piezas.forEach((estrella) => {
    fromTo(tl, estrella, { alpha: 0 }, { alpha: 1, duration: 0.1 }, at);
  });
  // Se apagan siempre, tambien tras la ultima muerte: quietas hasta el final
  // del combate se quedaban colgadas sobre el caido.
  const { dura, apaga, vueltas } = ESTRELLITAS;
  piezas.forEach((estrella) => {
    tl.to(estrella, { alpha: 0, duration: apaga, ease: 'power1.in' }, at + dura);
  });
  // Con menos movimiento no giran: aparecen en su sitio y se apagan.
  if (escena.menosMovimiento) return;
  const giro = { angulo: 0 };
  // Arrancan deprisa y se van frenando hasta apagarse.
  fromTo(
    tl,
    giro,
    { angulo: 0 },
    {
      angulo: Math.PI * 2 * vueltas,
      duration: dura + apaga,
      ease: 'power2.out',
      onUpdate: () => colocar(giro.angulo),
    },
    at,
  );
}

/**
 * Lo que ocupa tumbado un peleon, de los pies a la coronilla y por detras de
 * donde estaba de pie, en el sistema del cuerpo (ver la pose final de `death`).
 */
const TUMBADO = { desde: -85, hasta: 30 };

/** La sombra de pie mide esto de radio en x (`sombraDe`, pixiScene.ts). */
const SOMBRA_DE_PIE = 46;

/**
 * La sombra del que cae se alarga bajo todo el cuerpo: de pie es una elipse bajo
 * los pies y, tumbado, la cabeza y el torso quedaban flotando sin sombra. La
 * llevan los mismos `TUMBADO`, ya en el lienzo: el cuerpo no se gira, la sombra si.
 */
function sombraTumbada(
  tl: gsap.core.Timeline,
  view: ActorView,
  sitio: Sitio,
  desde: number,
  hasta: number,
  menosMovimiento: boolean,
): void {
  const centro = ((TUMBADO.desde + TUMBADO.hasta) / 2) * ESCALA_ACTOR * sitio.facing;
  const radio = ((TUMBADO.hasta - TUMBADO.desde) / 2) * ESCALA_ACTOR * 0.85;
  const destino = { x: centro, duration: hasta - desde, ease: 'power2.in' };
  const escala = { x: radio / SOMBRA_DE_PIE, y: 0.9, duration: hasta - desde, ease: 'power2.in' };
  if (menosMovimiento) {
    fijar(tl, view.sombra, { x: centro }, desde);
    fijar(tl, view.sombra.scale, { x: escala.x, y: escala.y }, desde);
    return;
  }
  tl.to(view.sombra, destino, desde);
  tl.to(view.sombra.scale, escala, desde);
}

/**
 * Un peleon que cae de espaldas sobre un bicho muerto lo aparta: al tocar el
 * suelo, el cuerpo del bicho sale despedido un palmo fuera de su carril. Antes
 * quedaban los dos cadaveres apilados y, en el movil, eran una mancha. Solo los
 * de su misma fila de suelo: uno de mas al fondo no se pisa con el.
 */
function apartarBichos(
  tl: gsap.core.Timeline,
  views: Map<string, ActorView>,
  escena: Escena,
  view: ActorView,
  sitio: Sitio,
  at: number,
): void {
  const pies = sitio.y;
  // El carril, en x del mundo: hacia atras es `-facing`.
  const a = sitio.x + TUMBADO.desde * ESCALA_ACTOR * sitio.facing;
  const b = sitio.x + TUMBADO.hasta * ESCALA_ACTOR * sitio.facing;
  const [izquierda, derecha] = a < b ? [a, b] : [b, a];
  for (const id of escena.bichosCaidos) {
    const bicho = views.get(id);
    const suyo = escena.sitios.get(id);
    if (bicho === undefined || suyo === undefined) continue;
    if (Math.abs(suyo.y - pies) > FILA_DE_SUELO) continue;
    const { delante } = medidaDe(bicho);
    if (suyo.x + delante < izquierda || suyo.x - delante > derecha) continue;
    // Fuera del carril por el lado de la cabeza, que es hacia donde empuja la caida.
    const atras = -sitio.facing;
    const fuera = (atras < 0 ? izquierda : derecha) + atras * (delante + 6);
    const x = Math.min(SIZE.width - delante, Math.max(delante, fuera));
    if (escena.menosMovimiento) fijar(tl, bicho.root, { x }, at);
    else tl.to(bicho.root, { x, duration: 0.22, ease: 'power3.out' }, at);
    suyo.x = x;
  }
}

/** Lo que queda entre la cabeza del caido y el borde de lo que se ve. */
const AIRE_CAIDO = 16;
/** Lo que se va hacia el fondo al caer, para que sus bichos, delante, no le tapen el cuerpo. */
const CAE_ATRAS = 24;

/**
 * Con los bichos delante la ventana es justa: el que caia en su sitio dejaba la cabeza en el
 * borde y el cuerpo detras de sus bichos. Mientras cae se corre hacia el centro lo que le
 * falte, y un paso al fondo.
 */
function caerALaVista(
  tl: gsap.core.Timeline,
  escena: Escena,
  root: Container,
  sitio: Sitio,
  at: number,
  suelo: number,
): void {
  if (escena.formacion !== 'delante') return;
  const { izq, der } = ENCUADRE.delante.zona;
  const [a, b] = carrilTumbado(sitio);
  sitio.x += Math.max(0, izq + AIRE_CAIDO - a) + Math.min(0, der - AIRE_CAIDO - b);
  sitio.y -= CAE_ATRAS;
  const { x, y } = sitio;
  if (escena.menosMovimiento) fijar(tl, root, { x, y }, at);
  else tl.to(root, { x, y, duration: suelo - at, ease: 'power2.in' }, at);
}

/** Lo que asoma cada bicho tras el de delante cuando se apartan del caido. */
const ASOMA = 52;

/**
 * En el uno contra uno, los bichos del que cae se apartan en fila, en el mismo orden. Cada
 * uno por su cuenta (`apartarBichos`, `apartarVivos`) acababan todos en el mismo punto, uno
 * encima de otro, y es la foto con que se queda el combate.
 */
function apartarFila(
  tl: gsap.core.Timeline,
  views: Map<string, ActorView>,
  escena: Escena,
  view: ActorView,
  sitio: Sitio,
  at: number,
): void {
  // En `atras`, hacia donde cae la cabeza, todo crece: asi vale igual para los dos bandos.
  const atras = -sitio.facing;
  const [pies, cabeza] = [TUMBADO.hasta, TUMBADO.desde].map(
    (d) => atras * sitio.x - d * ESCALA_ACTOR,
  ) as [number, number];
  const fila = [...escena.sitios]
    .flatMap(([id, suyo]) => {
      const bicho = views.get(id);
      if (bicho?.rig !== null || bicho.actor.side !== view.actor.side) return [];
      return [{ bicho, suyo, delante: medidaDe(bicho).delante }];
    })
    // El que esta al otro lado, pegado al rival, no estorba.
    .filter(({ suyo, delante }) => atras * suyo.x + delante > pies)
    .sort((p, q) => atras * (p.suyo.x - q.suyo.x));
  let libre = -Infinity;
  for (const { bicho, suyo, delante } of fila) {
    const x = atras * Math.max(atras * suyo.x, cabeza + delante + 6, libre);
    libre = atras * x + ASOMA;
    if (x === suyo.x) continue;
    suyo.x = x;
    if (escena.menosMovimiento) fijar(tl, bicho.root, { x }, at);
    else tl.to(bicho.root, { x, duration: 0.3, ease: 'power2.out' }, at);
  }
}

/** Lo que ocupa en x del mundo un peleon tumbado en su sitio (ver `TUMBADO`). */
function carrilTumbado(sitio: Sitio): [number, number] {
  const a = sitio.x + TUMBADO.desde * ESCALA_ACTOR * sitio.facing;
  const b = sitio.x + TUMBADO.hasta * ESCALA_ACTOR * sitio.facing;
  return a < b ? [a, b] : [b, a];
}

/**
 * En 2v2, un peleon que cae donde ya esta tumbado su companero lo aparta, como
 * a los bichos: caian los dos en el mismo carril, uno encima del otro, y se
 * leia una pila de piernas. Va hacia el lado con sitio (el decorado tiene
 * bordes): el que menos se tiene que mover sin salirse del lienzo.
 */
function apartarCaidos(
  tl: gsap.core.Timeline,
  views: Map<string, ActorView>,
  escena: Escena,
  view: ActorView,
  sitio: Sitio,
  at: number,
): void {
  const pies = sitio.y;
  const [izquierda, derecha] = carrilTumbado(sitio);
  const HUECO = 6;
  for (const id of escena.peleonesCaidos) {
    const otro = views.get(id);
    const suyo = escena.sitios.get(id);
    if (otro === undefined || suyo === undefined) continue;
    if (Math.abs(suyo.y - pies) > FILA_DE_SUELO) continue;
    const [c, d] = carrilTumbado(suyo);
    if (d <= izquierda || c >= derecha) continue;
    // Las dos salidas, cada una sin pasarse del lienzo; gana la que menos lo mueve
    // de las que lo sacan del carril, o la que mas lo saca si ninguna lo logra.
    const salidas = [izquierda - HUECO - d, derecha + HUECO - c].map((mueve) => {
      const tope = Math.max(-c, Math.min(SIZE.width - d, mueve));
      const solapa = Math.max(0, Math.min(d + tope, derecha) - Math.max(c + tope, izquierda));
      return { tope, solapa };
    });
    salidas.sort((p, q) => p.solapa - q.solapa || Math.abs(p.tope) - Math.abs(q.tope));
    const mueve = salidas[0]?.tope ?? 0;
    if (mueve === 0) continue;
    const x = suyo.x + mueve;
    if (escena.menosMovimiento) fijar(tl, otro.root, { x }, at);
    else tl.to(otro.root, { x, duration: 0.25, ease: 'power3.out' }, at);
    suyo.x += mueve;
  }
}

/** Un peleon de pie en el lienzo: medio ancho y alto, para no plantarlo encima de un caido. */
const PELEON_DE_PIE = { medio: 24 * ESCALA_ACTOR, alto: 120 * ESCALA_ACTOR };

/** Lo que levanta del suelo un peleon tumbado (el pecho y las botas al cielo). */
const GROSOR_TUMBADO = 34 * ESCALA_ACTOR;

/**
 * Donde puede plantarse de pie `view` cerca de `x` sin pisar a un peleon
 * tumbado de su fila: `x` si esta libre, o el borde libre mas cercano del
 * carril del caido, sin salirse del lienzo. Los bichos vivos volvian a su casa
 * y la casa estaba debajo del cuerpo: en la foto final quedaban encima.
 */
function fueraDeCaidos(
  views: Map<string, ActorView>,
  escena: Escena,
  view: ActorView,
  x: number,
): number {
  const { medio, alto } =
    view.rig === null
      ? { medio: medidaDe(view).delante, alto: medidaDe(view).alto }
      : PELEON_DE_PIE;
  const pies = escena.sitios.get(view.actor.id)?.y ?? view.actor.home.y * SIZE.height;
  // Los tramos donde no cabe su centro: el carril de cada caido que le
  // taparia, ensanchado por su medio ancho.
  const ocupados: [number, number][] = [];
  for (const id of escena.peleonesCaidos) {
    const caido = views.get(id);
    const suyo = escena.sitios.get(id);
    if (caido === undefined || suyo === undefined || caido === view) continue;
    // Cuenta lo que se ve, no la fila: el caido va al fondo de la capa, y
    // quien este de pie una fila por delante o por detras le tapa igual.
    const suelo = suyo.y;
    // Con los bichos delante, su fila queda por debajo del cuerpo: no lo tapan.
    if (pies - suelo > FILA_APARTE) continue;
    if (pies - alto >= suelo || pies <= suelo - GROSOR_TUMBADO) continue;
    const [izquierda, derecha] = carrilTumbado(suyo);
    ocupados.push([izquierda - medio, derecha + medio]);
  }
  const libre = (p: number): boolean => ocupados.every(([a, b]) => p <= a || p >= b);
  if (libre(x)) return x;
  // El borde libre mas cercano dentro del lienzo. Uno a uno no vale: entre dos
  // caidos, salir de uno lo metia en el otro y volvia al principio.
  const bordes = ocupados
    .flat()
    .filter((p) => p >= medio && p <= SIZE.width - medio && libre(p))
    .sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return bordes[0] ?? x;
}

/** Al caer un peleon, los vivos que le quedan encima se apartan (ver `fueraDeCaidos`). */
function apartarVivos(
  tl: gsap.core.Timeline,
  views: Map<string, ActorView>,
  escena: Escena,
  at: number,
): void {
  for (const [id, suyo] of escena.sitios) {
    const vivo = views.get(id);
    if (vivo === undefined || escena.bichosCaidos.has(id) || escena.peleonesCaidos.has(id))
      continue;
    const x = fueraDeCaidos(views, escena, vivo, suyo.x);
    if (x === suyo.x) continue;
    if (escena.menosMovimiento) fijar(tl, vivo.root, { x }, at);
    else tl.to(vivo.root, { x, duration: 0.3, ease: 'power2.out' }, at);
    suyo.x = x;
  }
}

/** Gesto minimo para quien no tiene articulaciones. */
function playFallback(
  tl: gsap.core.Timeline,
  view: ActorView,
  anim: AnimName,
  at: number,
  duration: number,
  facing: 1 | -1,
  menosMovimiento: boolean,
): void {
  const { body } = view;
  const mitad = duration / 2;
  // El bicho gira sobre su centro (ver `drawActor`): su `y` en reposo no es 0.
  const suelo = body.y;

  if (anim === 'hit') {
    // Retrocede y se aplasta un instante: el golpe le entra en el cuerpo.
    tl.to(body, { x: facing * -10, duration: mitad, ease: 'power3.out' }, at);
    tl.to(body, { x: 0, duration: mitad, ease: 'power2.out' }, at + mitad);
    if (!menosMovimiento) {
      tl.to(body.scale, { y: ESCALA_ACTOR * 0.86, duration: mitad * 0.5, ease: 'power2.out' }, at);
      tl.to(body.scale, { y: ESCALA_ACTOR, duration: mitad, ease: 'power2.out' }, at + mitad * 0.5);
    }
  } else if (anim === 'evade') {
    tl.to(body, { y: suelo - 16, duration: mitad, ease: 'power2.out' }, at);
    tl.to(body, { y: suelo, duration: mitad, ease: 'power2.in' }, at + mitad);
  } else if (anim === 'death') {
    caeDeEspaldas(tl, body, suelo, at, duration, facing, menosMovimiento);
  } else if (anim.startsWith('attack')) {
    // Mordisco: se recoge hacia atras y se tira con la cabeza por delante. Gira
    // sobre su centro (ver `drawActor`), asi que el giro baja el morro.
    const recoge = duration * 0.35;
    const tira = duration * 0.25;
    tl.to(
      body,
      { x: facing * -4, rotation: -facing * 0.12, duration: recoge, ease: 'power2.out' },
      at,
    );
    tl.to(
      body,
      { x: facing * 16, rotation: facing * 0.18, duration: tira, ease: 'power3.in' },
      at + recoge,
    );
    tl.to(
      body,
      { x: 0, rotation: 0, duration: duration - recoge - tira, ease: 'power2.out' },
      at + recoge + tira,
    );
  } else if (anim === 'walk') {
    // Al trote: botes cortos. Antes cruzaba la escena quieto, como un recorte.
    const paso = 0.16;
    const pasos = Math.max(2, Math.round(duration / paso));
    const d = duration / pasos;
    for (let i = 0; i < pasos; i++) {
      tl.to(body, { y: suelo - 5, duration: d / 2, ease: 'sine.out' }, at + i * d);
      tl.to(body, { y: suelo, duration: d / 2, ease: 'sine.in' }, at + i * d + d / 2);
    }
  } else {
    tl.to(body.scale, { y: ESCALA_ACTOR * 1.06, duration: mitad }, at);
    tl.to(body.scale, { y: ESCALA_ACTOR, duration: mitad }, at + mitad);
  }
}

/**
 * La muerte de un bicho: el golpe lo encabrita hacia atras, da media vuelta en
 * el aire y cae de espaldas, patas arriba. Antes heredaba el giro del peleon
 * (1,4 rad sobre los pies), que tumba un cuerpo de pie pero a un cuadrupedo lo
 * ponia vertical. Gira hacia atras, lejos del rival: con `facing` 1 mira a la
 * derecha y la cabeza pasa por arriba hacia la izquierda, que en Pixi es giro
 * negativo. Su caja es casi simetrica, asi que patas arriba ocupa lo mismo y el
 * lomo apoya en el suelo sin mover el centro.
 */
function caeDeEspaldas(
  tl: gsap.core.Timeline,
  body: ActorView['body'],
  suelo: number,
  at: number,
  duration: number,
  facing: 1 | -1,
  menosMovimiento: boolean,
): void {
  const tumbado = -facing * Math.PI;
  if (menosMovimiento) {
    // Sin voltereta: se queda patas arriba de golpe, que es lo que cuenta.
    fijar(tl, body, { rotation: tumbado }, at + duration * 0.5);
    return;
  }
  const sube = duration * 0.3;
  tl.to(body, { rotation: -facing * 0.6, y: suelo - 22, duration: sube, ease: 'power2.out' }, at);
  tl.to(
    body,
    { rotation: tumbado, y: suelo, duration: duration * 0.5, ease: 'power2.in' },
    at + sube,
  );
  // Rebota una vez contra el suelo y se queda.
  tl.to(body, { y: suelo - 5, duration: duration * 0.1, ease: 'power1.out' }, at + duration * 0.8);
  tl.to(body, { y: suelo, duration: duration * 0.1, ease: 'power1.in' }, at + duration * 0.9);
}

function addMove(
  tl: gsap.core.Timeline,
  views: Map<string, ActorView>,
  escena: Escena,
  move: Move,
  at: number,
  duration: number,
): void {
  // El cartel no es de nadie: se pinta en medio de la pantalla.
  if (move.kind === 'announce') {
    if (escena.carteles === null) return;
    const label = colgarCartel(escena.carteles, move.text, move);
    if (!escena.menosMovimiento) {
      fromTo(
        tl,
        label,
        { scale: 0.6 },
        { scale: 1, duration: duration * 0.45, ease: 'back.out(2)' },
        at,
      );
    }
    fromTo(tl, label, { opacity: 0 }, { opacity: 1, duration: duration * 0.25 }, at);
    // El de cierre se queda: es quien gano, y `Ir al final` aterriza justo aqui.
    if (!move.queda) tl.to(label, { opacity: 0, duration: duration * 0.3 }, at + duration * 0.7);
    return;
  }

  const id = move.kind === 'projectile' ? move.from : move.id;
  const view = views.get(id);
  const sitio = escena.sitios.get(id);
  if (view === undefined || sitio === undefined) return;
  const { root, body } = view;
  const { mundo, menosMovimiento, sitios } = escena;
  const homeX = view.actor.home.x * SIZE.width;
  const homeY = view.actor.home.y * SIZE.height;
  const mitad = duration / 2;

  switch (move.kind) {
    case 'appear': {
      fromTo(tl, root, { alpha: 0, y: homeY - arriba(40) }, { alpha: 1, y: homeY, duration }, at);
      if (view.nombre === null) break;
      const lado = view.actor.side;
      const desde = Math.max(at + duration, escena.nombreLibre.get(lado) ?? 0);
      escena.nombreLibre.set(lado, desde + NOMBRE_BICHO);
      fromTo(tl, view.nombre, { alpha: 0 }, { alpha: 1, duration: 0.12 }, desde);
      tl.to(
        view.nombre,
        { alpha: 0, duration: NOMBRE_BICHO * 0.3, ease: 'power1.in' },
        desde + NOMBRE_BICHO * 0.7,
      );
      break;
    }

    case 'approach':
    case 'lunge': {
      const target = views.get(move.toward);
      const suyo = sitios.get(move.toward);
      if (target === undefined || suyo === undefined) return;
      // Desde donde esta cada uno AHORA, no desde su casa.
      const hacia = suyo.x === sitio.x ? sitio.facing : suyo.x > sitio.x ? 1 : -1;
      const contacto = suyo.x - hacia * hueco(move.weapon);
      sitio.x = contacto;
      // Con los bichos delante, ademas, a su fila: los pies de los dos a la misma altura.
      const baja = escena.formacion === 'delante' ? suyo.y - sitio.y : 0;
      sitio.y += baja;
      const ease = move.kind === 'approach' ? 'power2.out' : 'power2.in';
      sujetarRotulo(tl, escena, id, baja, at, { duration, ease });
      // Quien se acerca a pegar se pinta delante del rival. El arma de este,
      // en reposo, apunta adelante y le atravesaba el cuerpo: la chaira asoma
      // un poco y el chuzo le pasa de lado a lado, porque el hueco lo pone el
      // arma del que ataca. Por detras, se lee como un arma que pasa a su lado.
      fijar(tl, root, { zIndex: escena.encima++ }, at);
      encarar(tl, view, sitio, hacia, at);
      // El rival se vuelve hacia quien llega: un bicho que viene por la espalda
      // no debe encontrarse una guardia mirando al otro lado.
      encarar(tl, target, suyo, hacia === 1 ? -1 : 1, at);

      // Los dos se plantan y SE QUEDAN. La vuelta la hace el movimiento
      // `retreat`, al cerrar el turno: si volviera aqui, los impactos
      // encadenados de un combo saldrian desde lejos (COMBATE.md §5).
      if (menosMovimiento) {
        // La embestida sale de la distancia de golpe: apenas hay trayecto, y un
        // segundo fundido seguido del primero solo parpadea.
        if (move.kind === 'lunge') fijar(tl, root, { x: contacto, y: sitio.y }, at);
        else cortar(tl, root, sitio, at, duration);
        break;
      }
      tl.to(root, { x: contacto, y: sitio.y, duration, ease }, at);
      break;
    }

    case 'pose':
      // Andar sin desplazarse (ver `cortar`) seria andar en el sitio.
      if (menosMovimiento && move.anim === 'walk') break;
      // Celebra donde dio el ultimo golpe, pero no encima de un caido: en 2v2
      // ese sitio podia ser el cuerpo de alguien que cayo antes.
      if (move.anim.startsWith('victory')) {
        const x = fueraDeCaidos(views, escena, view, sitio.x);
        if (x !== sitio.x) {
          if (menosMovimiento) fijar(tl, root, { x }, at);
          else tl.to(root, { x, duration: Math.min(0.3, duration * 0.3), ease: 'power2.out' }, at);
          sitio.x = x;
        }
      }
      playAnimation(tl, view, move.anim, at, duration, sitio.facing, move, menosMovimiento);
      if (move.anim === 'evade' && move.contra === true) agazapar(tl, view, sitio, at, duration);
      break;

    case 'flash':
      // `set` en vez de tween: interpolar un color como entero da colores falsos.
      fijar(tl, body, { tint: aclarar(move.color) }, at);
      fijar(tl, body, { tint: BLANCO }, at + Math.min(DESTELLO, duration * 0.6));
      break;

    case 'impact': {
      // La chispa sale del lado que mira al rival, a la altura del pecho: ahi
      // llega el golpe, sea punetazo, estocada o proyectil.
      const chispa = makeImpacto(move.parada);
      // La parada choca con el antebrazo de la guardia, algo por debajo: el
      // ataque parado apunta ahi (ver `animacion` en poses.ts).
      // Al bicho, en su pecho: con las medidas del peleon la chispa caia delante
      // del hocico del chucho y dentro del cuerpo del jabali.
      const bicho = view.rig === null ? medidaDe(view) : null;
      const alto = bicho !== null ? bicho.alto * 0.55 : arriba(move.parada ? 64 : 72);
      chispa.x =
        sitio.x + sitio.facing * (bicho !== null ? bicho.delante * 0.75 : MEDIO_CUERPO * 0.7);
      chispa.y = sitio.y - alto;
      chispa.rotation = (move.fuerza % 5) * 0.3;
      chispa.alpha = 0;
      mundo.addChild(chispa);
      // Aparece de golpe con el contacto y se apaga sola. El `set` es lo que la
      // enciende: el `fromTo` del apagado no la pinta hasta que le toca.
      fijar(tl, chispa, { alpha: 1 }, at);
      // Se apaga mientras el golpe sigue congelado: si dura mas que el contacto,
      // queda flotando en el aire cuando el puno ya se ha ido.
      tl.to(chispa, { alpha: 0, duration: 0.11, ease: 'power1.in' }, at + 0.04);
      if (!menosMovimiento) {
        fromTo(
          tl,
          chispa.scale,
          { x: 0.35, y: 0.35 },
          { x: 1.15, y: 1.15, duration: 0.2, ease: 'power3.out' },
          at,
        );
        if (!move.parada) temblor(tl, mundo, at, move.fuerza);
      }
      break;
    }

    case 'pulse':
      tl.to(body.scale, { y: ESCALA_ACTOR * 1.05, duration: mitad }, at);
      tl.to(body.scale, { y: ESCALA_ACTOR, duration: mitad }, at + mitad);
      break;

    case 'hp': {
      const parte = Math.max(0, move.hp / view.actor.maxHp);
      // El peleon lleva su barra en el marcador de HTML; el bicho, una propia
      // de Pixi encima. Se animan igual, pero no por la misma propiedad.
      if (view.hpFill !== null) {
        tl.to(view.hpFill.scale, { x: parte, duration, ease: 'power1.out' }, at);
      } else if (view.hpDom !== null) {
        tl.to(view.hpDom, { scaleX: parte, duration, ease: 'power1.out' }, at);
      }
      break;
    }

    case 'float': {
      if (move.rotulo === true) {
        // Bajo los pies, en la franja del suelo: ahi no hay cuerpos ni numeros
        // con los que chocar, y se lee como una placa con lo que lleva. Va
        // colgado del peleon, no del mundo: si echa a andar, se lo lleva.
        const rotulo = makeFloater(move.text, move.color, true);
        // Con los bichos delante, por debajo de su fila: bajo los pies caia encima de ellos.
        rotulo.y = escena.formacion === 'delante' ? ROTULO_DELANTE - sitio.y : 33;
        const { izq, der } = ENCUADRE[escena.formacion].zona;
        const medio = rotulo.width / 2 + 6;
        rotulo.x = Math.min(Math.max(sitio.x, izq + medio), der - medio) - sitio.x;
        escena.rotulos.set(id, { rotulo, y: rotulo.y, hasta: at + ROTULO });
        rotulo.alpha = 0;
        root.addChild(rotulo);
        fromTo(tl, rotulo, { alpha: 0 }, { alpha: 1, duration: 0.12 }, at);
        tl.to(rotulo, { alpha: 0, duration: ROTULO * 0.3, ease: 'power1.in' }, at + ROTULO * 0.7);
        break;
      }
      const label = makeFloater(move.text, move.color);
      const alto = view.rig === null ? medidaDe(view).alto + 40 : arriba(135);
      const { x, y: y0 } = sitioDeLetrero(escena, sitio.x, sitio.y - alto, label.width / 2, at);
      label.x = x;
      label.y = y0;
      label.alpha = 0;
      mundo.addChild(label);
      // Los numeros viven 600 ms propios (COMBATE.md §5), no lo que dure su
      // hueco: en un combo el hueco es corto y se irian antes de poder leerlos.
      // Salta con el golpe y luego se va: el pico lo hace legible, la subida
      // lo saca de en medio antes del siguiente.
      fijar(tl, label, { alpha: 1 }, at);
      tl.to(label, { alpha: 0, duration: FLOTA * 0.4, ease: 'power1.in' }, at + FLOTA * 0.6);
      if (!menosMovimiento) {
        fromTo(
          tl,
          label.scale,
          { x: 0.4, y: 0.4 },
          { x: 1, y: 1, duration: 0.16, ease: 'back.out(3)' },
          at,
        );
        fromTo(tl, label, { y: y0 }, { y: y0 - SUBE, duration: FLOTA, ease: 'power2.out' }, at);
      }
      break;
    }

    case 'weapon':
      // Cambiar la forma no se puede interpolar: se hace de golpe y se marca con un salto.
      cambiarArma(tl, escena, id, move.weapon, at);
      fromTo(
        tl,
        body.scale,
        { y: ESCALA_ACTOR * 0.94 },
        { y: ESCALA_ACTOR, duration, ease: 'back.out(2)' },
        at,
      );
      break;

    case 'projectile': {
      const target = views.get(move.to);
      const suyo = sitios.get(move.to);
      if (target === undefined || suyo === undefined) return;
      if (suyo.x !== sitio.x) encarar(tl, view, sitio, suyo.x > sitio.x ? 1 : -1, at);
      const colores = view.rig?.colors;
      const queda = move.queda === true && colores !== undefined;
      const revienta = move.revienta === true && colores !== undefined;
      // Vuela el dibujo de lo que se lanza, sea arma de mano, vasija o municion:
      // antes la municion (cuchillos, camotes) volaba como una bola gris.
      // Sin rig no hay colores con que pintarla, pero los bichos no lanzan.
      const suelta = at + duration * SUELTA_DEL_TIRO;
      if (move.vacia === true) cambiarArma(tl, escena, id, 'punos', suelta);
      if (colores === undefined) break;
      const hacia = suyo.x >= sitio.x ? 1 : -1;
      const bala = makeArmaSuelta(move.weapon, colores);
      bala.scale.x *= hacia;
      bala.alpha = 0;
      // Sale de la mano al soltarla (la pose `throw` suelta a mitad) y llega al
      // acabar el beat: el siguiente es el impacto, la parada o la esquiva.
      const vuelo = duration - duration * SUELTA_DEL_TIRO;
      // A la altura de quien lo recibe: un bicho es bajo, y apuntando al pecho de
      // un peleon el tiro le pasaba por encima (la chispa ya lo hace asi).
      const destinoY = suyo.y - (target.rig === null ? medidaDe(target).alto * 0.5 : arriba(70));
      const { de, a, pasada } = giroDelTiro(move.weapon);
      const giro = hacia * a;
      // Un arma de mano para al tocarlo, por delante del pecho; esquivada, sigue de largo.
      const hasta = queda && move.falla !== true ? suyo.x - hacia * MEDIO_CUERPO * 0.6 : suyo.x;
      fromTo(
        tl,
        bala,
        // De la mano en el latigazo de `throw`: desde el pecho, las largas cruzaban la cara.
        {
          alpha: 1,
          x: sitio.x + hacia * MEDIO_CUERPO * 1.4,
          y: sitio.y - arriba(105),
          rotation: hacia * de,
        },
        { x: hasta, y: destinoY, rotation: giro, duration: vuelo, ease: 'none' },
        suelta,
      );
      const llega = suelta + vuelo;
      if (queda) alSuelo(tl, escena, bala, suyo.y, llega + vuelo * 0.6);
      else mundo.addChild(bala);
      // Donde acaba en el suelo: a los pies del rival si le dio o la paro, mas
      // alla si la esquivo. Tumbada y algo ladeada, como cae un arma.
      const pies = suyo.y - arriba(3);
      const sueloX = move.falla === true ? suyo.x + hacia * 110 : suyo.x - hacia * MEDIO_CUERPO;
      if (revienta && colores !== undefined) {
        const piezas = makeAnicos(move.weapon, colores);
        const reventar = (x: number, y: number, t: number, enSuelo: boolean): void => {
          fijar(tl, bala, { alpha: 0 }, t);
          estallido(tl, mundo, piezas, {
            x,
            y,
            pies,
            hacia,
            enSuelo,
            t,
            u: vuelo,
            menosMovimiento,
          });
        };
        if (move.falla !== true) {
          // Revienta contra el rival, por delante del pecho: ahi cae el golpe.
          reventar(suyo.x - hacia * MEDIO_CUERPO * 0.6, destinoY, llega, false);
          break;
        }
        // Esquivada: sigue de largo y revienta contra el suelo.
        const cae = vuelo * 0.6;
        tl.to(bala, { x: sueloX, y: pies - arriba(8), duration: cae, ease: 'power2.in' }, llega);
        reventar(sueloX, pies - arriba(4), llega + cae, true);
        break;
      }
      if (queda) {
        tl.to(
          bala,
          {
            x: sueloX,
            y: pies,
            // Tumbada: a mitad de vuelta quedaba de canto, como clavada en el aire.
            rotation: giro + hacia * (move.falla === true ? pasada : 0.35),
            duration: vuelo * 0.6,
            ease: 'power2.in',
          },
          llega,
        );
        break;
      }
      if (move.falla !== true) {
        fijar(tl, bala, { alpha: 0 }, llega);
        break;
      }
      // Esquivada: sigue de largo, cae al suelo y se apaga.
      tl.to(
        bala,
        {
          x: sueloX,
          y: destinoY + arriba(55),
          rotation: giro + hacia * 2.4,
          duration: vuelo * 0.6,
          ease: 'power1.in',
        },
        llega,
      );
      tl.to(bala, { alpha: 0, duration: 0.12 }, suelta + vuelo * 1.6 - 0.12);
      break;
    }

    case 'toss': {
      // Al morir, el golpe se la arranca: sale con el latigazo, no al empezar a caer.
      // Con menos movimiento no vuela: aparece en el suelo a la vez que el cuerpo
      // se queda tumbado, a mitad de la caida (ver `playAnimation`).
      if (move.muere === true) at += duration * (menosMovimiento ? 0.5 : MUERTE.suelta);
      cambiarArma(tl, escena, id, 'punos', at);
      const colores = view.rig?.colors;
      // Sale de la mano hacia atras, lejos del rival.
      const atras = -sitio.facing;
      const manoY = sitio.y - arriba(70);
      // Cae algo por delante de los pies, mas cerca de quien mira: a la altura
      // de los pies se confundia con las patas de los bichos de detras.
      const suelo = sitio.y + arriba(7);
      // El beat dura lo que el golpe, y a esa velocidad el vuelo no se leia:
      // solo la salida y el aterrizaje. Sigue volando por encima del siguiente.
      // Al morir aterriza poco despues que la espalda: se oyen dos golpes.
      const vuelo =
        move.muere === true ? duration * (MUERTE.suelo + 0.14 - MUERTE.suelta) : duration * 2.2;
      // Sin rig (un bicho) no hay arma que pintar: nunca la lleva.
      if (colores === undefined) break;
      // Un tiro parabolico de verdad: de lado avanza a ritmo constante y gira
      // igual, y de alto sube frenando y cae acelerando (`power2` son esas dos
      // mitades de la parabola). Antes `x` frenaba en la cima con la altura y
      // el vuelo se leia como una V. La subida dura lo que pide la gravedad:
      // con la caida mas larga que la subida, sale de la raiz de su proporcion.
      const vuela = (
        pieza: Container,
        desdeX: number,
        x: number,
        alto: number,
        giro: number,
        // Cuanto mas al fondo cae (positivo) o mas cerca (negativo): asi los
        // trozos se reparten por el suelo en vez de caer en fila.
        fondo = 0,
        // Botes contra el suelo al caer. Devuelve cuando se queda quieta.
        botes = 0,
        // Con botes, el giro con que se queda quieta. Sin el, los botes siguen
        // el giro del vuelo, frenando, y acaba donde caiga.
        quieta?: number,
      ): number => {
        const y = suelo - arriba(fondo);
        if (menosMovimiento) {
          // Con botes, el giro del vuelo no es donde acaba: el bote la sigue
          // girando hasta tumbarla. Sin el, la lanza del muerto quedaba de pie.
          const tumbada = botes > 0 ? (quieta ?? Math.round(giro / Math.PI) * Math.PI) : giro;
          fijar(tl, pieza, { alpha: 1, x, y, rotation: tumbada }, at);
          return at;
        }
        // Sin `alto` no sube: se suelta y cae desde la mano, sin la media
        // parabola de subida (la raiz de abajo dividiria por cero).
        const cima = manoY - arriba(alto);
        const sube = alto > 0 ? vuelo / (1 + Math.sqrt((y - cima) / (manoY - cima))) : 0;
        fromTo(
          tl,
          pieza,
          { alpha: 1, x: desdeX, rotation: 0 },
          { x, rotation: giro, duration: vuelo, ease: 'none' },
          at,
        );
        if (sube > 0) {
          fromTo(tl, pieza, { y: manoY }, { y: cima, duration: sube, ease: 'power2.out' }, at);
          tl.to(pieza, { y, duration: vuelo - sube, ease: 'power2.in' }, at + sube);
        } else {
          fromTo(tl, pieza, { y: manoY }, { y, duration: vuelo, ease: 'power2.in' }, at);
        }

        // Cada bote es otra parabola, mas baja: sube un 28% de lo que cayo y
        // cada uno siguiente un 30% del anterior. Su tiempo sale de su altura,
        // con la misma gravedad, y el suelo le roba avance y giro en cada uno.
        const caida = y - cima;
        const bajada = vuelo - sube;
        let t = at + vuelo;
        let px = x;
        let pg = giro;
        let vx = (x - desdeX) / vuelo;
        let vg = giro / vuelo;
        let h = caida * 0.28;
        // Con `quieta`, cada bote gira su parte de lo que falta, la primera la
        // mayor (0.4 de la anterior, como el freno de abajo).
        const pesos = Array.from({ length: botes }, (_, b) => 0.4 ** b);
        const total = pesos.reduce((a, w) => a + w, 0);
        for (let b = 0; b < botes; b++) {
          vx *= 0.45;
          vg *= 0.4;
          const dura = 2 * bajada * Math.sqrt(h / caida);
          px += vx * dura;
          pg += quieta === undefined ? vg * dura : ((quieta - giro) * (pesos[b] ?? 0)) / total;
          tl.to(pieza, { x: px, rotation: pg, duration: dura, ease: 'none' }, t);
          tl.to(pieza, { y: y - h, duration: dura / 2, ease: 'power2.out' }, t);
          tl.to(pieza, { y, duration: dura / 2, ease: 'power2.in' }, t + dura / 2);
          t += dura;
          h *= 0.3;
        }
        return t;
      };
      if (move.rota !== true) {
        // Desarmado: el arma entera da una vuelta y se queda tumbada en el
        // suelo hasta el final, como la que se lanza y no vuelve.
        const arma = makeArmaSuelta(move.weapon, colores);
        arma.alpha = 0;
        arma.scale.x *= sitio.facing;
        alSuelo(tl, escena, arma, sitio.y, at + vuelo);
        if (move.muere === true) {
          // Al morir, la mano la suelta: no sube, cae desde la mano. Lleva el
          // impulso de los brazos, que se van hacia delante con el golpe, y cae
          // delante de los pies. Hacia atras caia encima del cuerpo tumbado;
          // saltando hacia arriba parecia que la lanzaba. Apenas gira al caer
          // (soltada, no lanzada), bota dos veces y se queda plana: a giro 0
          // el arma ya esta tumbada.
          const delante = sitio.facing;
          vuela(arma, sitio.x, sitio.x + delante * 55, 0, delante * 0.35, 0, 2, 0);
          break;
        }
        vuela(arma, sitio.x, sitio.x + atras * 80, 24, atras * (Math.PI * 2 + 0.3));
        break;
      }
      // Rota: los tres trozos salen juntos, como estaban, y revientan en
      // abanico: el del puno hacia atras y al fondo, la punta hacia el rival y
      // hacia delante, y el del medio salta alto y cae a un lado. Al llegar al
      // suelo botan dos o tres veces, y se apagan. Cada rotura varia distancia,
      // altura, giro, donde cae y los botes con un azar que sale del combate
      // (`semilla`): la misma pelea se ve igual cada vez.
      const azar = mulberry32(move.semilla ?? 0);
      const entre = (min: number, max: number): number => min + (max - min) * azar();
      makeArmaRota(move.weapon, colores).forEach(({ trozo, desde }, i) => {
        trozo.alpha = 0;
        trozo.scale.x *= sitio.facing;
        alSuelo(tl, escena, trozo, sitio.y, at + vuelo);
        const tramo =
          desde < 0
            ? { x: atras * 95, alto: 70, fondo: 12, vueltas: 1.5 }
            : desde > 0
              ? { x: sitio.facing * 110, alto: 55, fondo: -10, vueltas: 2 }
              : { x: sitio.facing * 25, alto: 90, fondo: 24, vueltas: 1 };
        const lejos = tramo.x * entre(0.8, 1.2);
        const alto = tramo.alto * entre(0.8, 1.2);
        const vueltas = tramo.vueltas + entre(-0.5, 0.5);
        const fondo = tramo.fondo + entre(-6, 6);
        const botes = azar() < 0.5 ? 2 : 3;
        const hacia = lejos < 0 ? -1 : 1;
        const giro = hacia * (Math.PI * vueltas + 0.4);
        const desdeX = sitio.x + desde * ESCALA_ACTOR * sitio.facing;
        const quieto = vuela(trozo, desdeX, sitio.x + lejos, alto, giro, fondo, botes);
        tl.to(trozo, { alpha: 0, duration: 0.3 }, quieto + 0.5 + i * 0.1);
      });
      break;
    }

    case 'ring': {
      const anillo = makeRing(move.color);
      anillo.x = sitio.x;
      anillo.y = sitio.y - arriba(60);
      anillo.alpha = 0;
      mundo.addChild(anillo);
      fromTo(tl, anillo, { alpha: 0.9 }, { alpha: 0, duration, ease: 'power1.out' }, at);
      fromTo(tl, anillo.scale, { x: 0.3, y: 0.3 }, { x: 1.7, y: 1.7, duration }, at);
      break;
    }

    case 'retreat': {
      // A casa, salvo que en casa haya un caido: entonces al lado.
      const ease = 'power1.out';
      sujetarRotulo(tl, escena, id, homeY - sitio.y, at, { duration, ease });
      sitio.y = homeY;
      sitio.x = fueraDeCaidos(views, escena, view, homeX);
      if (menosMovimiento) cortar(tl, root, sitio, at, duration);
      else tl.to(root, { x: sitio.x, y: homeY, duration, ease }, at);
      // Vuelve a mirar al frente, y con el los que se habian girado para
      // recibirle y siguen en casa.
      for (const [otro, suyo] of sitios) {
        const otraVista = views.get(otro);
        if (otraVista === undefined) continue;
        if (otro !== id && suyo.x !== otraVista.actor.home.x * SIZE.width) continue;
        encarar(tl, otraVista, suyo, otraVista.actor.facing, at);
      }
      break;
    }

    // Las caras van por su propia pista (ver `ponerCaras`): un gesto suelto no
    // sabe si el siguiente lo corta.
    case 'face':
      break;

    case 'fall':
      if (view.rig === null) {
        // El bicho caido se va al fondo de la capa de actores, detras de los
        // vivos y de su dueno, y se tine en vez de transparentarse (ver APAGADO).
        fijar(tl, root, { zIndex: 0 }, at + duration * 0.5);
        fijar(tl, view.body, { tint: APAGADO }, at + duration * 0.5);
        escena.bichosCaidos.add(id);
        // Un bicho que muere encima de un peleon ya tumbado se aparta al caer.
        const fuera = fueraDeCaidos(views, escena, view, sitio.x);
        if (fuera !== sitio.x) {
          if (menosMovimiento) fijar(tl, root, { x: fuera }, at);
          else tl.to(root, { x: fuera, duration: duration * 0.5, ease: 'power2.out' }, at);
          sitio.x = fuera;
        }
      } else {
        // Como el bicho: al fondo de la capa de actores y tenido. Con alfa (era
        // 0.75) Pixi apaga cada forma por separado y se le veian el suelo y sus
        // propios solapes a traves; y en 2v2 se pintaba encima de los vivos.
        // El tinte entra en tres pasos al tocar el suelo: interpolar un color
        // como entero da colores falsos (ver `flash`).
        const suelo = at + duration * MUERTE.suelo;
        caerALaVista(tl, escena, root, sitio, at, suelo);
        fijar(tl, root, { zIndex: 0 }, at + duration * 0.5);
        CAIDO.forEach((cuanto, i) => {
          fijar(tl, view.body, { tint: aclarar(APAGADO, cuanto) }, suelo + i * 0.06);
        });
        estrellitas(tl, escena, view, sitio, suelo);
        // Lo ultimo que se mueve: ya quieto, la pierna levantada cede un poco y el
        // pie se desliza, despacio. Sin gag: es el cuerpo que se rinde. Fuera de
        // la pose porque en ella el ultimo tramo dura unos 80 ms y no se veia.
        const muslo = view.rig.parts.get('legFront');
        const canilla = view.rig.parts.get('shinFront');
        if (!menosMovimiento && muslo !== undefined && canilla !== undefined) {
          const cuando = at + duration + AFLOJA.tras;
          const como = { duration: AFLOJA.dura, ease: 'sine.inOut' };
          tl.to(muslo, { rotation: AFLOJA.muslo, ...como }, cuando);
          tl.to(canilla, { rotation: AFLOJA.canilla, ...como }, cuando);
        }
        // Con menos movimiento la pose salta a mitad del hueco: la sombra, con ella.
        if (menosMovimiento) sombraTumbada(tl, view, sitio, at + duration * 0.5, suelo, true);
        else sombraTumbada(tl, view, sitio, at + duration * 0.4, suelo, false);
        if (escena.duelo) {
          if (escena.formacion === 'lados') apartarFila(tl, views, escena, view, sitio, suelo);
          // Ya no se pelea: las barras de los bichos solo tapan.
          for (const { barra } of views.values()) {
            if (barra !== null) tl.to(barra, { alpha: 0, duration: 0.3 }, suelo);
          }
        } else apartarBichos(tl, views, escena, view, sitio, suelo);
        apartarCaidos(tl, views, escena, view, sitio, suelo);
        escena.peleonesCaidos.add(id);
        apartarVivos(tl, views, escena, suelo);
      }
      // La barra de un bicho caido ya no dice nada: vacia y encima de un cuerpo patas arriba.
      if (view.barra !== null) tl.to(view.barra, { alpha: 0, duration: duration * 0.5 }, at);
      // En el marcador del 2v2 la cabeza del caido se apaga: el otro sigue peleando
      // y hay que ver de un vistazo quien queda en pie.
      {
        const cabeza = view.hpDom?.closest('.vida')?.querySelector('.vida-cabeza');
        if (cabeza != null) tl.to(cabeza, { opacity: 0.4, duration: duration * 0.5 }, at);
      }
      // Ahi tiembla el mundo: cuando la espalda llega al suelo (ver `MUERTE`).
      if (!menosMovimiento && view.rig !== null) {
        temblor(tl, mundo, at + duration * MUERTE.suelo, 10);
      }
      break;
  }
}

/**
 * Cada cambio de cara apaga la que hubiera y enciende la nueva. Con `set`, no
 * con llamadas: GSAP guarda lo que habia y al repetir o saltar hacia atras lo
 * deja como estaba. Con menos movimiento no parpadean, que es un bucle de
 * adorno; los gestos se quedan, porque cuentan lo que pasa.
 *
 * Van en una linea de tiempo aparte, hija de la principal, porque dependen de
 * la velocidad (ver `pistaDeCaras`): al cambiarla se tira y se monta otra.
 */
function lineaDeCaras(
  views: Map<string, ActorView>,
  scene: Scene,
  menosMovimiento: boolean,
  velocidad: number,
): gsap.core.Timeline {
  const linea = gsap.timeline();
  const pistas = pistaDeCaras(scene, { parpadeo: !menosMovimiento, escala: velocidad });
  for (const [id, cambios] of pistas) {
    const caras = views.get(id)?.rig?.caras;
    if (caras === undefined) continue;
    // Se parte de la neutral: es lo que los `set` apuntan como estado de antes.
    for (const [nombre, cara] of caras) cara.alpha = nombre === 'neutral' ? 1 : 0;
    let actual = caras.get('neutral');
    for (const { at, cara } of cambios) {
      const nueva = caras.get(cara);
      if (nueva === undefined || nueva === actual) continue;
      if (actual !== undefined) fijar(linea, actual, { alpha: 0 }, at);
      fijar(linea, nueva, { alpha: 1 }, at);
      actual = nueva;
    }
  }
  return linea;
}

/** Como rehacer las caras de cada linea de tiempo a otra velocidad. */
const rehacerCaras = new WeakMap<gsap.core.Timeline, (velocidad: number) => void>();

/**
 * Cambia la velocidad del combate. Usar esto y no `timeScale` a pelo: las
 * caras tienen que rehacerse para seguir durando lo mismo en tiempo real.
 */
export function ajustarVelocidad(tl: gsap.core.Timeline, velocidad: number): void {
  tl.timeScale(velocidad);
  rehacerCaras.get(tl)?.(velocidad);
}

/** Como repintar la cache del decorado de cada linea de tiempo a otra medida. */
const recachearDecorado = new WeakMap<
  gsap.core.Timeline,
  (resolucion: number, ancho: number) => void
>();

/**
 * El renderer cambio de resolucion (girar el movil, redimensionar la ventana).
 * La cache del decorado se pinto a la de antes: al subir se veria blanda, y al
 * bajar sobraria memoria. Esto la rehace a la nueva, y al ancho que se ve ahora.
 */
export function ajustarResolucion(
  tl: gsap.core.Timeline,
  resolucion: number,
  ancho: number = SIZE.width,
): void {
  recachearDecorado.get(tl)?.(resolucion, ancho);
}

/** Las barras del marcador, que vive en el DOM y no en el lienzo. */
export type Marcador = Readonly<Record<string, HTMLElement | null | undefined>>;

/**
 * La camara del arranque: cuanto se acerca y a que punto. El punto esta entre
 * los dos peleones, a media altura del cuerpo: de cerca se les ve de la cintura
 * para arriba con el suelo aun a la vista.
 */
const CAMARA: Record<Formacion, { x: number; y: number; cerca: number }> = {
  lados: { x: 720, y: 280, cerca: 1.35 },
  // El cuadro ya es estrecho: mas cerca cortaba a los bichos que entran, y con el punto mas
  // abajo las cabezas subian hasta el cartel del sitio.
  delante: { x: 720, y: 180, cerca: 1.15 },
};
/** Cuanto se agranda el fondo para que el temblor no destape los bordes. */
const ESCALA_FONDO = 1.03;
/** Lo que se guarda del fondo a cada lado de lo que se ve: el temblor mueve 9 como mucho. */
const MARGEN_FONDO = 12;

export function buildTimeline(
  stage: Container,
  scene: Scene,
  onPie: (pie: Pie) => void,
  marcador: Marcador,
  opciones: {
    menosMovimiento?: boolean;
    /** Pixeles de verdad por pixel de escena: la caché del fondo se pinta a esa medida. */
    resolucion?: number;
    /** Lo que se ve a lo ancho, en unidades de escena: del fondo solo se guarda eso. */
    ancho?: number;
    /** La capa de HTML donde caen los carteles (`montarCarteles`). Sin ella no salen. */
    carteles?: HTMLElement;
  } = {},
): gsap.core.Timeline {
  const mundo = new Container();
  // La camara solo se acerca y se aleja; el temblor mueve `mundo` por dentro,
  // asi uno no pisa al otro.
  const camara = new Container();
  camara.addChild(mundo);
  stage.addChild(camara);
  const escena: Escena = {
    mundo,
    actores: new Container(),
    duelo: scene.actors.filter((a) => !a.isPet).length === 2,
    carteles: opciones.carteles ?? null,
    menosMovimiento: opciones.menosMovimiento ?? false,
    sitios: new Map(
      scene.actors.map((a) => [
        a.id,
        { x: a.home.x * SIZE.width, y: a.home.y * SIZE.height, facing: a.facing },
      ]),
    ),
    letreros: [],
    rotulos: new Map(),
    formacion: scene.formacion,
    manos: new Map(),
    nombreLibre: new Map(),
    bichosCaidos: new Set(),
    peleonesCaidos: new Set(),
    encima: scene.actors.length + 1,
  };

  // El fondo se pasa del lienzo por todos los lados, o el temblor destapa una
  // franja del color de la pagina. Se agranda desde la linea del suelo, que
  // es el unico punto que no puede moverse: ahi apoyan los pies.
  const fondo = new Container();
  // El decorado no cambia nunca: se pinta una vez en una textura y cada
  // fotograma es un solo rectangulo. Sin esto, la geometria entera (losas,
  // tejas, botellas) se volvia a rasterizar en cada fotograma y la plaza
  // perdia un 20 % de ritmo con la GPU por software. La textura va a la medida
  // del acercamiento mas grande (camara y margen del temblor) para no verse blanda.
  const decorado = drawEscenario(scene.escenario, scene.formacion);
  // Solo lo que se ve: entera, en un telefono a densidad 3, eran 64 MB de textura.
  const cachearDecorado = (resolucion: number, visible: number): void => {
    const ancho = Math.min(SIZE.width, visible + 2 * MARGEN_FONDO);
    const { alto } = ENCUADRE[scene.formacion];
    decorado.boundsArea = new Rectangle((SIZE.width - ancho) / 2, 0, ancho, alto);
    // Pixi se guarda los limites y no mira si cambia `boundsArea`: quitar un hijo y
    // ponerlo otra vez en su sitio se los hace medir de nuevo.
    const ultimo = decorado.children.at(-1);
    if (ultimo !== undefined) decorado.addChild(decorado.removeChild(ultimo));
    // Volver a llamarlo con otras opciones tira la textura y la pinta de nuevo.
    decorado.cacheAsTexture({
      resolution: resolucion * CAMARA[scene.formacion].cerca * ESCALA_FONDO,
      antialias: true,
    });
  };
  cachearDecorado(opciones.resolucion ?? 1, opciones.ancho ?? SIZE.width);
  fondo.addChild(decorado);
  fondo.pivot.set(SIZE.width / 2, SUELO);
  fondo.position.set(SIZE.width / 2, SUELO);
  fondo.scale.set(ESCALA_FONDO);
  mundo.addChild(fondo);

  const views = new Map<string, ActorView>();
  // Los actores, en su propia capa ordenada por zIndex: un bicho caido se manda
  // al fondo con un `set`, que GSAP deshace al rebobinar. Los efectos van a
  // `mundo`, despues de esta capa, y quedan siempre encima.
  const { actores } = escena;
  actores.sortableChildren = true;
  mundo.addChild(actores);
  // Se pintan de fondo a frente, no en el orden en que entran: los bichos van
  // por tamano (ver `filaDeBichos`) y el de mas abajo tiene que tapar al de
  // mas arriba. `sort` es estable: los peleones, a la misma altura, no cambian.
  const porHondo = [...scene.actors].sort((a, b) => a.home.y - b.home.y);
  for (const [i, actor] of porHondo.entries()) {
    const view = drawActor(actor, scene.formacion);
    // Cada peleon tiene su barra en el marcador: en 1v1 son `A` y `B`; en 2v2, `A0`...`B1`.
    if (!actor.isPet) view.hpDom = marcador[actor.id] ?? null;
    // Llena: al rehacer el combate (girar el movil), la barra viene de donde iba la otra.
    if (view.hpDom !== null) gsap.set(view.hpDom, { scaleX: 1 });
    view.root.alpha = 0;
    view.root.zIndex = i + 1;
    actores.addChild(view.root);
    views.set(actor.id, view);
    escena.manos.set(actor.id, manoDe(view));
  }

  const timeline = gsap.timeline();
  for (const beat of scene.beats) {
    const pie = beat.pie;
    // Al saltar al final, GSAP dispara las llamadas que cruza, y cada pie va
    // entero: basta el ultimo para que el pie siga al dia. Al repetir no las
    // dispara: de eso se encarga el reproductor.
    if (pie !== null) timeline.call(() => onPie(pie), undefined, beat.at);
    for (const move of beat.moves) addMove(timeline, views, escena, move, beat.at, beat.duration);
  }

  // La medalla del sitio: sale mientras entra el reparto y le pasa el relevo
  // al cartel de apertura, que cae en el mismo sitio. Con menos movimiento el
  // combate se para justo en ese relevo, y ahi la medalla aun se ve entera.
  const escenario = ESCENARIOS[scene.escenario % ESCENARIOS.length];
  // Plano de situacion: el combate abre cerca y la camara se aleja mientras
  // entra el reparto, hasta el plano de siempre justo en el cartel. Nunca baja
  // de 1: alejarse mas destaparia los bordes del decorado.
  if (!escena.menosMovimiento) {
    const { x, y, cerca } = CAMARA[scene.formacion];
    camara.pivot.set(x, y);
    camara.position.set(x, y);
    fromTo(
      timeline,
      camara.scale,
      { x: cerca, y: cerca },
      { x: 1, y: 1, duration: Math.max(finDeLaEntrada(scene), 0.6), ease: 'power2.inOut' },
      0,
    );
  }

  if (escenario !== undefined && escena.carteles !== null) {
    const medalla = colgarMedalla(escena.carteles, escenario);
    const relevo = finDeLaEntrada(scene);
    fromTo(timeline, medalla, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0);
    if (!escena.menosMovimiento) {
      fromTo(
        timeline,
        medalla,
        { scale: 0.7 },
        { scale: 1, duration: 0.4, ease: 'back.out(2)' },
        0,
      );
    }
    timeline.to(medalla, { opacity: 0, duration: 0.15, ease: 'power1.in' }, relevo);
  }
  agruparPorTramos(timeline);
  let caras = lineaDeCaras(views, scene, escena.menosMovimiento, 1);
  timeline.add(caras, 0);
  let velocidadDeCaras = 1;
  rehacerCaras.set(timeline, (velocidad) => {
    if (velocidad === velocidadDeCaras) return;
    velocidadDeCaras = velocidad;
    timeline.remove(caras);
    caras.kill();
    caras = lineaDeCaras(views, scene, escena.menosMovimiento, velocidad);
    timeline.add(caras, 0);
    // Pausada o acabada, la principal no vuelve a pintar sola: se lleva la
    // nueva al punto donde va, o el ganador perderia la risa al cambiar.
    caras.totalTime(Math.min(timeline.time(), caras.duration()));
  });

  let resolucionDelDecorado = opciones.resolucion ?? 1;
  let anchoDelDecorado = opciones.ancho ?? SIZE.width;
  recachearDecorado.set(timeline, (resolucion, ancho) => {
    if (resolucion === resolucionDelDecorado && ancho === anchoDelDecorado) return;
    resolucionDelDecorado = resolucion;
    anchoDelDecorado = ancho;
    cachearDecorado(resolucion, ancho);
  });

  return timeline;
}
