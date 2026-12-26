/**
 * Del log del motor a lineas de texto. Puro y sin React: la fase 4 reutilizara
 * este mismo recorrido para construir la linea de tiempo de PixiJS.
 */
import { FISTS, getSkill, getWeapon, type FightEvent } from '@camorra/engine';
import type { FightReplay } from '@camorra/shared';
import { unirNombres } from './combate.js';

export interface Turno {
  /** De quien es el turno, tal como empieza su frase. Vacio en el cierre. */
  quien: string;
  texto: string;
  /** La vida de cada peleon (sin bichos) al acabar el turno, primero los de A: en 2v2 son cuatro. */
  vidas: number[];
}

/** Las mascotas pelean con un arma sintetica `pet:<id>` que no esta en el catalogo. */
export const weaponName = (id: string): string =>
  id.startsWith('pet:') ? 'los dientes' : getWeapon(id).name;

export interface Contexto {
  /**
   * El evento anterior, sin contar el acercamiento (`move`). El motor cuenta
   * algunas acciones en dos eventos y, sin esto, el texto las decia dos veces.
   */
  previo?: FightEvent | null;
  /**
   * Para la linea bajo el lienzo: no se nombra a ningun peleon. Al rival se le
   * ve recibir, y quien hace la accion lo dice el lado en que sale la frase. A
   * un bicho si, porque podria ser cualquiera de los de la arena.
   */
  corto?: boolean;
}

/** Solo los dos peleones se llaman `A` y `B`; los bichos son `A-pet-0`... */
const esPeleon = (id: string): boolean => id === 'A' || id === 'B';

const esBicho = (id: string): boolean => id.includes('-pet-');

/**
 * Como se llama cada uno en el texto. Si los dos bandos traen el mismo bicho, «Mastín ataca a
 * Mastín» no dice cual: entonces cada uno va con su dueño, «el Mastín de Rufo».
 */
export function nombresDelTexto(log: readonly FightEvent[]): (id: string) => string {
  const nombres = new Map<string, string>();
  for (const e of log) if (e.type === 'spawn') nombres.set(e.id, e.name);
  const dueno = (id: string): string => id.split('-pet-')[0] ?? id;
  const textos = new Map(
    [...nombres].map(([id, nombre]) => {
      const repetido =
        esBicho(id) &&
        [...nombres].some(
          ([otro, suyo]) => esBicho(otro) && suyo === nombre && dueno(otro) !== dueno(id),
        );
      return [id, repetido ? `el ${nombre} de ${nombres.get(dueno(id)) ?? ''}` : nombre];
    }),
  );
  return (id) => textos.get(id) ?? id;
}

/** El evento que hace de `previo` para el siguiente: todos menos acercarse. */
export const cuentaComoPrevio = (event: FightEvent): boolean => event.type !== 'move';

const mayuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

export function describe(
  event: FightEvent,
  nameOf: (id: string) => string,
  { previo = null, corto = false }: Contexto = {},
): string | null {
  // «a el Mastín de Pepa» se dice «al Mastín de Pepa». Solo los bichos: un peleon puede llamarse así.
  const aQuien = (id: string): string =>
    esBicho(id) ? `a ${nameOf(id)}`.replace(/^a el /, 'al ') : `a ${nameOf(id)}`;
  // " a Pepa", o nada si el rival se sobreentiende.
  const a = (id: string): string => (corto && esPeleon(id) ? '' : ` ${aQuien(id)}`);
  // "Pepa toma un segundo aire", o "Toma un segundo aire" si la frase sale de su lado.
  const quien = (id: string, resto: string): string =>
    corto && esPeleon(id)
      ? mayuscula(resto)
      : `${esBicho(id) ? mayuscula(nameOf(id)) : nameOf(id)} ${resto}`;

  switch (event.type) {
    case 'attack':
      // Lanzar es `throwWeapon` y luego el `attack` con esa misma arma.
      if (previo?.type === 'throwWeapon' && previo.id === event.id) return null;
      // La patada de Desjarrete (motor 8) ya la cuenta la frase de la maña: el
      // `attack` a punos que la sigue no es otro golpe. Hasta el motor 7 pegaba
      // con el arma, y ese si se dice.
      if (
        event.weapon === FISTS.id &&
        (previo?.type === 'disarm' ||
          (previo?.type === 'skill' && getSkill(previo.skill).effect.kind === 'disarm')) &&
        previo.id === event.id
      ) {
        return null;
      }
      // Contraatacar es `counter` y luego su `attack`: se cuenta con el golpe.
      if (previo?.type === 'counter' && previo.id === event.id) {
        return quien(event.id, `responde${a(event.target)} con ${weaponName(event.weapon)}.`);
      }
      return quien(event.id, `ataca${a(event.target)} con ${weaponName(event.weapon)}.`);
    case 'evade':
      return quien(event.id, `se aparta a tiempo.`);
    case 'block':
      return quien(event.id, `para el golpe.`);
    // Lo dice el `attack` que viene detras, que ya sabe con que responde.
    case 'counter':
      return null;
    case 'damage':
      return quien(event.id, `recibe ${event.amount} y se queda en ${event.hp}.`);
    case 'heal':
      return quien(event.id, `recupera ${event.amount} y sube a ${event.hp}.`);
    case 'drawWeapon':
      return quien(event.id, `echa mano de ${weaponName(event.weapon)}.`);
    case 'throwWeapon':
      // Contestar con una arrojadiza es lanzarla (motor 8).
      if (previo?.type === 'counter' && previo.id === event.id) {
        return quien(
          event.id,
          `responde${a(event.target)} lanzándole ${weaponName(event.weapon)}.`,
        );
      }
      return corto && esPeleon(event.target)
        ? quien(event.id, `lanza ${weaponName(event.weapon)}.`)
        : quien(event.id, `le tira ${weaponName(event.weapon)} ${aQuien(event.target)}.`);
    case 'disarm':
      return corto && esPeleon(event.target)
        ? quien(event.id, `le quita ${weaponName(event.weapon)}.`)
        : quien(event.id, `desarma ${aQuien(event.target)}: ${weaponName(event.weapon)} al suelo.`);
    case 'weaponLost':
      // "Se queda sin" concuerda con Camote y con Cuchillos de Tiro por igual.
      if (event.reason === 'agotada') {
        return quien(event.id, `se queda sin ${weaponName(event.weapon)}.`);
      }
      // Cambia de arma y la larga o la pesada cae al suelo (motor 9).
      if (event.reason === 'soltada') {
        return quien(event.id, `suelta ${weaponName(event.weapon)}.`);
      }
      return corto
        ? `${weaponName(event.weapon)} se hace añicos.`
        : `A ${nameOf(event.id)} se le rompe ${weaponName(event.weapon)}.`;
    case 'skill': {
      // Las pasivas de disparo no se "usan": pasan. Cada una con su frase.
      const skill = getSkill(event.skill);
      switch (skill.effect.kind) {
        case 'lastStand':
          return quien(event.id, `aguanta de pie con 1 de vida.`);
        case 'secondWind':
          return quien(event.id, `toma un segundo aire y se acelera.`);
        case 'afterDodge':
          return quien(event.id, `sale del quiebro y entra seguro.`);
        case 'firstBlow':
          // Se anuncia al echar el brazo, antes de saber si entra: no puede decir "mete".
          return quien(event.id, `le echa todo el brazo al primer golpe.`);
        case 'flurry':
          return quien(event.id, `se le va encima sin dar respiro.`);
        case 'disarm':
          return quien(event.id, `le barre las piernas de una patada.`);
        default:
          return quien(event.id, `tira de ${skill.name}.`);
      }
    }
    case 'death':
      return quien(event.id, `se desploma.`);
    case 'end':
      return `Se acabó en ${event.turns} turnos.`;
    // start, spawn, turn, move y hit son estructurales: el cliente los usa para
    // animar, pero como texto solo serian ruido.
    default:
      return null;
  }
}

/**
 * Lo que va en la linea visible: solo lo que el lienzo no cuenta. Fuera el dano
 * (numero y barra), la esquiva, la parada y la curacion (sus letreros), el
 * ataque (se ve quien pega, y con que), sacar y lanzar un arma (su nombre flota
 * la primera vez) y la caida (pose, cara y el cartel de quien gana). Quedan la
 * frase de cada maña, que el letrero solo nombra, y perder el arma o que te la
 * quiten. Antes iba casi todo, y dos de cada tres frases repetian el lienzo.
 */
export const EN_LA_LINEA: ReadonlySet<FightEvent['type']> = new Set([
  'disarm',
  'weaponLost',
  'skill',
]);

/** Una frase a la que se le van sumando los golpes: «Rufo ataca a Pepa con Puños: 15, 10 y 7». */
interface Frase {
  texto: string;
  /** Quien recibe esos golpes. Nulo si la frase no lleva golpes detras. */
  objetivo: string | null;
  golpes: number[];
}

const enLista = (n: readonly number[]): string =>
  n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;

const escribir = ({ texto, golpes }: Frase): string =>
  golpes.length === 0 ? texto : `${texto.replace(/\.$/, '')}: ${enLista(golpes)}.`;

/**
 * El combate en texto, un renglon por turno. Linea a linea eran 69 en una pelea normal y hasta
 * 151: cada golpe de una tanda repetia el nombre y la vida que quedaba, que ya va a la derecha.
 */
export function buildTurnos(replay: Pick<FightReplay, 'log'>): Turno[] {
  const log = replay.log as FightEvent[];
  const nameOf = nombresDelTexto(log);
  const hp = new Map<string, number>();
  // Los peleones, primero los de A: `A0` va antes que `B0` aunque salgan intercalados.
  const peleones = log.flatMap((e) => (e.type === 'spawn' && !e.isPet ? [e.id] : [])).sort();
  const turnos: Turno[] = [];
  let previo: FightEvent | null = null;
  let quien = '';
  let frases: Frase[] = [];
  const cerrar = (): void => {
    if (frases.length === 0) return;
    turnos.push({
      quien,
      texto: frases.map(escribir).join(' '),
      vidas: peleones.map((id) => hp.get(id) ?? 0),
    });
    frases = [];
  };

  for (const event of log) {
    if (event.type === 'spawn') {
      hp.set(event.id, event.hp);
      continue;
    }
    if (event.type === 'turn' || event.type === 'end') {
      cerrar();
      quien = event.type === 'turn' ? mayuscula(nameOf(event.id)) : '';
    }
    if (event.type === 'damage' || event.type === 'heal') hp.set(event.id, event.hp);

    const texto = describe(event, nameOf, { previo });
    if (cuentaComoPrevio(event)) previo = event;
    if (texto === null) continue;

    const ultima = frases.at(-1);
    if (event.type === 'damage') {
      if (ultima?.objetivo === event.id) ultima.golpes.push(event.amount);
      else {
        // Le duele algo que no es el golpe de la frase de antes: «Pepa recibe: 8».
        const recibe = `${mayuscula(nameOf(event.id))} recibe`;
        frases.push({ texto: recibe, objetivo: event.id, golpes: [event.amount] });
      }
      continue;
    }
    const objetivo = event.type === 'attack' || event.type === 'throwWeapon' ? event.target : null;
    // La tanda de Seguidilla es un ataque por golpe: el mismo no se dice dos veces.
    if (objetivo !== null && ultima?.texto === texto) continue;
    frases.push({ texto, objetivo, golpes: [] });
  }
  cerrar();
  return turnos;
}

/**
 * Lo que decidio el combate, en una frase: va en la tarjeta del final, sobre
 * todo para quien salto al final y no vio nada. Cronica en tercera persona (se
 * comparte tal cual) y sin adjetivos con genero, que hay peleonas.
 *
 * Se cuenta un solo momento, el primero de esta lista que se cumpla: del mas
 * raro al mas comun (medido en 2.000 combates). Con dos frases, los nombres
 * largos pasaban de dos lineas en el movil. Si no hay ninguno, una generica con
 * un dato. La redaccion sale de la semilla: el mismo combate dice siempre lo
 * mismo, y dos remontadas no suenan igual.
 */
type Datos = { G: string; P: string; v: number; f: number; n: number; a: string; b: string };
type Redaccion = (d: Datos) => string;

const MOMENTOS = {
  // El ganador recibio como mucho el 15% de su vida.
  paliza: [
    (d) => `${d.G} apenas se despeinó.`,
    (d) => `A ${d.G} casi no le tocaron.`,
    (d) => `${d.G} salió casi sin un rasguño.`,
  ],
  aguante: [
    (d) => `Con 1 de vida, ${d.G} decidió que aún no tocaba caer.`,
    (d) => `${d.G} aguantó de pie con 1 de vida.`,
    (d) => `${d.P} lo tuvo a un soplido, y nada.`,
  ],
  // Bajo al 10% de su vida o menos: con el 25% salia en la mitad de los combates.
  remontada: [
    (d) => `${d.G} llegó a estar con ${d.v} de vida.`,
    (d) => `Con ${d.v} de vida nadie apostaba por ${d.G}.`,
    (d) => `${d.G} remontó desde ${d.v} de vida.`,
  ],
  bicho: [
    (d) => `El remate no lo dio ${d.G}: lo dio ${d.b}.`,
    (d) => `${d.G} puso la pelea y ${d.b}, el remate.`,
    (d) => `A ${d.P} le dio la puntilla ${d.b}.`,
  ],
  corto: [
    (d) => `${d.n} turnos. ${d.P} no llegó ni a calentar.`,
    (d) => `Rápido y sin discusión: ${d.n} turnos.`,
    (d) => `En ${d.n} turnos estaba hecho.`,
  ],
  largo: [
    (d) => `${d.n} turnos de tira y afloja.`,
    (d) => `${d.n} turnos hasta que ${d.P} no pudo más.`,
    (d) => `Ganó quien más aguantó: ${d.n} turnos.`,
  ],
  desarme: [
    (d) => `${d.G} le quitó ${d.a} y con eso bastó.`,
    (d) => `Sin ${d.a}, a ${d.P} le quedaron los puños.`,
    (d) => `Primero cayó ${d.a}; luego, ${d.P}.`,
  ],
  trago: [
    (d) => `Un Levantamuertos y ${d.G} volvió con ganas.`,
    (d) => `Un Levantamuertos a tiempo, y ${d.P} lo lamentó.`,
    (d) => `${d.G} se tomó un Levantamuertos a tiempo y siguió.`,
  ],
  resuello: [
    (d) => `${d.G} tomó un segundo aire cuando más falta hacía.`,
    (d) => `Un respiro a tiempo, y ${d.P} perdió el ritmo.`,
    (d) => `A ${d.G} le volvió el aire justo a tiempo.`,
  ],
} satisfies Record<string, Redaccion[]>;

const GENERICAS = {
  arma: [
    (d) => `La última palabra la tuvo ${d.a}.`,
    (d) => `${d.G} cerró la cuenta con ${d.a}.`,
    (d) => `${d.n} turnos, y ${d.a} para acabar.`,
  ],
  // Solo si no uso ningun arma en todo el combate: si no, "a puño limpio" mentia.
  punos: [
    (d) => `${d.n} turnos a puño limpio.`,
    () => `Sin florituras: a puño limpio.`,
    (d) => `Nada de armas: nudillos y ${d.n} turnos.`,
  ],
  // Llevo armas, pero el ultimo golpe fue con los nudillos.
  rematePunos: [
    () => `El último golpe, a puño limpio.`,
    (d) => `${d.G} remató la faena a puño limpio.`,
  ],
  vida: [(d) => `${d.G} acabó con ${d.f} de vida.`, (d) => `A ${d.G} le sobraron ${d.f} de vida.`],
} satisfies Record<string, Redaccion[]>;

export type Momento = keyof typeof MOMENTOS;

/** La maña de un evento, o null si el catalogo ya no la tiene (combates viejos). */
function efectoDe(skill: string): string | null {
  try {
    return getSkill(skill).effect.kind;
  } catch {
    return null;
  }
}

/** El nombre de un arma sin romper con ids que el catalogo ya no tenga. */
function armaSegura(id: string): string | null {
  try {
    return weaponName(id);
  } catch {
    return null;
  }
}

/** Un indice estable a partir de la semilla; `sal` separa elecciones distintas. */
const elegir = <T>(lista: readonly T[], seed: number, sal: number): T | undefined =>
  lista[Math.abs(Math.imul(seed ^ sal, 2654435761)) % lista.length];

export function resumenDelCombate(
  replay: Pick<FightReplay, 'log' | 'seed'>,
  /**
   * Para quien ya lee "Gana X" justo encima: si la frase empieza por el nombre
   * del ganador, se lo quita ("Acabó con 18 de vida…"). Al dueño no: a el se le
   * dice "Ganaste" o "Perdiste", y la frase es donde sale el otro.
   */
  { sinGanadorDelante = false }: { sinGanadorDelante?: boolean } = {},
): { momento: Momento | MomentoDuo | 'generica'; texto: string } | null {
  const log = replay.log as FightEvent[];
  const fin = log.at(-1);
  if (fin?.type !== 'end') return null;
  const W = fin.winner;
  const L = W === 'A' ? 'B' : 'A';
  // En 2v2 los peleones son `A0`, `A1`...: el ganador es un lado, no un peleon.
  if (log.some((e) => e.type === 'spawn' && e.id === `${W}0`)) {
    return resumenDuo(log, replay.seed, W, fin.turns, sinGanadorDelante);
  }

  const nombres = new Map<string, string>();
  let maxW = 0;
  let vida = 0;
  for (const e of log) {
    if (e.type !== 'spawn') continue;
    nombres.set(e.id, e.name);
    if (e.id === W) {
      maxW = e.maxHp ?? e.hp;
      vida = e.hp;
    }
  }
  if (maxW <= 0) return null;

  let minima = vida;
  let recibido = 0;
  let ultimo: { id: string; weapon: string } | null = null;
  let desarmada: string | null = null;
  let usoArma = false;
  const efectos = new Set<string>();
  for (const e of log) {
    if ((e.type === 'damage' || e.type === 'heal') && e.id === W) {
      vida = e.hp;
      minima = Math.min(minima, e.hp);
      if (e.type === 'damage') recibido += e.amount;
    }
    if (e.type === 'attack' || e.type === 'throwWeapon') {
      ultimo = { id: e.id, weapon: e.weapon };
      if (e.id === W && e.weapon !== FISTS.id) usoArma = true;
    }
    if (e.type === 'disarm' && e.id.startsWith(W)) desarmada = e.weapon;
    if (e.type === 'skill' && e.id === W) {
      const efecto = efectoDe(e.skill);
      if (efecto !== null) efectos.add(efecto);
    }
  }

  const remataBicho = ultimo !== null && ultimo.id.startsWith(`${W}-pet`);
  const armaFinal =
    ultimo !== null && ultimo.id === W && ultimo.weapon !== FISTS.id
      ? armaSegura(ultimo.weapon)
      : null;
  const datos: Datos = {
    G: nombres.get(W) ?? W,
    P: nombres.get(L) ?? L,
    v: minima,
    f: vida,
    n: fin.turns,
    a: desarmada !== null ? (armaSegura(desarmada) ?? '') : (armaFinal ?? ''),
    b: remataBicho && ultimo !== null ? (nombres.get(ultimo.id) ?? '') : '',
  };

  const se: Record<Momento, boolean> = {
    paliza: recibido <= maxW * 0.15,
    aguante: efectos.has('lastStand'),
    remontada: minima <= maxW * 0.1,
    bicho: remataBicho && datos.b !== '',
    corto: fin.turns <= 8,
    largo: fin.turns >= 40,
    desarme: desarmada !== null && datos.a !== '',
    trago: efectos.has('heal'),
    resuello: efectos.has('secondWind'),
  };
  const delante = `${datos.G} `;
  // Si el perdedor se llama como el ganador y algo mas ("Rufo" y "Rufo el
  // Malo"), una frase que empieza por el perdedor tambien empieza por "Rufo ".
  const empiezaPorPerdedor = (texto: string): boolean =>
    datos.P.startsWith(delante) && texto.startsWith(datos.P);
  const pulir = (texto: string): string =>
    sinGanadorDelante && texto.startsWith(delante) && !empiezaPorPerdedor(texto)
      ? texto.charAt(delante.length).toUpperCase() + texto.slice(delante.length + 1)
      : texto;

  const momento = (Object.keys(MOMENTOS) as Momento[]).find((m) => se[m]);
  if (momento !== undefined) {
    const redaccion = elegir(MOMENTOS[momento], replay.seed, 1);
    if (redaccion !== undefined) return { momento, texto: pulir(redaccion(datos)) };
  }

  // Sin momento: una de las genericas que tengan su dato, alternando con la semilla.
  const familias: Redaccion[][] = [
    armaFinal !== null ? GENERICAS.arma : usoArma ? GENERICAS.rematePunos : GENERICAS.punos,
    ...(vida > 0 ? [GENERICAS.vida] : []),
  ];
  const familia = elegir(familias, replay.seed, 2) ?? GENERICAS.punos;
  const redaccion = elegir(familia, replay.seed, 3);
  return redaccion === undefined ? null : { momento: 'generica', texto: pulir(redaccion(datos)) };
}

/**
 * Lo mismo para el 2v2, en una frase de pareja. Los momentos van del mas raro
 * al mas comun, medidos en 2.000 combates 2v2: bicho 13%, aguante 22%, corto y
 * largo (p10 y p90 de los turnos) 10% cada uno, se quedo solo 36%, desarme 33%,
 * trago 38%. «Sin bajas» (64%) no es momento: junto con «se quedo solo» cubre
 * todos los combates y no dejaria salir nada mas, asi que se alterna con el
 * remate como generica. Sin adjetivos con genero: «solo», «ninguno» o «los dos»
 * no valen para una pareja de peleonas.
 */
type DatosDuo = {
  /** Los dos ganadores, ya unidos: "Rufo y Pepa". */
  G: string;
  /** Quien protagoniza el momento. */
  X: string;
  /** Su rival en el momento (a quien desarmo). */
  V: string;
  /** El que quedo en pie y el que cayo, en «se quedo solo». */
  S: string;
  C: string;
  n: number;
  a: string;
  b: string;
  /** El dueno del bicho que remato. */
  d: string;
};
type RedaccionDuo = (d: DatosDuo) => string;

const MOMENTOS_DUO = {
  bichoDuo: [
    (d) => `El remate lo dio ${d.b}, el bicho de ${d.d}.`,
    (d) => `La puntilla la puso ${d.b}.`,
    (d) => `${d.d} puso la pelea y ${d.b}, el remate.`,
  ],
  aguanteDuo: [
    (d) => `Con 1 de vida, ${d.X} decidió que aún no tocaba caer.`,
    (d) => `${d.X} aguantó de pie con 1 de vida.`,
  ],
  cortoDuo: [
    (d) => `En ${d.n} turnos estaba hecho.`,
    (d) => `Rápido y sin discusión: ${d.n} turnos.`,
  ],
  largoDuo: [
    (d) => `${d.n} turnos de tira y afloja.`,
    (d) => `Ganó la pareja que más aguantó: ${d.n} turnos.`,
  ],
  solo: [
    (d) => `Sin ${d.C}, ${d.S} lo cerró por su cuenta.`,
    (d) => `Cayó ${d.C}, pero ${d.S} terminó el trabajo.`,
    (d) => `${d.S} acabó la pelea por su cuenta.`,
  ],
  desarmeDuo: [
    (d) => `${d.X} le quitó ${d.a} a ${d.V}.`,
    (d) => `Sin ${d.a}, a ${d.V} le quedaron los puños.`,
  ],
  tragoDuo: [
    (d) => `Un Levantamuertos y ${d.X} volvió con ganas.`,
    (d) => `${d.X} se tomó un Levantamuertos a tiempo y siguió.`,
  ],
} satisfies Record<string, RedaccionDuo[]>;

const GENERICAS_DUO = {
  arma: [
    (d) => `El remate lo dio ${d.X}, con ${d.a}.`,
    (d) => `${d.X} cerró la cuenta con ${d.a}.`,
  ],
  punos: [(d) => `El remate lo dio ${d.X}, a puño limpio.`, (d) => `${d.X} remató a puño limpio.`],
  sinBajas: [(d) => `${d.G} acabaron la pelea en pie.`, (d) => `${d.G} terminaron sin una baja.`],
} satisfies Record<string, RedaccionDuo[]>;

export type MomentoDuo = keyof typeof MOMENTOS_DUO;

/** Turnos de un 2v2 corto o largo: el p10 y el p90 de 2.000 combates. */
const DUO_CORTO = 28;
const DUO_LARGO = 74;

function resumenDuo(
  log: FightEvent[],
  seed: number,
  W: 'A' | 'B',
  turnos: number,
  sinGanadorDelante: boolean,
): { momento: MomentoDuo | 'generica'; texto: string } | null {
  const nombres = new Map<string, string>();
  for (const e of log) if (e.type === 'spawn') nombres.set(e.id, e.name);
  const nombre = (id: string): string => nombres.get(id) ?? '';
  const ganadores = [`${W}0`, `${W}1`];
  const esGanador = (id: string): boolean => ganadores.includes(id);

  const caidos = new Set<string>();
  let ultimo: { id: string; weapon: string } | null = null;
  let aguanta: string | null = null;
  let bebe: string | null = null;
  let desarme: { id: string; target: string; weapon: string } | null = null;
  for (const e of log) {
    if (e.type === 'death' && esGanador(e.id)) caidos.add(e.id);
    if (e.type === 'attack' || e.type === 'throwWeapon') ultimo = { id: e.id, weapon: e.weapon };
    if (e.type === 'skill' && esGanador(e.id) && efectoDe(e.skill) === 'lastStand')
      aguanta ??= e.id;
    if (e.type === 'heal' && esGanador(e.id)) bebe ??= e.id;
    if (e.type === 'disarm' && esGanador(e.id)) desarme ??= e;
  }

  // El remate: de un peleon ganador, o de un bicho suyo (`A0-pet-0`).
  const dueno = ultimo?.id.split('-pet-')[0] ?? '';
  const remataBicho = ultimo !== null && ultimo.id.includes('-pet-') && esGanador(dueno);
  const rematador = ultimo !== null && esGanador(ultimo.id) ? ultimo : null;
  const armaFinal =
    rematador !== null && rematador.weapon !== FISTS.id ? armaSegura(rematador.weapon) : null;
  const enPie = ganadores.filter((id) => !caidos.has(id));
  const caido = ganadores.find((id) => caidos.has(id));

  const base: DatosDuo = {
    G: unirNombres(ganadores.map(nombre)),
    X: '',
    V: '',
    S: '',
    C: '',
    n: turnos,
    a: '',
    b: '',
    d: '',
  };
  const con = (extra: Partial<DatosDuo>): DatosDuo => ({ ...base, ...extra });

  const candidatos: [MomentoDuo, DatosDuo | null][] = [
    [
      'bichoDuo',
      remataBicho && ultimo !== null ? con({ b: nombre(ultimo.id), d: nombre(dueno) }) : null,
    ],
    ['aguanteDuo', aguanta !== null ? con({ X: nombre(aguanta) }) : null],
    ['cortoDuo', turnos <= DUO_CORTO ? base : null],
    ['largoDuo', turnos >= DUO_LARGO ? base : null],
    [
      'solo',
      enPie.length === 1 && caido !== undefined
        ? con({ S: nombre(enPie[0] ?? ''), C: nombre(caido) })
        : null,
    ],
    [
      'desarmeDuo',
      desarme !== null
        ? con({
            X: nombre(desarme.id),
            V: nombre(desarme.target),
            a: armaSegura(desarme.weapon) ?? '',
          })
        : null,
    ],
    ['tragoDuo', bebe !== null ? con({ X: nombre(bebe) }) : null],
  ];

  // Bajo "Ganan Rufo y Pepa" no se repiten los dos nombres al principio.
  const delante = `${base.G} `;
  const pulir = (texto: string): string =>
    sinGanadorDelante && texto.startsWith(delante)
      ? texto.charAt(delante.length).toUpperCase() + texto.slice(delante.length + 1)
      : texto;
  // Un dato vacio (un arma que el catalogo ya no tiene, un nombre que falta)
  // deja huecos en la frase: ese momento no se cuenta.
  const completa = (texto: string): boolean => !/\s\s|\s[.,]|^\s/.test(texto);

  for (const [momento, datos] of candidatos) {
    if (datos === null) continue;
    const redaccion = elegir(MOMENTOS_DUO[momento], seed, 1);
    if (redaccion === undefined) continue;
    const texto = redaccion(datos);
    if (completa(texto)) return { momento, texto: pulir(texto) };
  }

  const familias: RedaccionDuo[][] = [
    ...(rematador !== null ? [armaFinal !== null ? GENERICAS_DUO.arma : GENERICAS_DUO.punos] : []),
    ...(caidos.size === 0 ? [GENERICAS_DUO.sinBajas] : []),
  ];
  const familia = elegir(familias, seed, 2);
  const redaccion = familia === undefined ? undefined : elegir(familia, seed, 3);
  if (redaccion === undefined) return null;
  const texto = redaccion(
    con({ X: rematador !== null ? nombre(rematador.id) : '', a: armaFinal ?? '' }),
  );
  return { momento: 'generica', texto: pulir(texto) };
}
