/**
 * Simulacion de combate. Pura y determinista: misma entrada, mismo log (PLAN.md §2).
 * El cliente solo reproduce el log; aqui se decide todo.
 */
import { armasQueLleva, manasActivas, MANEJO_INICIAL, maxHpFor } from './brute.js';
import { FISTS, getPet, getSkill, getWeapon, SKILLS, soloSeLanza } from './catalog.js';
import { chance, clamp, mulberry32, pick, randInt, weightedPick, type Rng } from './prng.js';
import type {
  Brute,
  Combatant,
  FightEvent,
  FightResult,
  Pasivas,
  Pet,
  Rotacion,
  Side,
  Skill,
  Weapon,
} from './types.js';

// 3: reglas de combate.md. Vida con termino por nivel, intervalos en la escala
// nueva con azar, combos de hasta 3 impactos, defensa en orden esquiva /
// bloqueo / contraataque, arrojadizas sin limite (hasta el 6) y mascotas que cuestan
// resistencia.
// 5: las manas de estadistica pasan a dispararse en un momento del combate
// (Cuero Curtido, Resuello, Pies Ligeros, Brazo de Fragua) y la armadura de
// Callo Viejo frena todos los impactos, no solo el primero.
// 6: las arrojadizas traen un numero de tiros por combate (las de uno revientan
// contra el rival) y las armas de mano pueden romperse en cada impacto.
// 7: un lanzamiento no encadena combos (cada tiro es un solo impacto) y llega
// la Hachuela, la primera arma de mano que se lanza: pega x1.25 y queda en el suelo.
// 8: la esquiva entre peleones sale de la diferencia de agilidad (se quedaba en
// el techo desde el nivel 15), la vida pasa a 40 + 5 por aguante + 3 por nivel y
// el combo sale del ritmo (la velocidad; se llamo brio) y no de la agilidad, y la
// armadura quita un porcentaje.
// Tambien en el 8: el golpe de Desjarrete es una patada: pega con los punos, un
// solo impacto, y el arma de quien patea ni se gasta ni se rompe. Brazo de Fragua
// pega x2,5 en el primer ataque, y si no entra se pierde (era x2 al primer golpe que
// entraba), y Zurriagazo pasa a llamarse Seguidilla y ataca tres veces seguidas (era
// un golpe x2). Y contestar tras esquivar suma una parte de los reflejos (era solo
// el arma larga y Revire), y la patada de la Zancadilla ni se esquiva ni se contesta.
// Parar un golpe suma una parte de la fuerza (era solo Mano Zurda), y cada punto de
// diferencia de agilidad vale 2,5 de esquiva y no 3.
// 9: manejo de armas. El dueno elige con que empieza y cuanto rota; al rotar, las
// largas y pesadas caen al suelo y las demas se guardan (antes se perdian todas), y
// sacar un arma ya no gasta el turno: se saca y se ataca, y ese ataque pega x1,3. Todas
// las armas se pueden lanzar si queda otra, y se rompen bastante mas. Cada arma trae un
// punto o dos, donde quiera su dueno. La vida sube mas a mas nivel, y con ella lo que da cada
// punto de aguante: peleas mas largas. La patada de la Zancadilla pega el doble.
// Las manas tienen cupo: 3, 4 desde el nivel 25 y 5 desde el 50.
// 10: en su primer turno nadie cambia ni lanza el arma de mano con la que empieza.
// 11: la Defensora, el arma del campeon. `simulate` no cambia: quien la lleva va en su copia.
export const ENGINE_VERSION = 11;

const MAX_TURNS = 500;

/** COMBATE.md §4.2: tope de impactos encadenados y cuanto pierde cada uno. */
const MAX_COMBO_HITS = 3;
const MAX_COMBO_CHANCE = 45;
const COMBO_FALLOFF = 0.7;
/** Lanzar un arma de mano: un golpe de mas peso a cambio de quedarse sin ella. */
const LANZAR_ARMA_DE_MANO = 1.25;
/** La patada de la Zancadilla, sobre un golpe a punos (motor 9): con x1 no valia un nivel. */
const PATADA = 2;
/** Sacar un arma pilla al rival por sorpresa: ese ataque pega mas (motor 9). */
const SORPRESA = 1.3;
/** Peso de cambiar de arma con una en la mano, frente a 60 de atacar (motor 9). */
const PESO_ROTAR: Readonly<Record<Rotacion, number>> = { nunca: 0, aveces: 14, mucho: 30 };
/** Peso de echar mano de otra al quedarse sin arma. */
const PESO_REPONER = 60;
/** La mana de cada pasiva de disparo, para nombrarla en el log. */
const SKILL_DE = {
  lastStand: skillDe('lastStand'),
  secondWind: skillDe('secondWind'),
  afterDodge: skillDe('afterDodge'),
  firstBlow: skillDe('firstBlow'),
};

function skillDe(kind: Skill['effect']['kind']): string {
  const skill = SKILLS.find((s) => s.effect.kind === kind);
  if (skill === undefined) throw new Error(`Ninguna mana tiene el efecto ${kind}`);
  return skill.id;
}

/** Lo que anade un arma larga a la probabilidad de contestar tras esquivar. */
const COUNTER_LARGA = 25;
/**
 * Contestar tras esquivar sale tambien de los reflejos (motor 8): de la diferencia,
 * como la esquiva, para que no crezca con el nivel. Con reflejos iguales, un 5%; cada
 * punto que se le saca al rival, 2 mas, hasta 20. Quien tiene menos no contesta por
 * reflejos, solo con Revire o el arma larga.
 */
const CONTRA_BASE = 5;
const CONTRA_POR_REFLEJO = 2;
const CONTRA_TOPE = 20;
/** Tope del bloqueo que da la fuerza (ver `bloqueoPorFuerza`). */
const BLOQUEO_TOPE = 10;

/** Las mascotas pelean con una "arma" sintetica: asi comparten el camino de ataque. */
/**
 * El mordisco de un bicho, como los punos de un peleon: el mismo para todos, y
 * es su ritmo (la velocidad) el que lo acelera. 130 es la cadencia del Jabalí, que
 * tiene ritmo 0. Chucho (7) y Mastín (3) muerden a 76 y 100 (eran 80 y 105) y
 * encadenan 21 y 9 (eran 15 y 6, con su agilidad): con 6 y 2 se leian "cadencia
 * normal" y "lento".
 */
const MORDISCO_INTERVALO = 130;

/**
 * Cada cuanto muerde un bicho, en la escala del intervalo de las armas: el de un
 * arma con la que se pegara con ritmo 0. Es lo que describe su cadencia al jugador.
 */
export const intervaloDeBicho = (pet: Pet): number => (MORDISCO_INTERVALO * 10) / (10 + pet.speed);

function petWeapon(pet: Pet): Weapon {
  return {
    id: `pet:${pet.id}`,
    name: pet.name,
    category: 'rapida',
    damage: pet.damage,
    accuracyBonus: pet.accuracyBonus,
    interval: MORDISCO_INTERVALO,
    comboRate: 0,
    strengthScale: 0,
    reach: 1,
    throwWeight: 0,
    stock: null,
    breakChance: 0,
  };
}

export interface CombatStats {
  maxHp: number;
  strength: number;
  agility: number;
  speed: number;
  armor: number;
  block: number;
  counter: number;
  actives: Skill[];
  pasivas: Pasivas;
}

/**
 * Stats con las habilidades pasivas ya aplicadas. Es lo que se ve en el combate,
 * y tambien lo que debe mostrar la ficha del luchador.
 */
/**
 * El Aguante que cuenta en combate: las mascotas se pagan en resistencia
 * (COMBATE.md §4.8). El suelo es 0: la vida base de 30 no se toca. La ficha y la
 * subida de nivel lo ensenan con esta misma cuenta.
 */
export function aguanteEnCombate(endurance: number, pets: readonly string[]): number {
  const coste = pets.reduce((suma, id) => suma + getPet(id).enduranceCost, 0);
  return Math.max(0, endurance - coste);
}

export function combatStats(brute: Brute): CombatStats {
  const endurance = aguanteEnCombate(brute.endurance, brute.pets);
  const maxHp = maxHpFor(endurance, brute.level);
  const { strength, agility, speed } = brute;
  const pasivas = sinPasivas();
  let armor = 0;
  let block = 0;
  let counter = 0;
  const actives: Skill[] = [];

  for (const id of manasActivas(brute)) {
    const skill = getSkill(id);
    if (skill.type === 'activa') {
      actives.push(skill);
      continue;
    }
    const effect = skill.effect;
    switch (effect.kind) {
      case 'armor':
        armor += effect.amount;
        break;
      case 'block':
        block += effect.chance;
        break;
      case 'counter':
        counter += effect.chance;
        break;
      case 'lastStand':
        pasivas.aguanta = true;
        break;
      case 'secondWind':
        pasivas.resuello = { below: effect.below, speed: effect.speed };
        break;
      case 'afterDodge':
        pasivas.quiebro = { combo: effect.combo, listo: false };
        break;
      case 'firstBlow':
        pasivas.primerGolpe = effect.multiplier;
        break;
      default:
        break;
    }
  }

  return { maxHp, strength, agility, speed, armor, block, counter, actives, pasivas };
}

const sinPasivas = (): Pasivas => ({
  aguanta: false,
  resuello: null,
  quiebro: null,
  primerGolpe: null,
});

function buildFighter(brute: Brute, side: Side, id: string): Combatant {
  const { maxHp, strength, agility, speed, armor, block, counter, actives, pasivas } =
    combatStats(brute);

  // Entra con un arma en la mano: empezar a punos desperdiciaba turnos. Cual,
  // se decide despues, cuando se conoce al rival (ver `equipBest`).
  const weapons = armasQueLleva(brute).map(getWeapon);
  const municion: Record<string, number> = {};
  for (const w of weapons) if (w.stock !== null) municion[w.id] = w.stock;

  return {
    id,
    name: brute.name,
    side,
    isPet: false,
    hp: maxHp,
    maxHp,
    strength,
    agility,
    speed,
    weapons,
    weapon: FISTS,
    aPunos: false,
    estrenado: false,
    manejo: {
      // Al azar y no «la mejor»: con ella, el 98% de las peleas abria con la misma.
      partida: brute.manejo?.partida ?? MANEJO_INICIAL.partida,
      rotacion: brute.manejo?.rotacion ?? MANEJO_INICIAL.rotacion,
      punos: brute.manejo?.punos ?? MANEJO_INICIAL.punos,
    },
    municion,
    armor,
    block,
    counter,
    actives,
    pasivas,
    next: 0,
  };
}

function buildPet(petId: string, side: Side, dueno: string, index: number): Combatant {
  const pet = getPet(petId);
  const weapon = petWeapon(pet);
  return {
    id: `${dueno}-pet-${index}`,
    name: pet.name,
    side,
    isPet: true,
    hp: pet.hp,
    maxHp: pet.hp,
    strength: 0,
    agility: pet.agility,
    speed: pet.speed,
    weapons: [],
    weapon,
    aPunos: false,
    estrenado: false,
    manejo: { partida: 'mejor', rotacion: 'nunca', punos: false },
    municion: {},
    armor: 0,
    block: 0,
    counter: 0,
    actives: [],
    pasivas: sinPasivas(),
    next: 0,
  };
}

/**
 * Probabilidad de que el defensor se aparte, en tanto por ciento (COMBATE.md §4.6).
 * La base sale de ajustar hasta que los ataques fallados caen en el 20-35% que
 * pide §3: con la base 10 del documento se quedaban en el 12,6%.
 *
 * Entre peleones (motor 8) cuenta la DIFERENCIA de agilidad: la del atacante le
 * quita esquiva al rival. Con la agilidad del defensor sola, desde el nivel 15
 * casi todos estaban en el techo de 36 y un punto de agilidad no valia nada.
 * Con agilidades iguales sale la de antes con 3 de agilidad (26). Cada punto de
 * diferencia vale 2,5 y no 3: con 3 la agilidad era la estadistica que mas valia por
 * punto, y el bloqueo por fuerza (motor 8) dejaba el Camote fuera de la banda. El
 * azar tira enteros, asi que el medio punto se pierde: +1 de diferencia da 28, +2 da 31.
 * Los bichos no suben agilidad: si ataca o defiende uno, sigue la de siempre.
 */
const DODGE_BASE = 17;
const DODGE_ENTRE_PELEONES = 26;
const DODGE_PER_AGILITY = 3;
const DODGE_POR_DIFERENCIA = 2.5;
const COMBO_POR_PUNTO = 3;
const COMBO_ENTRE_PELEONES = 9;

export function dodgeChance(weapon: Weapon, defender: Combatant, attacker: Combatant): number {
  // Techo 36 y no el 40 del documento: con 40, a nivel 10 los fallos se iban al
  // 35,6% y el objetivo de §3 es 35 como mucho.
  const base =
    attacker.isPet || defender.isPet
      ? DODGE_BASE + defender.agility * DODGE_PER_AGILITY
      : DODGE_ENTRE_PELEONES + (defender.agility - attacker.agility) * DODGE_POR_DIFERENCIA;
  return clamp(base - weapon.accuracyBonus, 5, 36);
}

/**
 * La parte de la fuerza en parar un golpe (motor 8): solo quien tiene mas fuerza que
 * su atacante, un 1% por punto de diferencia, hasta 10. Se suma a Mano Zurda. Es
 * flojo a proposito: con una base para todos, o 2 por punto, la fuerza (que ya da el
 * dano) pasaba a ser la mejor estadistica, y cada bloqueo tira la rotura del arma.
 * Solo entre peleones, como la esquiva por diferencia.
 */
function bloqueoPorFuerza(defender: Combatant, attacker: Combatant): number {
  if (attacker.isPet || defender.isPet) return 0;
  return clamp(defender.strength - attacker.strength, 0, BLOQUEO_TOPE);
}

/**
 * La parte de los reflejos en contestar tras esquivar. Solo entre peleones: los
 * bichos no suben reflejos, como en la esquiva.
 */
function contraPorReflejos(defender: Combatant, attacker: Combatant): number {
  if (attacker.isPet || defender.isPet) return 0;
  const base = CONTRA_BASE + (defender.agility - attacker.agility) * CONTRA_POR_REFLEJO;
  return clamp(base, 0, CONTRA_TOPE);
}

/** Tiempo hasta la siguiente accion de quien empuna esta arma (COMBATE.md §4.3). */
export function delayWith(weapon: Weapon, speed: number): number {
  return Math.max(1, Math.round((weapon.interval * 100) / (10 + speed)));
}

/**
 * Lo que pone el brazo en el dano de un impacto. Una piedra bien puesta vale mas
 * que un brazo fuerte (COMBATE.md §4.5). Lo usan el golpe y la eleccion de arma:
 * si cada uno lo calculara a su manera, se elegiria con una cuenta y se pegaria
 * con otra, que es lo que pasaba con las arrojadizas hasta el motor 7.
 */
function aporteDe(weapon: Weapon, attacker: Combatant): number {
  return soloSeLanza(weapon) ? attacker.agility * 0.7 + attacker.strength * 0.3 : attacker.strength;
}

/**
 * Probabilidad de encadenar otro impacto, sin la de Pies Ligeros. Sale del ritmo, la
 * velocidad (motor 8; era la agilidad): la agilidad se queda con esquivar y acertar, y
 * el ritmo con pegar mas veces, mas a menudo y seguidas. Es el ritmo de ese momento,
 * asi que Resuello tambien sube el combo.
 *
 * Entre peleones (motor 9) cuenta la DIFERENCIA de ritmo, como la esquiva: con el propio
 * solo, a nivel 30 el 93% de las armas de mano estaba en el tope, y una tranca encadenaba
 * igual que una chaira. A ritmos iguales sale lo de antes con 3 de ritmo. Los bichos no
 * suben el suyo: si ataca o defiende uno, sigue la de siempre.
 */
export function comboDe(
  weapon: Weapon,
  attacker: Pick<Combatant, 'speed' | 'isPet'>,
  defender: Pick<Combatant, 'speed' | 'isPet'>,
): number {
  const deRitmo =
    attacker.isPet || defender.isPet
      ? attacker.speed * COMBO_POR_PUNTO
      : COMBO_ENTRE_PELEONES + (attacker.speed - defender.speed) * COMBO_POR_PUNTO;
  return clamp(weapon.comboRate + deRitmo, 0, MAX_COMBO_CHANCE);
}

/**
 * Dano esperado por unidad de tiempo contra un rival concreto. Es la medida que
 * decide que arma se empuna, y cuenta lo mismo que el golpe: el aporte de la
 * mana en las arrojadizas, el combo (que una arrojadiza no tiene: atacar con
 * ella es lanzarla) y la armadura en cada impacto, salvo con las pesadas.
 */
export function weaponScore(weapon: Weapon, attacker: Combatant, defender: Combatant): number {
  const dano = weapon.damage + (aporteDe(weapon, attacker) * weapon.strengthScale) / 100;
  const c = soloSeLanza(weapon) ? 0 : comboDe(weapon, attacker, defender) / 100;
  // Hasta 3 impactos: el segundo con probabilidad c y el tercero con c*c, cada
  // uno al 70% del anterior.
  const impactos = 1 + c + c * c;
  const peso = 1 + c * COMBO_FALLOFF + c * c * COMBO_FALLOFF * COMBO_FALLOFF;
  const armadura = weapon.category === 'pesada' ? 0 : defender.armor;
  const porAtaque = Math.max(impactos, (dano * peso * (100 - armadura)) / 100);
  const conecta = 100 - dodgeChance(weapon, defender, attacker);
  return (porAtaque * conecta) / delayWith(weapon, attacker.speed);
}

/** La mejor de las que lleva encima, o los punos si no lleva ninguna. */
function bestWeapon(fighter: Combatant, rival: Combatant): Weapon {
  let mejor = FISTS;
  let puntos = weaponScore(FISTS, fighter, rival);
  for (const weapon of fighter.weapons) {
    const suyo = weaponScore(weapon, fighter, rival);
    // A igualdad gana la primera: el recorrido es estable y el resultado determinista.
    if (suyo > puntos) {
      puntos = suyo;
      mejor = weapon;
    }
  }
  return mejor;
}

/** Todo lo que puede empunar: lo que lleva y, si los activo, los punos. */
const empunables = (c: Combatant): Weapon[] => (c.manejo.punos ? [...c.weapons, FISTS] : c.weapons);

/** Lo que puede sacar en vez de lo que tiene en la mano. */
const otrasArmas = (c: Combatant): Weapon[] => empunables(c).filter((w) => w.id !== c.weapon.id);

/**
 * El arma con la que empieza. Si la elegida ya no se lleva, la mejor. Solo «al azar»
 * gasta azar.
 */
function armaDePartida(rng: Rng, c: Combatant, rival: Combatant): Weapon {
  const opciones = empunables(c);
  if (c.manejo.partida === 'azar' && opciones.length > 0) return pick(rng, opciones);
  return opciones.find((w) => w.id === c.manejo.partida) ?? bestWeapon(c, rival);
}

/** Pone el arma en la mano. Con los punos activos, ir a punos es una eleccion. */
function empunar(c: Combatant, weapon: Weapon): void {
  c.weapon = weapon;
  c.aPunos = weapon.id === FISTS.id && c.manejo.punos;
}

interface State {
  rng: Rng;
  log: FightEvent[];
  fighters: Combatant[];
  turns: number;
}

const isAlive = (c: Combatant): boolean => c.hp > 0;

const delayOf = (c: Combatant): number => delayWith(c.weapon, c.speed);

/**
 * El intervalo real lleva una pizca de azar. Sin esto, dos luchadores iguales
 * alternan en lockstep perfecto y nunca encadenan dos acciones, que es justo lo
 * que COMBATE.md §1.2 dice que no debe pasar. `delayWith` se queda limpia
 * porque la usa la eleccion de arma, que debe ser determinista.
 */
const JITTER = 18;

const delayReal = (rng: Rng, c: Combatant): number =>
  Math.max(1, Math.round((delayOf(c) * randInt(rng, 100 - JITTER, 100 + JITTER)) / 100));

function enemiesOf(state: State, actor: Combatant): Combatant[] {
  return state.fighters.filter((c) => c.side !== actor.side && isAlive(c));
}

/** Los peleones (no los bichos) que siguen en pie en un lado. */
function peleonesVivos(state: State, side: Side): Combatant[] {
  return state.fighters.filter((c) => c.side === side && !c.isPet && isAlive(c));
}

const otroLado = (side: Side): Side => (side === 'A' ? 'B' : 'A');

/** El combate acaba cuando un lado se queda sin peleones: los bichos no lo sostienen. */
const terminado = (state: State): boolean =>
  peleonesVivos(state, 'A').length === 0 || peleonesVivos(state, 'B').length === 0;

/** El luchador rival pesa mas que sus mascotas (PLAN.md §6). */
function chooseTarget(state: State, actor: Combatant): Combatant | undefined {
  const enemies = enemiesOf(state, actor);
  if (enemies.length === 0) return undefined;
  return weightedPick(
    state.rng,
    enemies.map((enemy) => ({ value: enemy, weight: enemy.isPet ? 1 : 5 })),
  );
}

interface AttackOptions {
  allowCounter: boolean;
  multiplier: number;
  /** Va por el aire: sin acercarse y sin combo. */
  lanzado?: boolean;
  /**
   * La patada de la Zancadilla: se acerca, pero no encadena, no se esquiva y no admite
   * contraataque (con el rival trabado no hay hueco). Si se puede parar.
   */
  suelto?: boolean;
}

function resolveAttack(
  state: State,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  { allowCounter, multiplier, lanzado = false, suelto = false }: AttackOptions,
): void {
  // Las armas cortas obligan a acercarse: el cliente lo anima. Lo que se lanza
  // llega solo.
  if (weapon.reach <= 2 && !lanzado) {
    state.log.push({ type: 'move', id: attacker.id, target: defender.id });
  }
  state.log.push({ type: 'attack', id: attacker.id, target: defender.id, weapon: weapon.id });

  // Pies Ligeros: el ataque que sigue a una esquiva sale del quiebro y entra.
  const quiebro = attacker.pasivas.quiebro;
  const cargado = quiebro !== null && quiebro.listo;
  if (quiebro !== null && cargado) {
    quiebro.listo = false;
    state.log.push({ type: 'skill', id: attacker.id, skill: SKILL_DE.afterDodge });
  }

  // Brazo de Fragua: se juega en el primer ataque, y si lo esquivan o lo paran se
  // pierde. Hasta el motor 8 esperaba al primer golpe que entrase: era la misma
  // mana que el Zurriagazo de entonces, pero sin poder fallar.
  const fragua = attacker.pasivas.primerGolpe;
  if (fragua !== null) {
    attacker.pasivas.primerGolpe = null;
    state.log.push({ type: 'skill', id: attacker.id, skill: SKILL_DE.firstBlow });
  }

  // Defensa en el orden de COMBATE.md §4.6: esquiva, bloqueo, contraataque.
  if (!cargado && !suelto && chance(state.rng, dodgeChance(weapon, defender, attacker))) {
    state.log.push({ type: 'evade', id: defender.id });
    const suyo = defender.pasivas.quiebro;
    if (suyo !== null) suyo.listo = true;

    // Quien se aparta con un arma larga en la mano tiene sitio para responder.
    const contra =
      defender.counter +
      (defender.weapon.category === 'larga' ? COUNTER_LARGA : 0) +
      contraPorReflejos(defender, attacker);
    if (allowCounter && contra > 0 && chance(state.rng, contra))
      contestar(state, defender, attacker);
    return;
  }

  const bloqueo = defender.block + bloqueoPorFuerza(defender, attacker);
  if (bloqueo > 0 && chance(state.rng, bloqueo)) {
    state.log.push({ type: 'block', id: defender.id });
    // Dar contra una guardia tambien castiga el arma.
    if (seRompe(state, attacker, weapon)) perderArma(state, attacker, weapon, 'rota');
    return;
  }

  const aporte = aporteDe(weapon, attacker);
  // Sin redondear aqui: se redondea una vez, despues de la variacion. Con un
  // floor en este punto, un punto de fuerza que no llegaba al siguiente entero
  // no servia de nada (con los punos, fuerza 3 pegaba igual que fuerza 2).
  const base = weapon.damage + (aporte * weapon.strengthScale) / 100;

  // Combos (COMBATE.md §4.2): hasta 3 impactos encadenados, cada uno al 70% del
  // anterior, y cada uno se tira contra la misma probabilidad. Un tiro es un
  // impacto: una botija que revienta no pega tres veces, y los impactos de mas
  // no gastaban tiro. Con la agilidad de quien lanza (de donde salia el combo
  // hasta el motor 8), encadenaban al tope.
  const combo =
    lanzado || suelto
      ? 0
      : comboDe(weapon, attacker, defender) + (quiebro !== null && cargado ? quiebro.combo : 0);
  const varied = Math.floor((base * randInt(state.rng, 80, 120)) / 100);
  // Un golpe pesado pasa por encima del acolchado: la dureza no lo amortigua.
  const armadura = weapon.category === 'pesada' ? 0 : defender.armor;
  // El 70% es del dano DEL IMPACTO ANTERIOR, no de la base: por eso la variacion
  // se tira una sola vez y despues solo decae. Asi cada golpe pega menos que el
  // previo siempre, y no solo de media.
  let golpeado = Math.floor(varied * multiplier);
  if (fragua !== null) golpeado = Math.floor(golpeado * fragua);

  for (let golpe = 0; golpe < MAX_COMBO_HITS; golpe++) {
    state.log.push({ type: 'hit', id: attacker.id, target: defender.id });

    // La armadura frena cada impacto (desde el motor 5; antes solo el primero), y
    // desde el motor 8 en porcentaje: restar 2 fijos quitaba un tercio de un golpe
    // de nivel 1 y casi nada a nivel 30. El minimo sigue en 1.
    let amount = Math.max(1, Math.round((golpeado * (100 - armadura)) / 100));

    // Cuero Curtido: el golpe que lo tumbaria lo deja de pie con 1 de vida. Con
    // 1 ya no hay de donde quitar: ese golpe no se aguanta.
    const aguanta = defender.pasivas.aguanta && amount >= defender.hp && defender.hp > 1;
    if (aguanta) {
      defender.pasivas.aguanta = false;
      amount = defender.hp - 1;
    }

    defender.hp = Math.max(0, defender.hp - amount);
    state.log.push({ type: 'damage', id: defender.id, amount, hp: defender.hp });

    if (!isAlive(defender)) {
      state.log.push({ type: 'death', id: defender.id });
      return;
    }
    if (aguanta) state.log.push({ type: 'skill', id: defender.id, skill: SKILL_DE.lastStand });

    // Resuello: con poca vida, saca fuerzas y acelera el resto del combate.
    const resuello = defender.pasivas.resuello;
    if (resuello !== null && defender.hp * 100 <= resuello.below * defender.maxHp) {
      defender.pasivas.resuello = null;
      defender.speed += resuello.speed;
      state.log.push({ type: 'skill', id: defender.id, skill: SKILL_DE.secondWind });
    }

    // Cada impacto castiga el arma: si se parte, el combo acaba ahi.
    if (seRompe(state, attacker, weapon)) {
      perderArma(state, attacker, weapon, 'rota');
      break;
    }

    // Quien aguanta de pie corta el combo: el rival se queda mirando.
    if (aguanta) break;
    if (!chance(state.rng, combo)) break;
    golpeado = Math.floor(golpeado * COMBO_FALLOFF);
  }

  // Revire tambien responde al encajar: quien aguanta el golpe lo devuelve. Solo
  // la mania, no el arma larga, que necesita el hueco de la esquiva.
  if (allowCounter && defender.counter > 0 && chance(state.rng, defender.counter)) {
    contestar(state, defender, attacker);
  }
}

/**
 * Un contraataque: un golpe que no admite otro de vuelta. Con una arrojadiza en la
 * mano se lanza, como al atacar: no se usa de cerca. Hasta el motor 8 se pegaba
 * con ella, pero solo contestaba quien llevaba Revire.
 */
function contestar(state: State, quien: Combatant, rival: Combatant): void {
  state.log.push({ type: 'counter', id: quien.id, target: rival.id });
  if (soloSeLanza(quien.weapon)) return throwWeapon(state, quien, { objetivo: rival });
  resolveAttack(state, quien, rival, quien.weapon, { allowCounter: false, multiplier: 1 });
}

/** Tira la rotura del arma de la mano. Las lanzadas y los punos no se rompen asi. */
function seRompe(state: State, attacker: Combatant, weapon: Weapon): boolean {
  // Una arrojadiza se gasta por sus tiros, nunca por impacto: si no, un mismo
  // lanzamiento podia perderla dos veces.
  if (soloSeLanza(weapon)) return false;
  if (weapon !== attacker.weapon || weapon.breakChance <= 0) return false;
  return chance(state.rng, weapon.breakChance);
}

/** El arma se va para el resto del combate y vuelve a los punos. */
function perderArma(
  state: State,
  actor: Combatant,
  weapon: Weapon,
  reason: 'rota' | 'agotada' | 'soltada',
): void {
  actor.weapons = actor.weapons.filter((w) => w.id !== weapon.id);
  if (actor.weapon.id === weapon.id) actor.weapon = FISTS;
  state.log.push({ type: 'weaponLost', id: actor.id, weapon: weapon.id, reason });
}

function attack(state: State, actor: Combatant, multiplier = 1): void {
  // Una arrojadiza no se usa de cerca: atacar con ella es lanzarla, tambien en la
  // tanda de la Seguidilla, donde cada ataque gasta su tiro como cualquier otro.
  if (soloSeLanza(actor.weapon)) return throwWeapon(state, actor, { multiplier });
  const target = chooseTarget(state, actor);
  if (target === undefined) return;
  resolveAttack(state, actor, target, actor.weapon, { allowCounter: true, multiplier });
}

/**
 * Saca un arma y ataca con ella en el mismo turno (motor 9). Quien se quedo sin arma
 * repone con la mejor que le quede; quien rota la sortea entre las otras, y las
 * buenas salen mas.
 */
function drawWeapon(state: State, actor: Combatant): void {
  // Contra el primer peleon rival en pie: en 2v2, si cae uno, el arma se elige
  // contra el que queda.
  const rival = peleonesVivos(state, otroLado(actor.side))[0];
  if (rival === undefined) return attack(state, actor);

  const next = sinArma(actor)
    ? bestWeapon(actor, rival)
    : weightedPick(
        state.rng,
        otrasArmas(actor).map((w) => ({
          value: w,
          // El sorteo pide pesos enteros y la puntuacion ronda el 1.
          weight: Math.max(1, Math.round(weaponScore(w, actor, rival) * 100)),
        })),
      );
  if (next.id === actor.weapon.id) return attack(state, actor);

  // Una larga o una pesada no se guarda en la faja: cae al suelo y se pierde para
  // esta pelea. Las demas vuelven a su sitio y pueden salir otra vez.
  const { category } = actor.weapon;
  if (category === 'larga' || category === 'pesada') {
    perderArma(state, actor, actor.weapon, 'soltada');
  }
  empunar(actor, next);
  state.log.push({ type: 'drawWeapon', id: actor.id, weapon: next.id });
  attack(state, actor, SORPRESA);
}

function throwWeapon(
  state: State,
  actor: Combatant,
  { objetivo, multiplier = 1 }: { objetivo?: Combatant; multiplier?: number } = {},
): void {
  const thrown = actor.weapon;
  // Un contraataque va contra quien atacaba; lo demas, a sorteo.
  const target = objetivo ?? chooseTarget(state, actor);
  if (target === undefined) return;

  state.log.push({ type: 'throwWeapon', id: actor.id, target: target.id, weapon: thrown.id });

  // Un arma de mano lanzada pega con mas peso y se queda en el suelo el resto
  // del combate: no se rompe (`seRompe` ya no la ve en la mano) ni se recoge.
  const deMano = !soloSeLanza(thrown);
  if (deMano) {
    actor.weapons = actor.weapons.filter((w) => w.id !== thrown.id);
    actor.weapon = FISTS;
  }
  resolveAttack(state, actor, target, thrown, {
    allowCounter: false,
    multiplier: deMano ? LANZAR_ARMA_DE_MANO : multiplier,
    lanzado: true,
  });

  // Una arrojadiza trae sus tiros contados (COMBATE.md §4.7). La de un solo tiro
  // revienta contra el rival; la de varios, al acabarse, se agota.
  if (thrown.stock === null) return;
  const quedan = (actor.municion[thrown.id] ?? thrown.stock) - 1;
  actor.municion[thrown.id] = quedan;
  if (quedan > 0) return;
  // Si tumbo al ultimo peleon el combate acaba en ese `death`: no se cuenta nada
  // mas. Un bicho muerto no acaba nada, ni el primer peleon de un equipo: el
  // arma se pierde igual.
  if (terminado(state)) return;
  perderArma(state, actor, thrown, thrown.stock === 1 ? 'rota' : 'agotada');
}

/** Desjarrete necesita a quien barrer: el peleon rival, no sus bichos. */
function canUseSkill(state: State, actor: Combatant, skill: Skill): boolean {
  // Beber con la vida entera era tirar el trago: se guarda para cuando hace falta.
  if (skill.effect.kind === 'heal') return actor.hp * 100 <= actor.maxHp * TRAGO_POR_DEBAJO;
  if (skill.effect.kind !== 'disarm') return true;
  return enemiesOf(state, actor).some((e) => !e.isPet);
}

/** Por debajo de que porcentaje de vida se echa mano del trago. */
const TRAGO_POR_DEBAJO = 50;

function useSkill(state: State, actor: Combatant): void {
  const usable = actor.actives.filter((s) => canUseSkill(state, actor, s));
  if (usable.length === 0) return attack(state, actor);

  const skill = weightedPick(
    state.rng,
    usable.map((s) => ({ value: s, weight: 1 })),
  );
  actor.actives = actor.actives.filter((s) => s.id !== skill.id);
  state.log.push({ type: 'skill', id: actor.id, skill: skill.id });

  switch (skill.effect.kind) {
    case 'heal': {
      const amount = Math.floor((actor.maxHp * skill.effect.percent) / 100);
      actor.hp = Math.min(actor.maxHp, actor.hp + amount);
      state.log.push({ type: 'heal', id: actor.id, amount, hp: actor.hp });
      break;
    }
    case 'flurry':
      // Seguidilla: ataques normales uno tras otro, cada uno con su esquiva, su
      // combo y su contra. Para si cae quien ataca (un contraataque) o se acaba
      // la pelea; en 2v2 cada ataque sortea su objetivo entre los que siguen en pie.
      for (let i = 0; i < skill.effect.attacks && isAlive(actor) && !terminado(state); i++) {
        attack(state, actor);
      }
      break;
    case 'disarm': {
      // Desjarrete: una patada a las corvas. El rival pierde su siguiente turno, si
      // lleva arma la suelta, y encaja el golpe. Antes solo desarmaba, y contra quien iba a
      // punos (todo el nivel 1, y medio nivel 3) era una mana muerta.
      // En 2v2 la patada va a uno de los dos al azar, como cualquier ataque. Con un
      // solo rival no se tira nada: el 1v1 no gasta azar de mas.
      const rivales = peleonesVivos(state, otroLado(actor.side));
      const target =
        rivales.length > 1
          ? weightedPick(
              state.rng,
              rivales.map((r) => ({ value: r, weight: 1 })),
            )
          : rivales[0];
      if (target === undefined) break;
      // La patada es un golpe: sin ella, gastar el turno para quitarle uno al rival
      // dejaba el tempo igual.
      target.next += delayOf(target);
      if (target.weapon.id !== FISTS.id) {
        const lost = target.weapon;
        target.weapons = target.weapons.filter((w) => w.id !== lost.id);
        target.weapon = FISTS;
        state.log.push({ type: 'disarm', id: actor.id, target: target.id, weapon: lost.id });
      }
      // Una patada a las corvas (motor 8): pega con los numeros de los punos y el
      // arma sigue en la mano, sin desgastarse. Antes pegaba con el arma, que podia
      // romperse en el golpe. Un solo impacto: es una patada, no una tanda. Y siempre
      // entra (motor 8): el rival perdia el turno aunque la esquivase, y con el
      // contraataque por reflejos la mana quedaba por debajo del 35% a nivel 3.
      resolveAttack(state, actor, target, FISTS, {
        allowCounter: false,
        multiplier: PATADA,
        suelto: true,
      });
      break;
    }
    default:
      break;
  }
}

/** Se quedo a punos sin quererlo: se le rompio, se le agoto, la lanzo o se la quitaron. */
const sinArma = (c: Combatant): boolean => c.weapon.id === FISTS.id && !c.aPunos;

/**
 * Lo que pesa lanzar lo que tiene en la mano. Un arma de mano solo se lanza si queda otra
 * (si no, se iria a punos sin haberlo elegido) y nunca con «No la suelta». Una
 * arrojadiza, siempre: es su forma de atacar.
 */
function pesoDeLanzar({ weapon, weapons, manejo }: Combatant, primerTurno: boolean): number {
  if (soloSeLanza(weapon)) return weapon.throwWeight;
  if (primerTurno) return 0;
  if (weapons.length < 2 || manejo.rotacion === 'nunca') return 0;
  return weapon.throwWeight;
}

function act(state: State, actor: Combatant): void {
  if (actor.isPet) return attack(state, actor);

  // El primer turno es para el arma con la que empieza (motor 10): ni la cambia ni la
  // lanza. Si ya se la quitaron o se le rompio contestando, si puede sacar otra.
  const primerTurno = !actor.estrenado;
  actor.estrenado = true;
  const pesoRotar = primerTurno ? 0 : PESO_ROTAR[actor.manejo.rotacion];
  const pesoSacar = sinArma(actor) ? PESO_REPONER : pesoRotar;
  const canSkill = actor.actives.some((s) => canUseSkill(state, actor, s));

  const action = weightedPick<'attack' | 'draw' | 'throw' | 'skill'>(state.rng, [
    { value: 'attack', weight: 60 },
    // Sin arma y con otras encima, lo primero es echar mano de una: para eso se
    // llevan varias. Con una en la mano, lo que haya elegido su dueno.
    { value: 'draw', weight: otrasArmas(actor).length > 0 ? pesoSacar : 0 },
    // Lanzar el arma de mano pega x1.25 pero la deja en el suelo. Con una
    // arrojadiza es lo mismo que atacar: solo la lanza un poco mas a menudo.
    { value: 'throw', weight: pesoDeLanzar(actor, primerTurno) },
    { value: 'skill', weight: canSkill ? 18 : 0 },
  ]);

  switch (action) {
    case 'draw':
      return drawWeapon(state, actor);
    case 'throw':
      return throwWeapon(state, actor);
    case 'skill':
      return useSkill(state, actor);
    default:
      return attack(state, actor);
  }
}

/** El siguiente en actuar: menor `next`, y a igualdad el de indice menor. */
function nextActor(state: State): Combatant | undefined {
  let best: Combatant | undefined;
  for (const c of state.fighters) {
    if (!isAlive(c)) continue;
    if (best === undefined || c.next < best.next) best = c;
  }
  return best;
}

/** Un equipo: uno o dos peleones del mismo lado. */
type Equipo = readonly Brute[];

/**
 * El nucleo del combate, para cualquier numero de peleones por lado. El id de
 * cada peleon lo da `idDe`; sus bichos llevan `<id>-pet-<n>`. El orden de la cola
 * importa (a igualdad de `next` actua el de indice menor) y es: los peleones
 * intercalados por puesto (A0, B0, A1, B1) y despues los bichos de A y los de B.
 * En 1v1 queda [A, B, bichos de A, bichos de B], el orden de siempre.
 */
function run(
  equipoA: Equipo,
  equipoB: Equipo,
  seed: number,
  idDe: (side: Side, puesto: number) => string,
): FightResult {
  const rng = mulberry32(seed);
  const peleones: Combatant[] = [];
  const bichos: Combatant[] = [];
  const puestos = Math.max(equipoA.length, equipoB.length);
  for (let puesto = 0; puesto < puestos; puesto++) {
    for (const [side, equipo] of [
      ['A', equipoA],
      ['B', equipoB],
    ] as const) {
      const brute = equipo[puesto];
      if (brute !== undefined) peleones.push(buildFighter(brute, side, idDe(side, puesto)));
    }
  }
  for (const [side, equipo] of [
    ['A', equipoA],
    ['B', equipoB],
  ] as const) {
    equipo.forEach((brute, puesto) => {
      const dueno = idDe(side, puesto);
      brute.pets.forEach((id, i) => bichos.push(buildPet(id, side, dueno, i)));
    });
  }

  const state: State = {
    rng,
    log: [{ type: 'start', seed }],
    fighters: [...peleones, ...bichos],
    turns: 0,
  };

  // Salvo que su dueno diga otra cosa, cada uno empuna su mejor arma contra ESE rival: tener un arma mejor debe
  // mejorarte, no anadir un boleto mas al sorteo. En 2v2, contra el primero del
  // otro equipo.
  for (const c of peleones) {
    const rival = peleones.find((r) => r.side !== c.side);
    if (rival !== undefined) empunar(c, armaDePartida(state.rng, c, rival));
  }

  // Iniciativa inicial repartida al azar: si no, el lado A siempre pega primero.
  // El rango va en las unidades de intervalo, que ahora son centenas.
  for (const c of state.fighters) {
    c.next = randInt(state.rng, 0, Math.floor(delayOf(c) / 2));
    state.log.push({
      type: 'spawn',
      id: c.id,
      name: c.name,
      side: c.side,
      isPet: c.isPet,
      hp: c.hp,
      maxHp: c.maxHp,
      weapon: c.weapon.id,
    });
  }

  while (state.turns < MAX_TURNS && !terminado(state)) {
    const actor = nextActor(state);
    if (actor === undefined) break;

    state.turns += 1;
    state.log.push({ type: 'turn', id: actor.id });
    act(state, actor);
    actor.next += delayReal(state.rng, actor);
  }

  // Si se agotan los turnos gana el lado que conserve mayor porcentaje de vida,
  // sumando la de sus peleones (PLAN.md §6). A igualdad, A.
  const vida = (side: Side): number => {
    const suyos = peleones.filter((c) => c.side === side);
    const hp = suyos.reduce((s, c) => s + c.hp, 0);
    const max = suyos.reduce((s, c) => s + c.maxHp, 0);
    return hp / max;
  };
  const winner: Side =
    peleonesVivos(state, 'B').length === 0
      ? 'A'
      : peleonesVivos(state, 'A').length === 0
        ? 'B'
        : vida('A') >= vida('B')
          ? 'A'
          : 'B';

  state.log.push({ type: 'end', winner, turns: state.turns });

  return { engineVersion: ENGINE_VERSION, seed, winner, turns: state.turns, log: state.log };
}

export function simulate(bruteA: Brute, bruteB: Brute, seed: number): FightResult {
  // En 1v1 el id es el lado: los logs guardados y el cliente cuentan con 'A' y 'B'.
  return run([bruteA], [bruteB], seed, (side) => side);
}

/** Ids de los peleones en 2v2: el lado y el puesto (A0, A1, B0, B1). */
export const idDeEquipo = (side: Side, puesto: number): string => `${side}${puesto}`;

/**
 * Combate 2v2. El objetivo de cada ataque se sortea entre los rivales vivos (los
 * dos peleones pesan igual), y acaba cuando caen los dos peleones de un equipo.
 */
export function simulateTeams(
  equipoA: readonly [Brute, Brute],
  equipoB: readonly [Brute, Brute],
  seed: number,
): FightResult {
  return run(equipoA, equipoB, seed, idDeEquipo);
}
