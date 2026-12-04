/**
 * Del log del motor a lineas de texto. Puro y sin React: la fase 4 reutilizara
 * este mismo recorrido para construir la linea de tiempo de PixiJS.
 */
import { FISTS, getSkill, getWeapon, type FightEvent } from '@camorra/engine';
import type { FightReplay } from '@camorra/shared';

export interface Step {
  text: string;
  hpA: number;
  hpB: number;
  /** La vida de cada peleon (sin bichos), primero los de A: en 2v2 son cuatro. */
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

/** El evento que hace de `previo` para el siguiente: todos menos acercarse. */
export const cuentaComoPrevio = (event: FightEvent): boolean => event.type !== 'move';

export function describe(
  event: FightEvent,
  nameOf: (id: string) => string,
  { previo = null, corto = false }: Contexto = {},
): string | null {
  // " a Pepa", o nada si el rival se sobreentiende.
  const a = (id: string): string => (corto && esPeleon(id) ? '' : ` a ${nameOf(id)}`);
  // "Pepa toma resuello", o "Toma resuello" si la frase sale de su lado.
  const quien = (id: string, resto: string): string =>
    corto && esPeleon(id)
      ? resto.charAt(0).toUpperCase() + resto.slice(1)
      : `${nameOf(id)} ${resto}`;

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
      return quien(event.id, `encaja ${event.amount} y se queda en ${event.hp}.`);
    case 'heal':
      return quien(event.id, `recupera ${event.amount} y sube a ${event.hp}.`);
    case 'drawWeapon':
      return quien(event.id, `echa mano de ${weaponName(event.weapon)}.`);
    case 'throwWeapon':
      return corto && esPeleon(event.target)
        ? quien(event.id, `lanza ${weaponName(event.weapon)}.`)
        : quien(event.id, `le tira ${weaponName(event.weapon)} a ${nameOf(event.target)}.`);
    case 'disarm':
      return corto && esPeleon(event.target)
        ? quien(event.id, `le quita ${weaponName(event.weapon)}.`)
        : quien(
            event.id,
            `desarma a ${nameOf(event.target)}: ${weaponName(event.weapon)} al suelo.`,
          );
    case 'weaponLost':
      // "Se queda sin" concuerda con Camote y con Cuchillos de Tiro por igual.
      if (event.reason === 'agotada') {
        return quien(event.id, `se queda sin ${weaponName(event.weapon)}.`);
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
          return quien(event.id, `toma resuello y se acelera.`);
        case 'afterDodge':
          return quien(event.id, `sale del quiebro y entra seguro.`);
        case 'firstBlow':
          return quien(event.id, `mete el primer golpe con todo el brazo.`);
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

/**
 * Si el combate trae alguna frase para la linea visible. Se sabe antes de montar
 * la escena, asi que la pagina reserva su hueco solo cuando hara falta: en los
 * combates de nivel bajo, a punos y sin mañas, era un hueco vacio de 53 px.
 */
export const tieneFrases = (log: readonly FightEvent[]): boolean =>
  log.some((e) => EN_LA_LINEA.has(e.type));

/** Recorre el log una vez y deja cada linea con la vida que habia en ese momento. */
export function buildSteps(replay: Pick<FightReplay, 'log'>): Step[] {
  const names = new Map<string, string>();
  const hp = new Map<string, number>();
  const steps: Step[] = [];
  let previo: FightEvent | null = null;
  // Los peleones, primero los de A: `A0` va antes que `B0` aunque salgan intercalados.
  const peleones = (replay.log as FightEvent[])
    .flatMap((e) => (e.type === 'spawn' && !e.isPet ? [e.id] : []))
    .sort();

  for (const event of replay.log as FightEvent[]) {
    if (event.type === 'spawn') {
      names.set(event.id, event.name);
      hp.set(event.id, event.hp);
      continue;
    }
    if (event.type === 'damage' || event.type === 'heal') hp.set(event.id, event.hp);

    const text = describe(event, (id) => names.get(id) ?? id, { previo });
    if (cuentaComoPrevio(event)) previo = event;
    if (text !== null) {
      steps.push({
        text,
        hpA: hp.get('A') ?? 0,
        hpB: hp.get('B') ?? 0,
        vidas: peleones.map((id) => hp.get(id) ?? 0),
      });
    }
  }
  return steps;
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
    (d) => `Un trago largo y ${d.G} volvió con ganas.`,
    (d) => `Un trago a tiempo, y ${d.P} lo lamentó.`,
    () => `Trago Largo a tiempo, y a seguir.`,
  ],
  resuello: [
    (d) => `${d.G} tomó resuello cuando más falta hacía.`,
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
  vida: [
    (d) => `${d.G} acabó con ${d.f} de vida, más que ${d.P}.`,
    (d) => `A ${d.G} le sobraron ${d.f} de vida.`,
  ],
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
): { momento: Momento | 'generica'; texto: string } | null {
  const log = replay.log as FightEvent[];
  const fin = log.at(-1);
  if (fin?.type !== 'end') return null;
  const W = fin.winner;
  const L = W === 'A' ? 'B' : 'A';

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
