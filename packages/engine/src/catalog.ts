/**
 * Catalogo del juego: armas, habilidades y mascotas.
 *
 * Nombres, ids y efectos ORIGINALES de este proyecto (PLAN.md §11). El tono es
 * el hampa de taberna del Siglo de Oro: armas improvisadas y germania. No son
 * traducciones ni variantes de ningun otro juego.
 *
 * Los numeros son valores iniciales: los ajusta `pnpm balance` (PLAN.md §6).
 */
import type { Pet, Skill, Weapon } from './types.js';

/**
 * Valores de partida de COMBATE.md §4.3 y §4.5, por categoria, con variacion
 * por arma dentro de cada una. Se ajustan con `pnpm balance`.
 *
 *   categoria    intervalo  dano  combo  esquivable
 *   rapida            55      5     20      dificil
 *   media             80      9     10      normal
 *   larga             95     10      5      normal
 *   pesada           140     20      0      facil
 *   arrojadiza        70      7      0      normal
 */

/** Arma por defecto. No se ofrece al subir de nivel: todos pelean con ella. */
export const FISTS: Weapon = {
  id: 'punos',
  name: 'Puños',
  category: 'rapida',
  // 6 y no 3: desde que el nivel 1 empieza sin arma, con 3 el combate se iba a
  // 37 impactos de 3 de dano. Con 6 vuelve a ~21 impactos, como cuando habia arma.
  damage: 6,
  accuracyBonus: 4,
  interval: 66,
  // 22 y no 12 (motor 9): que el nivel 1 sea a combos. Subir el dano acortaba la pelea y
  // dejaba los punos casi como un arma.
  comboRate: 22,
  strengthScale: 60,
  reach: 1,
  throwWeight: 0,
  stock: null,
  breakChance: 0,
};

export const WEAPONS: readonly Weapon[] = [
  // Rapidas: pegan poco y a menudo, y son dificiles de esquivar.
  {
    id: 'chaira',
    name: 'Afilador',
    category: 'rapida',
    damage: 6,
    accuracyBonus: 5,
    interval: 50,
    comboRate: 19,
    strengthScale: 60,
    reach: 1,
    throwWeight: 7,
    stock: null,
    breakChance: 8,
  },
  {
    id: 'puntilla',
    name: 'Puntilla',
    category: 'rapida',
    damage: 7,
    accuracyBonus: 4,
    interval: 56,
    comboRate: 16,
    strengthScale: 62,
    reach: 1,
    throwWeight: 13,
    stock: null,
    breakChance: 9,
  },
  // Medias: el termino medio en todo.
  {
    id: 'jifero',
    name: 'Estoque',
    category: 'media',
    damage: 9,
    accuracyBonus: 4,
    interval: 76,
    comboRate: 12,
    strengthScale: 75,
    reach: 1,
    throwWeight: 7,
    stock: null,
    breakChance: 12,
  },
  {
    id: 'porra',
    name: 'Porra de Corchete',
    category: 'media',
    damage: 10,
    accuracyBonus: 3,
    interval: 84,
    comboRate: 8,
    strengthScale: 85,
    reach: 2,
    throwWeight: 10,
    stock: null,
    breakChance: 14,
  },
  // Largas: alcance y contraataque.
  {
    id: 'verduguillo',
    name: 'Pica',
    category: 'larga',
    damage: 10,
    accuracyBonus: 4,
    interval: 88,
    comboRate: 7,
    strengthScale: 80,
    reach: 3,
    throwWeight: 16,
    stock: null,
    breakChance: 12,
  },
  {
    id: 'chuzo',
    name: 'Chuzo',
    category: 'larga',
    damage: 13,
    accuracyBonus: 1,
    interval: 102,
    comboRate: 4,
    strengthScale: 95,
    reach: 4,
    throwWeight: 16,
    stock: null,
    breakChance: 16,
  },
  {
    id: 'vara',
    name: 'Vara de Fresno',
    category: 'larga',
    damage: 10,
    accuracyBonus: 3,
    interval: 86,
    comboRate: 6,
    strengthScale: 75,
    reach: 4,
    throwWeight: 4,
    stock: null,
    // Madera verde y flexible: dobla antes de partirse.
    breakChance: 8,
  },
  // Pesadas: un golpe hace mucho, pero llega tarde y se ve venir.
  {
    id: 'banqueta',
    name: 'Banqueta de Taberna',
    category: 'pesada',
    damage: 22,
    accuracyBonus: -3,
    interval: 132,
    comboRate: 0,
    strengthScale: 110,
    reach: 2,
    throwWeight: 18,
    stock: null,
    breakChance: 28,
  },
  {
    id: 'tranca',
    name: 'Tranca de Portón',
    category: 'pesada',
    damage: 22,
    accuracyBonus: -6,
    interval: 150,
    comboRate: 0,
    strengthScale: 130,
    reach: 2,
    throwWeight: 6,
    stock: null,
    breakChance: 19,
  },
  // La que mas se lanza de las de mano (hasta el motor 9 era la unica).
  {
    id: 'hachuela',
    name: 'Hachuela',
    category: 'media',
    damage: 11,
    accuracyBonus: 2,
    interval: 80,
    comboRate: 9,
    strengthScale: 80,
    reach: 2,
    throwWeight: 20,
    stock: null,
    breakChance: 12,
  },
  // Arrojadizas: solo se lanzan, traen un numero de tiros por combate (`stock`) y
  // el dano va con la mana. Las de un tiro revientan contra el rival.
  {
    // El nombre cambio (era Cascote); el id no, que esta guardado en peleones y combates.
    id: 'cascote',
    name: 'Camote',
    category: 'arrojadiza',
    // Motor 8: 11 (era 10). Con el bloqueo por fuerza quedaba en el 35,2% frente a 3
    // puntos a niveles 8 y 10, justo en el borde.
    damage: 11,
    accuracyBonus: 3,
    interval: 64,
    comboRate: 0,
    strengthScale: 110,
    reach: 3,
    throwWeight: 12,
    stock: 3,
    breakChance: 0,
  },
  {
    id: 'botija',
    name: 'Botella',
    category: 'arrojadiza',
    damage: 24,
    accuracyBonus: 1,
    interval: 76,
    comboRate: 0,
    strengthScale: 110,
    reach: 3,
    throwWeight: 12,
    stock: 1,
    breakChance: 0,
  },
  {
    id: 'garrafa',
    name: 'Garrafa de Greda',
    category: 'arrojadiza',
    damage: 28,
    accuracyBonus: -4,
    interval: 90,
    comboRate: 0,
    strengthScale: 110,
    reach: 3,
    throwWeight: 12,
    stock: 1,
    breakChance: 0,
  },
  {
    id: 'cuchillos',
    name: 'Cuchillos de Tiro',
    category: 'arrojadiza',
    damage: 8,
    accuracyBonus: 5,
    interval: 56,
    comboRate: 0,
    strengthScale: 100,
    reach: 3,
    throwWeight: 12,
    stock: 5,
    breakChance: 0,
  },
];

/**
 * El arma del primero de ayer en la competencia, y solo cuando lo atacan (`conArmaDeCampeon`).
 * Va aparte de `WEAPONS`: no se ofrece al subir, no da puntos y no cuenta en «N de 14».
 */
export const ARMA_CAMPEON: Weapon = {
  id: 'defensora',
  name: 'Defensora',
  // Larga: contesta mas que ninguna, que es lo que hace quien defiende.
  category: 'larga',
  // Poco dano fijo y mucho de la fuerza: asi ayuda parecido al nivel 3 y al 20 (se midio).
  damage: 8,
  accuracyBonus: 4,
  interval: 88,
  comboRate: 7,
  strengthScale: 150,
  reach: 3,
  throwWeight: 0,
  stock: null,
  breakChance: 6,
};

export const SKILLS: readonly Skill[] = [
  // Pasivas.
  {
    id: 'cuero-curtido',
    name: 'Cuero Curtido',
    type: 'pasiva',
    effect: { kind: 'lastStand' },
  },
  {
    id: 'callo-viejo',
    name: 'Callo Viejo',
    type: 'pasiva',
    effect: { kind: 'armor', amount: 12 },
  },
  {
    id: 'pies-ligeros',
    name: 'Pies Ligeros',
    type: 'pasiva',
    effect: { kind: 'afterDodge', combo: 15 },
  },
  {
    id: 'brazo-de-fragua',
    name: 'Brazo de Fragua',
    type: 'pasiva',
    // Motor 8: x2,5 al primer ataque, entre o no. Era x2 al primer golpe que entraba.
    effect: { kind: 'firstBlow', multiplier: 2.5 },
  },
  {
    id: 'resuello',
    name: 'Segundo aire',
    type: 'pasiva',
    effect: { kind: 'secondWind', below: 30, speed: 8 },
  },
  {
    id: 'mano-zurda',
    name: 'Mano Zurda',
    type: 'pasiva',
    effect: { kind: 'block', chance: 12 },
  },
  {
    id: 'revire',
    name: 'Contragolpe',
    type: 'pasiva',
    effect: { kind: 'counter', chance: 20 },
  },
  // Activas: una vez por combate.
  {
    id: 'trago-largo',
    name: 'Levantamuertos',
    type: 'activa',
    effect: { kind: 'heal', percent: 40 },
  },
  {
    // Se llamo Zurriagazo hasta el motor 8: en Chile no se entendia. El id se queda.
    id: 'zurriagazo',
    name: 'Seguidilla',
    type: 'activa',
    // Motor 8: tres ataques seguidos. Era un golpe x2, la peor mana del catalogo.
    effect: { kind: 'flurry', attacks: 3 },
  },
  {
    // Se llamo Desjarrete hasta el motor 8: en Chile no se entendia. El id se queda.
    id: 'desjarrete',
    name: 'Zancadilla',
    type: 'activa',
    effect: { kind: 'disarm' },
  },
];

/**
 * Las mascotas pelean por ti, pero te cuestan resistencia (COMBATE.md §4.8):
 * eres mas fragil a cambio de tener otro cuerpo en la pelea.
 */
export const PETS: readonly Pet[] = [
  {
    id: 'chucho',
    name: 'Chucho',
    hp: 26,
    damage: 5,
    accuracyBonus: 6,
    agility: 5,
    speed: 7,
    enduranceCost: 2,
  },
  {
    id: 'mastin',
    name: 'Mastín',
    hp: 46,
    damage: 9,
    accuracyBonus: 2,
    agility: 2,
    speed: 3,
    enduranceCost: 3,
  },
  {
    id: 'jabali',
    name: 'Jabalí',
    hp: 72,
    damage: 17,
    accuracyBonus: -2,
    agility: 0,
    speed: 0,
    enduranceCost: 6,
  },
];

const byId = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> =>
  new Map(items.map((item) => [item.id, item]));

const WEAPONS_BY_ID = byId([FISTS, ...WEAPONS, ARMA_CAMPEON]);
const SKILLS_BY_ID = byId(SKILLS);
const PETS_BY_ID = byId(PETS);

function required<T>(map: ReadonlyMap<string, T>, id: string, what: string): T {
  const item = map.get(id);
  if (item === undefined) throw new Error(`${what} desconocida: ${id}`);
  return item;
}

export const getWeapon = (id: string): Weapon => required(WEAPONS_BY_ID, id, 'Arma');
export const getSkill = (id: string): Skill => required(SKILLS_BY_ID, id, 'Habilidad');
export const getPet = (id: string): Pet => required(PETS_BY_ID, id, 'Mascota');

/**
 * La arrojadiza es municion: atacar es lanzarla, gasta `stock` y no se rompe por
 * impacto. Cualquier otra arma es de pelea, y cada cuanto se lanza lo dice su
 * `throwWeight` (todas desde el motor 9; antes, solo la Hachuela).
 * `catalog.test.ts` fija que `stock` cuadra con la categoria.
 */
export const soloSeLanza = (weapon: Weapon): boolean => weapon.category === 'arrojadiza';
