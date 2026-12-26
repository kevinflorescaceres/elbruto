/**
 * Del log del motor a un guion de animacion. Puro: ni Pixi ni GSAP ni DOM.
 *
 * Existe separado para poder probarlo. Canvas y WebGL no corren en Node, asi
 * que si el guion se construyera dentro del componente, el criterio de la fase
 * ("cualquier combate guardado se reproduce sin errores") no seria verificable.
 *
 * Las coordenadas van en 0..1 sobre el ancho y alto del lienzo: el renderer las
 * escala y el guion no sabe nada de pixeles.
 */
import {
  FISTS,
  getPet,
  getSkill,
  getWeapon,
  soloSeLanza,
  type Appearance,
  type FightEvent,
} from '@camorra/engine';
import { aEntero, TOKENS, type FightReplay } from '@camorra/shared';
import { cajaMascota, type Expresion } from './art/parts.js';
import { ESCALA_ACTOR, SIZE, VENTANA_DELANTE, type Formacion } from './escala.js';
import { victoriaDe, type AnimName } from './art/poses.js';
import { escenarioDe } from './art/escenarios.js';
import { cuentaComoPrevio, describe, EN_LA_LINEA } from './fightLines.js';
import { unirNombres } from './combate.js';

export interface Actor {
  id: string;
  name: string;
  side: 'A' | 'B';
  isPet: boolean;
  maxHp: number;
  weapon: string;
  /** Solo los luchadores tienen rig; las mascotas se dibujan de una pieza. */
  appearance: Appearance | null;
  /** Del snapshot. Deriva los campos de apariencia que no esten guardados. */
  slug: string;
  /** Id de catalogo de la mascota, para elegir su silueta. */
  petId: string | null;
  /** Sitio en el suelo al que vuelve siempre. */
  home: { x: number; y: number };
  /** Hacia donde mira: 1 a la derecha, -1 a la izquierda. */
  facing: 1 | -1;
}

export type Move =
  /** Entra en escena. */
  | { kind: 'appear'; id: string }
  /** Se planta a distancia de golpe y se queda ahi. */
  | { kind: 'approach'; id: string; toward: string; weapon: string }
  /**
   * Embiste desde esa distancia y SE QUEDA: el combo encadena ahi mismo.
   * `sinVuelta`: acaba donde empezo el turno (la contra con el mismo alcance que
   * el rival, que sale de la esquiva y vuelve a su sitio pegando).
   */
  | { kind: 'lunge'; id: string; toward: string; weapon: string; sinVuelta?: true }
  /** Vuelve a su sitio de espera. Se emite al cerrar el turno, no antes. */
  | { kind: 'retreat'; id: string }
  /** Toca una animacion del rig por su nombre (ver `art/poses.ts`). */
  /** `parada`: el golpe acaba contra una guardia (ver `animacion`). */
  /** `encadena`: sigue a otro golpe del mismo turno, sin volver a reposo. */
  /** `remata`: el ultimo golpe de un combo, que se carga y se sostiene mas. */
  | {
      kind: 'pose';
      id: string;
      anim: AnimName;
      /** El arma con que se pega: decide si el golpe va a dos manos. */
      arma?: string;
      parada?: boolean;
      encadena?: boolean;
      remata?: boolean;
      /** Una esquiva de la que sale una contra: no vuelve a su sitio. */
      contra?: boolean;
    }
  /** Destello de color (parada, maña, curacion). */
  | { kind: 'flash'; id: string; color: number }
  /** Mueve la barra de vida a su nuevo valor. */
  | { kind: 'hp'; id: string; hp: number }
  /**
   * Numero que sube y se desvanece. `rotulo` es otra cosa: el nombre del arma la
   * primera vez que sale, mas pequeno, en papel y sin salto. Dice que lleva, no
   * que ha pasado, y asi no compite con el golpe.
   */
  | { kind: 'float'; id: string; text: string; color: number; rotulo?: boolean }
  /** Cambia el arma que lleva en la mano. */
  | { kind: 'weapon'; id: string; weapon: string }
  /**
   * Proyectil que sale de la mano al soltarlo y llega al rival justo al acabar
   * el beat, que es cuando el rival lo acusa. `falla`: lo esquivo y pasa de largo.
   */
  /** `vacia`: la mano se queda sin nada al soltarlo (de mano, o de un solo tiro). */
  /** `queda`: un arma de mano, que cae y se queda en el suelo hasta el final. */
  | {
      kind: 'projectile';
      from: string;
      to: string;
      weapon: string;
      falla?: boolean;
      vacia?: boolean;
      queda?: boolean;
      revienta?: boolean;
    }
  /**
   * El arma sale volando de la mano y se queda en el suelo (desarme). `rota`:
   * salta en dos trozos, que caen y se apagan.
   */
  | {
      kind: 'toss';
      id: string;
      weapon: string;
      rota?: boolean;
      /**
       * Solo en las rotas: de donde sale el azar de los trozos. Sale del combate
       * (su semilla y cuantas roturas lleva), asi que la misma pelea se ve igual
       * cada vez y dos roturas no repiten el mismo dibujo.
       */
      semilla?: number;
      /**
       * Se le cae al morir: sale de la mano con el golpe (`MUERTE.suelta`),
       * hacia delante, y aterriza poco despues que el cuerpo.
       */
      muere?: boolean;
    }
  /**
   * El contacto de un golpe sobre `id`: chispa del lado por el que llega (el
   * que mira al rival) y temblor segun el dano. `parada` es un golpe que choca
   * con la guardia: chispa de metal y sin temblor.
   */
  | { kind: 'impact'; id: string; fuerza: number; parada: boolean }
  /** Anillo que se expande alrededor. */
  | { kind: 'ring'; id: string; color: number }
  /** Latido breve: marca de quien tiene el turno. */
  | { kind: 'pulse'; id: string }
  /** Se apaga al morir. */
  | { kind: 'fall'; id: string }
  /**
   * Cambia la cara mientras dura el beat; con `queda`, hasta el final. Las
   * mascotas no tienen cara y la ignoran. La pista entera la arma `pistaDeCaras`.
   */
  | { kind: 'face'; id: string; cara: Expresion; queda?: boolean }
  /**
   * Cartel de apertura o de cierre. `queda` lo deja fijo en vez de
   * desvanecerlo: el de cierre dice quien gano y es el remate de la pelea, asi
   * que tiene que seguir ahi cuando la linea de tiempo se para.
   */
  | { kind: 'announce'; text: string; grande: boolean; queda: boolean };

/**
 * El pie de escena entero en un instante, no un cambio respecto al anterior:
 * al saltar o repetir, el ultimo pie que dispare GSAP basta para dejarlo bien.
 *
 * Antes cada evento cambiaba el pie, y una accion traia hasta cuatro frases en
 * poco mas de un segundo: la mediana de lo que duraba cada una era 0,36 s.
 */
/** Una frase de la linea visible y de que lado sale: el de quien la hace. */
export interface Frase {
  texto: string;
  lado: 'A' | 'B';
}

export interface Pie {
  /**
   * Lo que se ve: las frases de la accion en curso, que van sumandose hasta que
   * empieza la siguiente. Solo lo que el lienzo no cuenta por si solo, y sin
   * nombres: cada frase sale del lado de quien la hace.
   */
  linea: Frase[];
  /** La accion en curso entera, para quien no ve el lienzo. Reutiliza la fase 3. */
  narracion: string[];
  /** Que accion es. Al cambiar, el lector de pantalla empieza de cero. */
  accion: number;
}

export interface Beat {
  /** Segundos desde el principio. */
  at: number;
  duration: number;
  /** El pie desde este momento, o null si no cambia. */
  pie: Pie | null;
  moves: Move[];
}

// Lo que va en la linea visible: `EN_LA_LINEA`, en fightLines.ts.

export interface Scene {
  actors: Actor[];
  beats: Beat[];
  duration: number;
  /** Indice del fondo. Sale de la semilla, asi que la repeticion no cambia. */
  escenario: number;
  /** Como se reparten por el suelo (escala.ts). Solo cambia el sitio, nunca los tiempos. */
  formacion: Formacion;
}

/** Un evento ya descrito, todavia sin hora: solo sabe cuanto pesa en su turno. */
interface Crudo {
  type: FightEvent['type'];
  weight: number;
  /** La frase entera, para la narracion. */
  caption: string | null;
  /** La forma corta, para la linea visible. */
  linea: Frase | null;
  /** Lo que se le sumo de otro evento que va en la linea (una mana del golpe). */
  lineaExtra?: Frase;
  moves: Move[];
}

/**
 * Reparte el tiempo. Los eventos se agrupan por turno y cada ataque del turno
 * recibe su segundo, que sus eventos se reparten segun su peso: un contraataque
 * o la tanda de la Seguidilla (motor 8) alargan el turno, no lo aprietan. El
 * contraataque alarga solo media accion (ver `CONTRA`).
 */
function repartirTiempo(crudos: Crudo[]): { beats: Beat[]; duration: number } {
  const grupos: Crudo[][] = [];
  let actual: Crudo[] = [];
  const cerrar = (): void => {
    if (actual.length > 0) grupos.push(actual);
    actual = [];
  };

  // `final`: el turno que acaba el combate. Ahi nadie vuelve a su sitio: el
  // ganador celebra donde dio el ultimo golpe, junto al caido, que es el plano
  // que se recuerda. Volviendo andando, el cartel llegaba medio segundo tarde.
  const cerrarConRetirada = (final = false): void => {
    // Quien embistio vuelve a su sitio al ACABAR el turno, no tras el primer
    // golpe: si volviera antes, los impactos de un combo saldrian desde lejos
    // en vez de encadenarse en el sitio (COMBATE.md §5). Vuelven TODOS los que
    // se movieron: quien contraataca tambien se planta, y si se quedara alli el
    // siguiente que fuera a por el lo cruzaria y pegaria al aire.
    const movidos = new Set<string>();
    for (const m of actual.flatMap((c) => c.moves)) {
      if (m.kind === 'approach' || (m.kind === 'lunge' && m.sinVuelta !== true)) movidos.add(m.id);
    }
    // Quien cayo en el turno se queda tendido donde cayo. Pasa cuando muere de
    // una contra: era el que se habia plantado, y volvia andando con el torso en
    // el suelo y las piernas de pie.
    for (const m of actual.flatMap((c) => c.moves)) {
      if (m.kind === 'fall') movidos.delete(m.id);
    }
    if (movidos.size > 0) {
      // En el final, el hueco de la vuelta se queda como una pausa sobre el
      // caido, respirando: sin el, el reparto daba mas tiempo a cada accion del
      // ultimo turno y el golpe que remata salia a camara lenta.
      actual.push({
        type: 'turn',
        weight: PESO_RETIRADA,
        caption: null,
        linea: null,
        moves: final
          ? [...movidos].map((id): Move => ({ kind: 'pose', id, anim: 'idle' }))
          : [...movidos].flatMap((id): Move[] => [
              { kind: 'retreat', id },
              { kind: 'pose', id, anim: 'walk' },
            ]),
      });
    }
    cerrar();
  };

  for (const crudo of crudos) {
    // `start`, `turn` y `end` abren grupo: son las fronteras del combate.
    if (crudo.type === 'turn' || crudo.type === 'end' || crudo.type === 'start') {
      cerrarConRetirada(crudo.type === 'end');
    }
    actual.push(crudo);
    if (crudo.type === 'end') cerrar();
  }
  cerrarConRetirada();

  const beats: Beat[] = [];
  let at = 0;
  // La linea es de su accion: la siguiente la vacia aunque no traiga nada. Antes
  // se quedaba la anterior, y con tan pocas frases una maña seguia ahi varios
  // turnos despues. Solo el cierre la conserva, para no tapar la caida.
  let lineaAnterior: Frase[] = [];
  let narracionAnterior: string[] = [];
  let accionAnterior = -1;

  for (const [indice, grupo] of grupos.entries()) {
    const esTurno = grupo.some((c) => c.type === 'turn');
    const esCierre = grupo.some((c) => c.type === 'end');
    // El cierre sigue la ultima accion en vez de empezar otra: para el lector
    // de pantalla, "Se acabó" se suma a la caida en lugar de borrarla.
    const accion = esCierre ? accionAnterior : indice;
    const esApertura = grupo.some((c) => c.type === 'start');
    // Un lanzamiento es su `throwWeapon`: el `attack` que lo sigue no hace beat.
    // Sacar un arma o beber no atacan, y son una accion igual.
    const ataques = grupo.filter((c) => c.type === 'attack' || c.type === 'throwWeapon').length;
    // El ataque de cada contra ya esta en `ataques`: le quita lo que no alarga.
    const contras = grupo.filter((c) => c.type === 'counter').length;

    const base = esCierre
      ? SEGUNDOS_DE_CIERRE
      : esApertura
        ? SEGUNDOS_DE_APERTURA
        : esTurno
          ? SEGUNDOS_POR_ACCION * Math.max(1, ataques - (1 - CONTRA) * contras)
          : SEGUNDOS_DE_ENTRADA;

    // El respiro sale del final del turno: se reparte lo que queda.
    const utilBase = esTurno ? Math.max(0, base - RESPIRO) : base;
    const peso = grupo.reduce((suma, c) => suma + c.weight, 0);
    // Si alguien cae, la caida se suma al turno en vez de salir de el: si su peso
    // entrara en el reparto, el resto se comprimia y el golpe que tumba salia
    // acelerado (la carrera, un 40% mas rapida que en los demas turnos). Primero
    // se hizo solo en el turno que remata; un bicho (o un peleon en 2v2) que caia
    // a mitad de combate seguia dentro de su segundo y su golpe salia como un dash.
    // Las acciones siguen durando lo mismo: lo que se alarga es la caida.
    const pesoCaida = esTurno
      ? grupo.filter((c) => c.type === 'death').reduce((suma, c) => suma + c.weight, 0)
      : 0;
    const pesoAccion = peso - pesoCaida;
    const extra = pesoCaida > 0 && pesoAccion > 0 ? (utilBase * pesoCaida) / pesoAccion : 0;
    const util = utilBase + extra;
    const total = base + extra;
    let usado = 0;
    const linea: Frase[] = [];
    const narracion: string[] = esCierre ? [...narracionAnterior] : [];

    for (const crudo of grupo) {
      // Si todo el grupo pesa 0, se reparte a partes iguales.
      const parte = peso > 0 ? crudo.weight / peso : 1 / grupo.length;
      const duration = util * parte;
      let pie: Pie | null = null;
      if (crudo.caption !== null) {
        narracion.push(crudo.caption);
        if (EN_LA_LINEA.has(crudo.type) && crudo.linea !== null) linea.push(crudo.linea);
        if (crudo.lineaExtra !== undefined) linea.push(crudo.lineaExtra);
        pie = {
          linea: linea.length > 0 ? [...linea] : esCierre ? lineaAnterior : [],
          narracion: [...narracion],
          accion,
        };
      }
      beats.push({ at, duration, pie, moves: crudo.moves });
      at += duration;
      usado += duration;
    }
    if (!esCierre) lineaAnterior = linea;
    if (narracion.length > 0) {
      narracionAnterior = narracion;
      accionAnterior = accion;
    }
    // Lo que sobra es la quietud antes de que actue el otro.
    at += total - usado;
  }

  return { beats, duration: at };
}

const COLOR = {
  dano: 0xcc3333,
  cura: 0x44aa77,
  parada: 0x4477cc,
  esquiva: 0xf4efe4,
  maña: 0xccaa33,
  rotulo: aEntero(TOKENS.papelClaro),
} as const;

/**
 * Mando unico del ritmo (COMBATE.md §5). Subirlo ralentiza el combate entero:
 * los gestos dentro de una accion y la espera entre la accion de uno y la del
 * otro, porque ambos salen del mismo reparto.
 */
export const TIME_SCALE = 1.5;

/**
 * Un turno es una accion de un peleon, y dura lo mismo siempre: el combate se
 * sigue con la vista sin tirones. Antes cada evento traia su propia duracion y
 * un turno podia durar 0,32 s (sacar un arma) o 2,0 s (ataque con contraataque).
 */
export const SEGUNDOS_POR_ACCION = 1 * TIME_SCALE;
/** La entrada en escena de todos los combatientes, junta. */
const SEGUNDOS_DE_ENTRADA = 0.8 * TIME_SCALE;
/** El remate final: merece respirar. */
const SEGUNDOS_DE_CIERRE = 1.4 * TIME_SCALE;
/** El cartel de apertura, despues de que entren los dos. */
const SEGUNDOS_DE_APERTURA = 1.2 * TIME_SCALE;

/**
 * Peso de cada evento dentro de su turno, en los milisegundos de referencia de
 * COMBATE.md §5. No son tiempos absolutos: son la parte del turno que le toca a
 * cada uno, y TIME_SCALE escala el conjunto.
 */
const WEIGHT: Record<FightEvent['type'], number> = {
  start: 0,
  spawn: 120,
  turn: 60,
  move: 300,
  attack: 300,
  hit: 100,
  evade: 300,
  block: 350,
  // Solo el anuncio: el golpe va en el `attack` que le sigue. Corto, para que
  // la contra salga de la esquiva como un muelle; el letrero sigue en el aire
  // mientras arranca el golpe.
  counter: 120,
  damage: 250,
  heal: 350,
  drawWeapon: 400,
  throwWeapon: 500,
  disarm: 400,
  weaponLost: 400,
  skill: 350,
  death: 800,
  end: 900,
};

/**
 * Lo que alarga el turno cada contraataque, en acciones. Era una entera: con el
 * anuncio y la carrera en el sitio, la contra iba mas despacio que un ataque
 * normal. Sin carrera, media accion le da el mismo ritmo.
 */
export const CONTRA = 0.5;

/** El alcance de un arma; los punos y los bichos, 1. Lo mismo que `hueco` en la timeline. */
function alcance(arma: string): number {
  return arma === 'punos' || arma.startsWith('pet:') ? 1 : getWeapon(arma).reach;
}

/** Lo que tarda en volver a su sitio tras golpear (COMBATE.md §5). */
const PESO_RETIRADA = 300;

/**
 * Quietud al final de cada turno, para que no se pise la accion de uno con la
 * del otro (COMBATE.md §5). Sale del propio turno, asi que las acciones siguen
 * empezando cada SEGUNDOS_POR_ACCION (mas la caida, en el turno en que alguien cae).
 */
const RESPIRO = 0.15 * TIME_SCALE;

/**
 * Del centro del peleon a donde empieza el primer bicho, en unidades de dibujo.
 * El rig mide unos 52 de ancho: el hocico del primero (el mas grande, ver
 * `filaDeBichos`) llega a su talon. Con 16 se metia entre sus pies, y como el
 * bicho va por delante, la cabeza del mastin le tapaba las piernas.
 */
const ESPALDA = 26;
/**
 * Cuanto se monta cada bicho sobre el de delante. Apilados en el mismo sitio no
 * se distinguia ninguno, y montados a medias eran una bestia de tres cabezas.
 * Con poco solape, la cabeza del de detras asoma entera junto a la grupa del de
 * delante, que es la parte baja del jabali y la del mastin.
 */
const SOLAPE = 0.3;
/**
 * Cada bicho, un paso mas al fondo que el anterior: el primero, el grande, va
 * por delante de todos y los pequenos asoman por detras, un poco mas arriba.
 */
const PASO_HONDO = 0.03;
/** La y de los pies del primer bicho, el de mas al frente. */
const FRENTE = 0.9;
/**
 * En 2v2, el segundo de cada equipo espera un poco detras del primero y mas al
 * fondo (mas arriba): asi se ve entero por encima de los bichos, que van al
 * frente. 0,075 son 108 px: el de atras de A queda en 432, dentro de la franja
 * que deja ver el movil (desde 326, ver `ENCUADRE`).
 */
const SEGUNDO_ATRAS = 0.075;
const SEGUNDO_ARRIBA = 0.07;

/**
 * Con los bichos delante (`Formacion`): los peleones, a esto del centro cada uno. Entre los
 * dos cabe el arma mas larga, y uno tendido en el suelo no se sale de la ventana.
 */
const JUNTOS = 112;
/** La y de los pies de los bichos, una fila por delante de su dueno. */
const FILA_DELANTE = 455;
/** El aire entre las dos filas de bichos y entre cada una y el borde de la ventana. */
const AIRE_DELANTE = 8;

/**
 * La fila de bichos por delante de su dueno: centrada bajo el y sin salirse de su media
 * ventana. Si no caben (con tres), se montan mas unos sobre otros: que asomen todos.
 */
function bichoDelante(
  facing: 1 | -1,
  cajas: readonly { delante: number; detras: number }[],
  puesto: number,
): Actor['home'] {
  const pasos = cajas.slice(1).map((c, i) => ((cajas[i]?.detras ?? 0) + c.delante) * ESCALA_ACTOR);
  const extremos = ((cajas[0]?.delante ?? 0) + (cajas.at(-1)?.detras ?? 0)) * ESCALA_ACTOR;
  const largo = pasos.reduce((a, b) => a + b, 0);
  const cabe = VENTANA_DELANTE / 2 - 2 * AIRE_DELANTE;
  const junta = largo === 0 ? 1 : Math.min(1 - SOLAPE, (cabe - extremos) / largo);
  const ancho = extremos + largo * junta;
  const hocico = Math.min(Math.max(JUNTOS - ancho / 2, AIRE_DELANTE), AIRE_DELANTE + cabe - ancho);
  const andado = pasos.slice(0, puesto).reduce((a, b) => a + b, 0) * junta;
  const alCentro = hocico + (cajas[0]?.delante ?? 0) * ESCALA_ACTOR + andado;
  return {
    x: 0.5 - (facing * alCentro) / SIZE.width,
    y: (FILA_DELANTE - puesto * 8) / SIZE.height,
  };
}

/**
 * Coloca a cada bando: A mira a la derecha, B a la izquierda. Los bichos van en
 * fila detras del suyo: `fila` son los de ese bando ya ordenados (ver
 * `filaDeBichos`) y `puesto` el sitio de este en ella.
 */
function placeActor(
  side: 'A' | 'B',
  fila: readonly string[] | null,
  puesto = 0,
  /** El puesto del peleon en su equipo: 0 delante, 1 detras (solo en 2v2). */
  enEquipo = 0,
  formacion: Formacion = 'lados',
): Actor['home'] {
  const facing = side === 'A' ? 1 : -1;
  // Centrados y a 360 px uno de otro: en 1440 eso es 540 y 900. La separacion
  // la manda el recorte de movil, que solo deja ver la franja central: un
  // cuerpo tendido mide casi 200 px y tiene que caber entero.
  const alCentro = formacion === 'delante' ? JUNTOS / SIZE.width : 0.125;
  const bruteX = 0.5 - facing * alCentro;
  // La y es la del SUELO: el rig cuelga hacia arriba desde los pies.
  if (fila === null) {
    return {
      x: bruteX - facing * SEGUNDO_ATRAS * enEquipo,
      y: 0.85 - SEGUNDO_ARRIBA * enEquipo,
    };
  }

  if (formacion === 'delante') {
    return bichoDelante(
      facing,
      fila.map((id) => cajaMascota(id)),
      puesto,
    );
  }

  // El primero arranca en la espalda del peleon con el hocico; cada uno de los
  // siguientes, detras del anterior, rabo con hocico y montado en SOLAPE.
  const caja = (i: number) => cajaMascota(fila[i] ?? 'chucho');
  let atras = ESPALDA + caja(0).delante;
  for (let i = 1; i <= puesto; i++) {
    atras += (caja(i - 1).detras + caja(i).delante) * (1 - SOLAPE);
  }
  return {
    x: bruteX - (facing * atras * ESCALA_ACTOR) / SIZE.width,
    y: FRENTE - puesto * PASO_HONDO,
  };
}

/**
 * Los bichos de cada bando, del mas grande al mas pequeno: el grande, pegado al
 * dueno y delante de todos; el pequeno, el ultimo y al fondo. En movil la fila
 * se sale del recorte por la punta, y lo que se queda fuera es lo mas barato: el
 * orden contrario dejaba fuera justo al jabali, que es lo que mas cuesta.
 */
function filaDeBichos(log: readonly FightEvent[]): Record<'A' | 'B', string[]> {
  const filas: Record<'A' | 'B', string[]> = { A: [], B: [] };
  for (const event of log) {
    if (event.type === 'spawn' && event.isPet) {
      filas[event.side].push(event.weapon.replace('pet:', ''));
    }
  }
  const tamano = (id: string) => getPet(id).hp;
  for (const fila of Object.values(filas)) fila.sort((a, b) => tamano(b) - tamano(a));
  return filas;
}

/**
 * La categoria del arma decide el gesto. Las mascotas muerden: gesto rapido.
 *
 * `serie` es el numero de golpe dentro del combo, desde 0. A punos el combo
 * alterna las manos (uno-dos): el segundo es un cruzado del brazo de atras, y
 * el tercero vuelve al de delante. Con arma pega siempre la mano que la lleva.
 */
export function attackAnim(weaponId: string, serie = 0): AnimName {
  if (weaponId.startsWith('pet:')) return 'attackRapida';
  if (weaponId === 'punos') return serie % 2 === 1 ? 'attackCruzado' : 'attackRapida';
  switch (getWeapon(weaponId).category) {
    case 'pesada':
      return 'attackPesada';
    case 'larga':
      return 'attackLarga';
    case 'arrojadiza':
      return 'attackArrojadiza';
    default:
      return 'attackRapida';
  }
}

/** Solo se necesita la apariencia de los snapshots, no la ficha entera. */
interface Snap {
  appearance: Appearance;
  slug: string;
}

/** Un 1v1 trae un snapshot por lado; un 2v2, dos por lado, por puesto (A0, A1...). */
export type Replayable = Pick<FightReplay, 'log' | 'winner' | 'seed'> &
  (
    | { snapshotA: Snap; snapshotB: Snap }
    | { teamA: readonly [Snap, Snap]; teamB: readonly [Snap, Snap] }
  );

/**
 * El dueno de un id: el propio peleon, o el de un bicho (`A0-pet-1` es de `A0`).
 * En 1v1 el id es el lado; en 2v2, el lado y el puesto.
 */
export function puestoDe(id: string): { side: 'A' | 'B'; puesto: number } {
  const dueno = id.split('-pet-')[0] ?? id;
  return { side: dueno.charAt(0) === 'B' ? 'B' : 'A', puesto: Number(dueno.slice(1)) || 0 };
}

function snapDe(replay: Replayable, id: string): Snap {
  const { side, puesto } = puestoDe(id);
  if ('teamA' in replay) {
    const equipo = side === 'A' ? replay.teamA : replay.teamB;
    return equipo[puesto] ?? equipo[0];
  }
  return side === 'A' ? replay.snapshotA : replay.snapshotB;
}

export function planFight(replay: Replayable, formacion: Formacion = 'lados'): Scene {
  const actors: Actor[] = [];
  const byId = new Map<string, Actor>();
  // El arma en la mano en cada punto del plan. Va aparte del Actor porque el
  // rig se monta con `actor.weapon` antes de empezar: debe ser la de salida.
  const empuña = new Map<string, string>();
  /** Lo ultimo que lanzo cada uno, y a quien: una de un tiro revienta alli. */
  const lanzada = new Map<string, { weapon: string; target: string }>();
  // El tiro en curso: el motor manda `throwWeapon` y despues el `move` y el
  // `attack` de siempre con esa misma arma. El lanzamiento ya es el ataque: si
  // se animaran, tras tirar el objeto el peleon iria andando a pegar con la mano.
  let tiro: { id: string; weapon: string } | null = null;
  const esDelTiro = (id: string, weapon?: string): boolean =>
    tiro !== null && tiro.id === id && (weapon === undefined || tiro.weapon === weapon);
  // La contra en curso: quien responde y con que arma se le planto delante el
  // rival (null si se la tiro desde lejos y sigue en su casa).
  let respuesta: { id: string; armaRival: string | null } | null = null;
  // Quien contraataca con el mismo alcance que el rival que tiene encima: su
  // golpe acaba donde empezo el turno.
  const sinVuelta = new Set<string>();
  // A quien ya se le planto delante cada uno en este turno: la tanda del
  // Seguidilla (motor 8) trae un `move` antes de cada golpe, y andar hasta donde
  // ya estaba era un paso en el sitio.
  const plantado = new Map<string, string>();
  /**
   * Si quien contraataca tiene que andar hasta el rival, que ya esta encima a la
   * distancia de SU arma. El motor manda un `move` antes de cada golpe corto, y
   * andar desde donde cae la esquiva (`ESQUIVA_CAE`) hasta la distancia de la
   * propia era un paso entero en el sitio (mismo alcance) o caminar hacia delante
   * retrocediendo (mas alcance que el rival). Esa distancia la recorre la
   * embestida del golpe, que asi sale de la esquiva como un muelle; solo se anda
   * si el rival llego con un arma mas larga que la propia y queda trecho.
   */
  const yaLlega = (id: string): boolean => {
    const contra = respuesta;
    respuesta = null;
    if (contra === null || contra.id !== id || contra.armaRival === null) return false;
    const falta = alcance(contra.armaRival) - alcance(empuña.get(id) ?? 'punos');
    if (falta === 0) sinVuelta.add(id);
    return falta <= 1;
  };
  // El ultimo proyectil del guion: si el rival lo esquiva, pasa de largo.
  let ultimoProyectil: (Move & { kind: 'projectile' }) | null = null;
  const lanzamiento = (
    id: string,
    target: string,
    weapon: string,
    mano: { vacia?: boolean; queda?: boolean; revienta?: boolean } = {},
  ): Move[] => {
    const bala: Move & { kind: 'projectile' } = {
      kind: 'projectile',
      from: id,
      to: target,
      weapon,
      ...mano,
    };
    ultimoProyectil = bala;
    return [{ kind: 'pose', id, anim: 'throw' }, { kind: 'face', id, cara: 'esfuerzo' }, bala];
  };
  // El nombre del arma flota solo la primera vez que cada uno la usa: luego ya
  // se reconoce por el dibujo, y repetirlo en cada tiro llenaba el lienzo.
  const nombradas = new Set<string>();
  const rotuloDeArma = (id: string, weapon: string): Move[] => {
    const clave = `${id}:${weapon}`;
    if (nombradas.has(clave) || weapon.startsWith('pet:')) return [];
    nombradas.add(clave);
    return [{ kind: 'float', id, text: getWeapon(weapon).name, color: COLOR.rotulo, rotulo: true }];
  };
  const filas = filaDeBichos(replay.log as FightEvent[]);
  // El puesto que ya tiene cada bicho en su fila: dos iguales no caen en el mismo.
  const puestos: Record<'A' | 'B', Set<number>> = { A: new Set(), B: new Set() };
  const crudos: Crudo[] = [];
  /** Quien ya cayo: en 2v2 el ganador puede haber perdido a su companero. */
  const caidos = new Set<string>();
  let eventoPrevio: FightEvent | null = null;
  // La serie de golpes en curso: de quien es, con que arma, cuantos golpes
  // lleva dados (desde 0) y cuantos impactos ha tenido el ultimo ataque. La
  // cortan el cambio de turno y el golpe de otro: un contraataque abre la suya.
  let serie = { id: '', arma: 'punos', golpes: 0, impactos: 0 };
  // Quien acaba de tirar de Desjarrete: su siguiente golpe es la patada (motor 8).
  // Solo si el log lo trae a punos; hasta el motor 7 el golpe iba con el arma.
  const patea = new Set<string>();
  const golpe = (id: string, arma: string): number => {
    serie =
      serie.id === id
        ? { id, arma, golpes: serie.golpes + 1, impactos: 0 }
        : { id, arma, golpes: 0, impactos: 0 };
    return serie.golpes;
  };
  // El golpe del ultimo impacto de la serie: el remate. Solo se sabe que era
  // el ultimo cuando llega otra cosa, asi que se marca al cerrar la serie.
  let ultimoGolpe: (Move & { kind: 'pose' }) | null = null;
  const rematar = (): void => {
    if (ultimoGolpe !== null) ultimoGolpe.remata = true;
    ultimoGolpe = null;
  };

  let roturas = 0;
  const semillaRota = (): number => (replay.seed * 31 + ++roturas) >>> 0;

  const textos = (event: FightEvent): Pick<Crudo, 'caption' | 'linea'> => {
    const names = (id: string): string => byId.get(id)?.name ?? id;
    const corta = describe(event, names, { previo: eventoPrevio, corto: true });
    const lado = 'id' in event && typeof event.id === 'string' ? event.id.charAt(0) : '';
    return {
      caption: describe(event, names, { previo: eventoPrevio }),
      linea: corta !== null && (lado === 'A' || lado === 'B') ? { texto: corta, lado } : null,
    };
  };
  const push = (event: FightEvent, moves: Move[]): void => {
    const weight = WEIGHT[event.type];
    if (moves.length === 0 && weight === 0) return;
    crudos.push({ type: event.type, weight, ...textos(event), moves });
  };

  for (const event of replay.log as FightEvent[]) {
    switch (event.type) {
      case 'start':
        break;

      case 'spawn': {
        const petId = event.isPet ? event.weapon.replace('pet:', '') : null;
        const fila = filas[event.side];
        const puesto = fila.findIndex((id, i) => id === petId && !puestos[event.side].has(i));
        puestos[event.side].add(puesto);
        const home =
          petId === null
            ? placeActor(event.side, null, 0, puestoDe(event.id).puesto, formacion)
            : placeActor(event.side, fila, puesto, 0, formacion);
        const snap = snapDe(replay, event.id);
        const actor: Actor = {
          id: event.id,
          name: event.name,
          side: event.side,
          isPet: event.isPet,
          maxHp: event.maxHp,
          weapon: event.weapon,
          appearance: event.isPet ? null : snap.appearance,
          slug: snap.slug,
          petId,
          home,
          facing: event.side === 'A' ? 1 : -1,
        };
        actors.push(actor);
        byId.set(actor.id, actor);
        empuña.set(actor.id, event.weapon);
        push(event, [{ kind: 'appear', id: event.id }]);
        break;
      }

      case 'turn':
        rematar();
        tiro = null;
        // Una contra que se lanza no llega a consumirla (`yaLlega`), y el turno siguiente
        // salia andando en el sitio.
        respuesta = null;
        serie = { id: '', arma: 'punos', golpes: 0, impactos: 0 };
        plantado.clear();
        push(event, [{ kind: 'pulse', id: event.id }]);
        break;

      case 'move':
        if (esDelTiro(event.id)) break;
        if (yaLlega(event.id)) break;
        if (plantado.get(event.id) === event.target) break;
        push(event, [
          {
            kind: 'approach',
            id: event.id,
            toward: event.target,
            weapon: empuña.get(event.id) ?? 'punos',
          },
          { kind: 'pose', id: event.id, anim: 'walk' },
        ]);
        break;

      case 'attack': {
        rematar();
        const n = golpe(event.id, event.weapon);
        const patada = patea.delete(event.id) && event.weapon === FISTS.id;
        if (esDelTiro(event.id, event.weapon)) break;
        tiro = null;
        // Sin `move` delante (arma larga), la contra se mira aqui.
        yaLlega(event.id);
        const vuelta = !sinVuelta.delete(event.id);
        plantado.set(event.id, event.target);
        push(event, [
          {
            kind: 'lunge',
            id: event.id,
            toward: event.target,
            weapon: event.weapon,
            ...(!vuelta && { sinVuelta: true as const }),
          },
          {
            kind: 'pose',
            id: event.id,
            anim: patada ? 'attackPatada' : attackAnim(event.weapon, n),
            arma: event.weapon,
            ...(n > 0 && { encadena: true }),
          },
          { kind: 'face', id: event.id, cara: 'esfuerzo' },
        ]);
        break;
      }

      // El contraataque solo se anuncia: el motor manda despues su `move` y su
      // `attack`, y son ellos los que lo animan. Antes este beat embestia y
      // pegaba tambien, asi que quien contraatacaba daba un golpe al aire, se
      // acercaba andando y pegaba otra vez.
      case 'counter': {
        rematar();
        // La esquiva de la que sale no vuelve a casa: la contra parte de donde cae.
        // Solo en este turno: si no la hay, no se toca una de otro.
        for (let i = crudos.length - 1; i >= 0 && crudos[i]?.type !== 'turn'; i--) {
          const esquiva = crudos[i]?.moves.find(
            (m): m is Move & { kind: 'pose' } =>
              m.kind === 'pose' && m.id === event.id && m.anim === 'evade',
          );
          if (esquiva === undefined) continue;
          esquiva.contra = true;
          break;
        }
        respuesta = {
          id: event.id,
          armaRival: serie.id === event.target && !esDelTiro(event.target) ? serie.arma : null,
        };
        tiro = null;
        push(event, [
          { kind: 'float', id: event.id, text: '¡Contra!', color: COLOR.maña },
          { kind: 'face', id: event.id, cara: 'esfuerzo' },
        ]);
        break;
      }

      case 'hit': {
        // Del segundo impacto de un combo en adelante, el motor no manda otro
        // `attack`: solo el `hit`. Sin esto el rival acusaba golpes que nadie
        // daba. El golpe va en el beat ANTERIOR (el del impacto previo), que es
        // donde se estira para que su contacto caiga justo al empezar este.
        if (serie.id === event.id && ++serie.impactos > 1) {
          serie.golpes++;
          // El combo de un tiro es otro tiro: se lanza otra, no se pega con ella.
          if (esDelTiro(event.id, serie.arma)) {
            crudos.at(-1)?.moves.push(...lanzamiento(event.id, event.target, serie.arma));
          } else {
            const siguiente: Move & { kind: 'pose' } = {
              kind: 'pose',
              id: event.id,
              anim: attackAnim(serie.arma, serie.golpes),
              arma: serie.arma,
              encadena: true,
            };
            crudos.at(-1)?.moves.push(siguiente);
            ultimoGolpe = siguiente;
          }
        }
        push(event, [
          { kind: 'pose', id: event.target, anim: 'hit' },
          { kind: 'impact', id: event.target, fuerza: 0, parada: false },
          { kind: 'face', id: event.target, cara: 'dolor' },
        ]);
        break;
      }

      // Un golpe sin numero no se distinguia de uno que te perdiste: el fallo se
      // dice donde se diria el dano. Un tercio de las acciones acaba asi.
      case 'evade':
        {
          // TS no ve la asignacion dentro de `lanzamiento` y lo da por null.
          const bala = ultimoProyectil as (Move & { kind: 'projectile' }) | null;
          if (bala !== null && tiro !== null && bala.to === event.id) bala.falla = true;
        }
        push(event, [
          { kind: 'pose', id: event.id, anim: 'evade' },
          // El que esquiva se ha salido con la suya: media sonrisa.
          { kind: 'face', id: event.id, cara: 'socarrona' },
          { kind: 'float', id: event.id, text: '¡Esquiva!', color: COLOR.esquiva },
        ]);
        break;

      case 'block': {
        // El ataque ya esta en el guion: se cambia por su version parada, que
        // apunta a la guardia en vez de a la cara.
        // Un tiro parado no tiene golpe que cambiar: la busqueda se para en el
        // lanzamiento, o marcaria como parado un golpe de otro turno.
        for (let i = crudos.length - 1; i >= 0; i--) {
          const golpe = crudos[i]?.moves.find(
            (m) =>
              m.kind === 'pose' &&
              m.id !== event.id &&
              (m.anim.startsWith('attack') || m.anim === 'throw'),
          );
          if (golpe === undefined) continue;
          if (golpe.kind === 'pose' && golpe.anim !== 'throw') golpe.parada = true;
          break;
        }
        push(event, [
          // Sin destello: cualquier tinte oscurece (Pixi multiplica) y una
          // parada que oscurece al que para se lee como un golpe encajado.
          { kind: 'pose', id: event.id, anim: 'block' },
          { kind: 'face', id: event.id, cara: 'esfuerzo' },
          { kind: 'impact', id: event.id, fuerza: 0, parada: true },
          { kind: 'float', id: event.id, text: '¡Parada!', color: COLOR.parada },
        ]);
        break;
      }

      case 'damage': {
        const moves: Move[] = [
          { kind: 'hp', id: event.id, hp: event.hp },
          { kind: 'float', id: event.id, text: `-${event.amount}`, color: COLOR.dano },
          { kind: 'flash', id: event.id, color: COLOR.dano },
        ];
        // El dano de un golpe va EN el golpe: el destello, el numero y la
        // barra caen en el mismo instante en que el rival lo acusa. Separados,
        // el impacto se leia en tres tiempos.
        const previo = crudos.at(-1);
        const impacto =
          previo?.type === 'hit' ? previo.moves.find((m) => m.kind === 'impact') : undefined;
        if (previo !== undefined && impacto?.kind === 'impact' && impacto.id === event.id) {
          impacto.fuerza = event.amount;
          previo.moves.push(...moves);
          previo.weight += WEIGHT.damage;
          previo.caption = describe(event, (id) => byId.get(id)?.name ?? id);
          break;
        }
        push(event, moves);
        break;
      }

      case 'heal':
        push(event, [
          { kind: 'hp', id: event.id, hp: event.hp },
          { kind: 'float', id: event.id, text: `+${event.amount}`, color: COLOR.cura },
          { kind: 'flash', id: event.id, color: COLOR.cura },
        ]);
        break;

      case 'drawWeapon': {
        empuña.set(event.id, event.weapon);
        push(event, [
          { kind: 'weapon', id: event.id, weapon: event.weapon },
          ...rotuloDeArma(event.id, event.weapon),
        ]);
        break;
      }

      // La mano se vacia al soltar, no al empezar a echar el brazo atras. Un
      // camote al que le quedan tiros sigue en la mano: hay otro. El ultimo lo
      // quita el `weaponLost` que le sigue.
      case 'throwWeapon': {
        const arma = getWeapon(event.weapon);
        const queda = !soloSeLanza(arma);
        // La de un solo tiro es una vasija: revienta contra el rival, o contra
        // el suelo si la esquiva.
        const revienta = arma.stock === 1;
        const vacia = queda || revienta;
        lanzada.set(event.id, { weapon: event.weapon, target: event.target });
        if (vacia) empuña.set(event.id, 'punos');
        tiro = { id: event.id, weapon: event.weapon };
        push(event, [
          ...lanzamiento(event.id, event.target, event.weapon, { vacia, queda, revienta }),
          ...rotuloDeArma(event.id, event.weapon),
        ]);
        break;
      }

      case 'disarm':
        empuña.set(event.target, 'punos');
        push(event, [
          { kind: 'toss', id: event.target, weapon: event.weapon },
          { kind: 'weapon', id: event.target, weapon: 'punos' },
        ]);
        break;

      // Rota, los trozos salen volando como un arma que se suelta; agotada,
      // simplemente ya no queda nada en la mano. Una de un tiro ya volo con el
      // `throwWeapon`: revienta en quien la recibio, no en la mano que la lanzo.
      case 'weaponLost': {
        empuña.set(event.id, 'punos');
        const enVuelo = lanzada.get(event.id);
        const contra = enVuelo?.weapon === event.weapon ? enVuelo.target : null;
        const mano: Move = { kind: 'weapon', id: event.id, weapon: 'punos' };
        if (event.reason === 'agotada') {
          push(event, [mano]);
          break;
        }
        // Al cambiarla por otra, la larga o la pesada cae entera al suelo (motor 9).
        if (event.reason === 'soltada') {
          push(event, [{ kind: 'toss', id: event.id, weapon: event.weapon }]);
          break;
        }
        if (contra !== null) {
          push(event, [mano, { kind: 'float', id: contra, text: '¡Crac!', color: COLOR.dano }]);
          break;
        }
        // Se parte contra el rival: los trozos saltan en el beat del contacto,
        // donde ya caen el dano y la parada. En un beat propio, el arma se partia
        // en la mano con el brazo ya de vuelta. Entre el contacto y la rotura
        // solo puede haber el dano (si no se fundio) y las manas del golpeado.
        let contacto: Crudo | undefined;
        for (let i = crudos.length - 1; i >= 0; i--) {
          const previo = crudos[i];
          if (previo?.type === 'damage' || previo?.type === 'skill') continue;
          if (previo?.type === 'hit' || previo?.type === 'block') contacto = previo;
          break;
        }
        if (contacto !== undefined) {
          // Sin el move `weapon`: su salto de escala, en pleno golpe, parecia un
          // tropiezo. `toss` ya deja la mano vacia.
          contacto.moves.push(
            {
              kind: 'toss',
              id: event.id,
              weapon: event.weapon,
              rota: true,
              semilla: semillaRota(),
            },
            { kind: 'float', id: event.id, text: '¡Crac!', color: COLOR.dano },
          );
          // El beat se queda por su leyenda y su pausa: quien la rompio mira lo
          // que le queda en la mano.
          push(event, [{ kind: 'face', id: event.id, cara: 'dolor' }]);
        } else {
          push(event, [
            {
              kind: 'toss',
              id: event.id,
              weapon: event.weapon,
              rota: true,
              semilla: semillaRota(),
            },
            mano,
            { kind: 'float', id: event.id, text: '¡Crac!', color: COLOR.dano },
          ]);
        }
        break;
      }

      // El nombre de la maña flota sobre quien la usa: las de disparo (Resuello,
      // Cuero Curtido...) no tienen otro gesto propio, y sin letrero pasaban.
      case 'skill': {
        if (getSkill(event.skill).effect.kind === 'disarm') patea.add(event.id);
        const moves: Move[] = [
          { kind: 'ring', id: event.id, color: COLOR.maña },
          { kind: 'flash', id: event.id, color: COLOR.maña },
          {
            kind: 'float',
            id: event.id,
            text: `¡${getSkill(event.skill).name}!`,
            color: COLOR.maña,
          },
        ];
        // Brazo de Fragua y Pies Ligeros llegan entre el golpe y el impacto. Con
        // beat propio retrasaban el impacto: el golpe o el proyectil ya habian
        // llegado y el rival lo acusaba despues. Se anuncian en el mismo golpe,
        // mientras se echa el brazo o vuela lo lanzado, y sin peso propio.
        const previo = crudos.at(-1);
        const delGolpe =
          (previo?.type === 'attack' || previo?.type === 'throwWeapon') &&
          previo.moves.some((m) => m.kind === 'pose' && m.id === event.id);
        if (previo !== undefined && delGolpe) {
          const { caption, linea } = textos(event);
          previo.moves.push(...moves);
          if (caption !== null) {
            previo.caption = previo.caption === null ? caption : `${previo.caption} ${caption}`;
          }
          if (linea !== null) previo.lineaExtra = linea;
          break;
        }
        push(event, moves);
        break;
      }

      case 'death': {
        caidos.add(event.id);
        // El golpe le arranca el arma de la mano: con ella en el puno, tumbado,
        // la hoja quedaba de pie sobre la tripa, como clavada.
        const enMano = empuña.get(event.id) ?? 'punos';
        const suelta = byId.get(event.id)?.isPet !== true && enMano !== 'punos';
        if (suelta) empuña.set(event.id, 'punos');
        push(event, [
          { kind: 'pose', id: event.id, anim: 'death' },
          ...(suelta ? [{ kind: 'toss', id: event.id, weapon: enMano, muere: true } as const] : []),
          { kind: 'fall', id: event.id },
          { kind: 'face', id: event.id, cara: 'derrotado', queda: true },
        ]);
        break;
      }

      case 'end': {
        // Los peleones del lado ganador. En 1v1 es uno; en 2v2 el cartel nombra a
        // los dos, aunque uno haya caido, y solo celebra el que sigue en pie.
        const equipo = actors.filter((a) => a.side === event.winner && !a.isPet);
        const enPie = equipo.filter((a) => !caidos.has(a.id));
        const nombres = equipo.map((a) => a.name);
        const cartel =
          nombres.length > 1
            ? `Ganan ${unirNombres(nombres)}`
            : `Gana ${nombres[0] ?? event.winner}`;
        // La risa va con la caida del otro, no con el cartel: esperar al cierre
        // dejaba al ganador con cara de nada casi un segundo justo en el remate.
        const risas: Move[] = enPie.map((a) => ({
          kind: 'face',
          id: a.id,
          cara: 'alegria',
          queda: true,
        }));
        const caida = [...crudos].reverse().find((c) => c.type === 'death');
        if (caida !== undefined) caida.moves.push(...risas);
        push(event, [
          ...enPie.map((a): Move => ({ kind: 'pose', id: a.id, anim: victoriaDe(replay.seed) })),
          ...(caida === undefined ? risas : []),
          { kind: 'announce', text: cartel, grande: false, queda: true },
        ]);
        break;
      }
    }
    // `push` lo lee mientras se describe el evento; aqui ya cuenta para el siguiente.
    if (cuentaComoPrevio(event)) eventoPrevio = event;
  }
  rematar();

  // El cartel de apertura va DESPUES de que entren los dos, no antes: si no,
  // saluda a un escenario vacio.
  const ultimoSpawn = crudos.map((c) => c.type).lastIndexOf('spawn');
  if (ultimoSpawn >= 0) {
    crudos.splice(ultimoSpawn + 1, 0, {
      type: 'start',
      weight: 1,
      caption: null,
      linea: null,
      moves: [{ kind: 'announce', text: '¡Camorra!', grande: true, queda: false }],
    });
  }

  const { beats, duration } = repartirTiempo(crudos);
  return { actors, beats, duration, escenario: escenarioDe(replay.seed), formacion };
}

/**
 * Cuando acaba de entrar todo el reparto: el instante del cartel de apertura,
 * que va justo despues del ultimo `spawn`. Con menos movimiento el combate
 * arranca en pausa, y pausado en 0 se veia la taberna vacia.
 */
export function finDeLaEntrada(scene: Scene): number {
  const apertura = scene.beats.find((b) => b.moves.some((m) => m.kind === 'announce' && m.grande));
  return apertura?.at ?? 0;
}

/** El pie que toca en un segundo cualquiera: al mover el hilo, la linea de tiempo no avisa. */
export function pieEn(scene: Scene, segundo: number): Pie | null {
  return scene.beats.filter((b) => b.pie !== null && b.at <= segundo).at(-1)?.pie ?? null;
}

/** Un cambio de cara en la pista de un peleon. */
export interface CambioDeCara {
  at: number;
  cara: Expresion;
}

/**
 * Lo minimo que dura un gesto. En un combo el beat del golpe es corto, y un
 * `> <` de 0,1 s no llega a verse.
 */
const GESTO_MINIMO = 0.35 * TIME_SCALE;
/** Lo que dura un parpadeo: lo justo para notarlo sin que parezca un guino. */
export const PARPADEO = 0.13;
/** Entre parpadeo y parpadeo, de ESPERA_MIN a ESPERA_MIN + ESPERA_VARIA segundos. */
const ESPERA_MIN = 2.2;
const ESPERA_VARIA = 2.4;
/**
 * Aire antes de un gesto: cerrar, abrir y `> <` en menos de medio segundo se
 * veia como un chispazo, no como dos cosas. Va en tiempo de la escena y no
 * crece con la velocidad: si creciera, a x2 se comia todos los ratos
 * tranquilos y los ojos no volvian a cerrarse.
 */
const AIRE_ANTES_DE_GESTO = 0.35;
/**
 * Un parpadeo que toca poco despues de soltar un gesto sale del propio gesto
 * (gesto, ojos cerrados, neutral) en vez de dejar antes un respiro neutral:
 * gesto, neutral, cerrar y abrir en 0,85 s era un tic.
 */
const PEGADO_AL_GESTO = 0.6;
/**
 * Adelantar el parpadeo al final del gesto no puede dejarlo pegado al anterior:
 * con ESPERA_MIN 2,2 y el adelanto de 0,6, dos parpadeos quedaban a 1,6 s.
 */
const ENTRE_PARPADEOS_MIN = 2;
/**
 * Hueco minimo de cara tranquila entre dos gestos, en tiempo real. Por debajo
 * el gesto anterior se alarga hasta el siguiente: a x2 asomaban destellos de
 * neutral de 0,2 s que se leian como parpadeos rotos.
 */
const PUENTE = 0.3;

/**
 * La cara de cada peleon a lo largo del combate, como lista de cambios
 * ordenada. Empieza en `neutral` sin decirlo.
 *
 * Cada gesto dura su beat (o `GESTO_MINIMO`), y el siguiente lo corta si llega
 * antes. Los de `queda` (KO y victoria) ya no se cambian. Con `parpadeo`, en
 * los ratos tranquilos se cierran los ojos de vez en cuando: a destiempo entre
 * los dos peleones, y siempre igual para el mismo combate. Un parpadeo que no
 * cabe en su rato tranquilo no se pierde: espera al siguiente.
 *
 * `escala` es la velocidad de reproduccion. Los tiempos de la cara se
 * multiplican por ella para que, vistos a x2 o x4, un gesto y un parpadeo
 * duren lo mismo en el reloj de quien mira.
 */
export function pistaDeCaras(
  scene: Scene,
  opciones: { parpadeo: boolean; escala?: number } = { parpadeo: true },
): Map<string, CambioDeCara[]> {
  const pistas = new Map<string, CambioDeCara[]>();
  const e = opciones.escala ?? 1;

  for (const actor of scene.actors) {
    if (actor.appearance === null) continue;

    // Tramos de gesto, en orden y sin solaparse.
    const tramos: { desde: number; hasta: number; cara: Expresion }[] = [];
    for (const beat of scene.beats) {
      for (const move of beat.moves) {
        if (move.kind !== 'face' || move.id !== actor.id) continue;
        const ultimo = tramos.at(-1);
        if (ultimo !== undefined && ultimo.hasta === Infinity) continue;
        if (ultimo !== undefined && ultimo.hasta > beat.at) ultimo.hasta = beat.at;
        if (ultimo !== undefined && beat.at - ultimo.hasta < PUENTE * e) ultimo.hasta = beat.at;
        tramos.push({
          desde: beat.at,
          hasta:
            move.queda === true ? Infinity : beat.at + Math.max(beat.duration, GESTO_MINIMO * e),
          cara: move.cara,
        });
      }
    }

    const cambios: CambioDeCara[] = [];
    let semilla = semillaDe(actor.id) ^ scene.escenario;
    let proximo = (1 + aleatorio(semilla) * ESPERA_VARIA) * e;
    let ultimoParpadeo = -Infinity;
    // El rato tranquilo de `desde` a `hasta`, con sus parpadeos. `alFinal`: no
    // viene ningun gesto detras, asi que no hace falta dejarle aire.
    const tranquilo = (desde: number, hasta: number, alFinal: boolean): void => {
      if (!opciones.parpadeo) return;
      const tope = alFinal ? hasta : hasta - AIRE_ANTES_DE_GESTO;
      for (;;) {
        // Pendiente o a punto de tocar al soltar un gesto: sale de el.
        const pegado =
          desde > 0 &&
          proximo < desde + PEGADO_AL_GESTO * e &&
          desde - ultimoParpadeo >= ENTRE_PARPADEOS_MIN * e;
        const at = pegado ? desde : Math.max(proximo, desde);
        if (at + PARPADEO * e > tope) return;
        // Si justo ahi se volvia a neutral, ese paso sobra: del gesto a cerrar.
        const previo = cambios.at(-1);
        if (previo !== undefined && previo.at === at && previo.cara === 'neutral') cambios.pop();
        cambios.push({ at, cara: 'parpadeo' }, { at: at + PARPADEO * e, cara: 'neutral' });
        ultimoParpadeo = at;
        semilla = siguiente(semilla);
        proximo = at + (ESPERA_MIN + aleatorio(semilla) * ESPERA_VARIA) * e;
      }
    };

    let libreDesde = 0;
    for (const [i, tramo] of tramos.entries()) {
      tranquilo(libreDesde, tramo.desde, false);
      cambios.push({ at: tramo.desde, cara: tramo.cara });
      libreDesde = tramo.hasta;
      // Si el siguiente gesto empieza justo al acabar este, se pasa sin volver a neutral.
      if (tramo.hasta !== Infinity && (tramos[i + 1]?.desde ?? Infinity) > tramo.hasta) {
        cambios.push({ at: tramo.hasta, cara: 'neutral' });
      }
    }
    if (libreDesde !== Infinity) tranquilo(libreDesde, scene.duration, true);

    pistas.set(actor.id, cambios);
  }
  return pistas;
}

/** Azar sin `Math.random`: el mismo combate parpadea siempre igual. */
function semillaDe(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function siguiente(semilla: number): number {
  return (Math.imul(semilla, 1664525) + 1013904223) >>> 0;
}

/** De 0 a 1. */
function aleatorio(semilla: number): number {
  return siguiente(semilla) / 2 ** 32;
}
