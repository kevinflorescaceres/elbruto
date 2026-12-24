/** Creacion de luchadores y progresion. Todo puro y derivado del nombre (PLAN.md §6). */
import { FISTS, getWeapon, PUNTO_DE_ARMA, PETS, SKILLS, WEAPONS } from './catalog.js';
import { hashString, mulberry32, pick, randInt, weightedPick, type Rng } from './prng.js';
import type { Appearance, Brute, Gender, LevelUpOption, ManejoArmas, Stat } from './types.js';

export const STATS: readonly Stat[] = ['endurance', 'strength', 'agility', 'speed'];

const MIN_STAT = 2;
const STARTING_POINTS = 12;

/** Nombre -> slug canonico. Es la identidad del luchador y la base de su semilla. */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const bruteSeed = (slug: string): number => hashString(slug);

/**
 * Semilla propia de un campo de apariencia (ARTE-Y-TOKENS.md §1.3).
 *
 * El PRNG secuencial es fragil: meter una tirada antes de otra le cambia la cara
 * a todos los peleones existentes. Con una semilla por campo, anadir un campo
 * manana no toca ninguno de los que ya hay. Nunca mas.
 */
export const fieldSeed = (slug: string, campo: string): number => hashString(`${slug}:${campo}`);

/** Valor de un campo de apariencia en [0, max], derivado solo de su semilla. */
export const appearanceField = (slug: string, campo: string, max: number): number =>
  randInt(mulberry32(fieldSeed(slug, campo)), 0, max);

/**
 * Campos de apariencia que no salen del PRNG secuencial. Cada uno con su
 * semilla, asi que anadir el siguiente no toca a ninguno de estos.
 *
 * Los usan por igual el motor al crear y el arte al pintar: un peleon creado
 * antes de que existiera un campo lo obtiene calculado desde su propio slug.
 */
export const RANGOS_POR_SEMILLA = {
  clothColor2: 7,
  brow: 3,
  mouth: 3,
  beard: 5,
  mark: 5,
  outfit: 5,
} as const;

export type CampoPorSemilla = keyof typeof RANGOS_POR_SEMILLA;

export const campoDeApariencia = (slug: string, campo: CampoPorSemilla): number =>
  appearanceField(slug, campo, RANGOS_POR_SEMILLA[campo]);

/** El atuendo de antes de que hubiera atuendos: el jubón (el 0 del arte). */
export const OUTFIT_DE_SIEMPRE = 0;

/**
 * Un peleon creado antes de los atuendos no tiene el campo guardado y el arte
 * le pone el que sale de su slug. Si ese no es el jubón, su dueno puede elegir,
 * una sola vez, entre estrenarlo o seguir como estaba. Al elegir se guarda el
 * campo, y con el guardado ya no hay nada pendiente.
 */
export function outfitPending(appearance: Appearance, slug: string): boolean {
  return appearance.outfit === undefined && campoDeApariencia(slug, 'outfit') !== OUTFIT_DE_SIEMPRE;
}

/** La apariencia con el atuendo elegido ya guardado. Solo vale si estaba pendiente. */
export function chooseOutfit(
  appearance: Appearance,
  slug: string,
  keep: 'old' | 'new',
): Appearance {
  if (!outfitPending(appearance, slug)) throw new Error('Este peleon no tiene atuendo que elegir');
  const outfit = keep === 'old' ? OUTFIT_DE_SIEMPRE : campoDeApariencia(slug, 'outfit');
  return { ...appearance, outfit };
}

export const clothColor2For = (slug: string): number => campoDeApariencia(slug, 'clothColor2');

/**
 * Vida maxima (COMBATE.md §4.1). El termino por nivel sube la vida en paralelo
 * al dano, para que los combates no se acorten al subir de nivel. Base 40 y 5
 * por aguante (motor 8; era 30 + 6): a nivel 1 un punto de aguante valia el
 * triple que uno de agilidad. Las dos rectas se cruzan en aguante 10, asi que
 * arriba cambia poco. Con 2 o 2,5 por nivel los combates se quedaban cortos
 * desde el nivel 10 (`duracionObjetivo`). Desde el 11, 5 mas por nivel (motor 9): las
 * peleas deben alargarse al subir, y en una larga hacen falta varias armas.
 */
export const maxHpFor = (endurance: number, level: number): number =>
  Math.floor(40 + endurance * 5 + level * 3 + Math.max(0, level - 10) * 5);

/**
 * XP para pasar de `level` al siguiente, por tramos. El primero sale en dos o tres
 * peleas, para que la primera mejora llegue pronto; con 15 en el segundo, el
 * primer dia solo llega al nivel 3 quien gana bastante (con 10 llegaban todos,
 * tambien quien pierde todas). Del 3 al 5 es plano y desde ahi crece de 2 en 2,
 * a medio camino entre 5N, que a nivel 20 pedia casi 4 meses de juego, y
 * LaBrute. Nunca puede costar menos que el nivel anterior.
 */
export function xpForLevel(level: number): number {
  if (level <= 1) return 5;
  if (level === 2) return 15;
  if (level <= 5) return 20;
  if (level <= 9) return 2 * level + 10;
  return 2 * level + 9;
}

/**
 * XP de mas por la pelea gratis contra el rival del dia: 1 si se pierde, nada si se gana.
 * Es la ayuda de quien pierde mucho, que no depende de a quien elige atacar (ganarle ya
 * tiene su marca en la tabla del dia).
 */
export function xpExtraRivalDelDia(gano: boolean, rivalDelDia: boolean): number {
  return rivalDelDia && !gano ? 1 : 0;
}

/**
 * XP de quien ataca. Ganar da 3 contra uno de tu nivel, uno mas por cada nivel que
 * te saque el rival y uno menos si va por detras: 2 contra -1, 4 contra +1 y 5 contra
 * los gigantes (+2 y +3). Perder da 2, y 1 contra uno de menos nivel. Con 2 y 1 fijos,
 * atacar al de -1 rendia mas que a nadie y los jugadores lo hacian a proposito; ahora
 * ganarle da lo mismo que perder contra uno de tu nivel.
 */
export function xpPorPelea(miNivel: number, nivelRival: number, gano: boolean): number {
  const diferencia = nivelRival - miNivel;
  if (!gano) return diferencia < 0 ? 1 : 2;
  return Math.min(5, Math.max(2, 3 + diferencia));
}

function rollStats(rng: Rng): Record<Stat, number> {
  const stats: Record<Stat, number> = {
    endurance: MIN_STAT,
    strength: MIN_STAT,
    agility: MIN_STAT,
    speed: MIN_STAT,
  };
  for (let i = 0; i < STARTING_POINTS - MIN_STAT * STATS.length; i++) {
    stats[pick(rng, STATS)] += 1;
  }
  return stats;
}

/**
 * Los seis primeros campos salen del PRNG secuencial, en este orden exacto: son
 * los que ya tienen peleones creados y no se pueden mover. Lo nuevo entra por
 * semilla de campo, que no consume del secuencial y por tanto no desplaza nada.
 */
function rollAppearance(rng: Rng, slug: string): Appearance {
  return {
    body: randInt(rng, 0, 2),
    head: randInt(rng, 0, 3),
    hair: randInt(rng, 0, 5),
    // Nueve pieles (eran cinco hasta el 2026-12-06). Ampliar el rango no mueve
    // nada: `randInt` gasta un solo numero sea cual sea. Solo cambia la piel de
    // los nombres aun no creados; los guardados conservan la suya.
    skinColor: randInt(rng, 0, 8),
    hairColor: randInt(rng, 0, 5),
    clothColor: randInt(rng, 0, 7),
    clothColor2: campoDeApariencia(slug, 'clothColor2'),
    brow: campoDeApariencia(slug, 'brow'),
    mouth: campoDeApariencia(slug, 'mouth'),
    beard: campoDeApariencia(slug, 'beard'),
    mark: campoDeApariencia(slug, 'mark'),
    outfit: campoDeApariencia(slug, 'outfit'),
  };
}

/** Desarmar no sirve de nada a nivel 1, donde nadie tiene arma. */
const STARTER_SKILLS = SKILLS.filter((s) => s.effect.kind !== 'disarm');

/** Sexo de un bot, derivado de su slug: mitad y mitad, sin tocar el PRNG del peleon. */
export function botGender(slug: string): Gender {
  return hashString(`bot:gender:${slug}`) % 2 === 0 ? 'male' : 'female';
}

/**
 * Un luchador nuevo: nivel 1, una mejora al azar y los punos. El sexo es 'male'
 * por defecto y siempre se guarda explicito en la apariencia.
 */
export function createBrute(name: string, gender: Gender = 'male'): Brute {
  const slug = slugify(name);
  if (slug.length === 0) throw new Error('El nombre no produce un slug valido');

  const rng = mulberry32(bruteSeed(slug));
  const stats = rollStats(rng);

  const brute: Brute = {
    name,
    slug,
    level: 1,
    xp: 0,
    ...stats,
    weapons: [],
    skills: [],
    pets: [],
    appearance: { ...rollAppearance(rng, slug), gender },
  };

  // Una mania inicial. Ni arma ni mascota: a nivel 1 se pelea a mano limpia,
  // y las armas llegan al subir de nivel.
  return applyLevelUpOption(brute, { type: 'skill', id: pick(rng, STARTER_SKILLS).id });
}

/** Clave estable de una opcion: sirve para no ofrecer dos veces lo mismo. */
export function optionKey(option: LevelUpOption): string {
  if (option.type === 'stat') {
    const gains = STATS.filter((s) => option.gains[s] !== undefined)
      .map((s) => `${s}+${option.gains[s] ?? 0}`)
      .join(',');
    return `stat:${gains}`;
  }
  return `${option.type}:${option.id}`;
}

function rollStatOption(rng: Rng): LevelUpOption {
  if (randInt(rng, 1, 2) === 1) {
    return { type: 'stat', gains: { [pick(rng, STATS)]: 3 } };
  }
  const first = pick(rng, STATS);
  const second = pick(
    rng,
    STATS.filter((s) => s !== first),
  );
  return { type: 'stat', gains: { [first]: 2, [second]: 1 } };
}

/**
 * Si el peleon puede pagar entero el aguante que pide este bicho, contando lo que
 * ya le cuestan los suyos. Un bicho que no se puede pagar no se ofrece: con el
 * aguante topado en 0, el que no llegaba se lo llevaba mas barato.
 */
export function puedePagar(brute: Brute, petId: string): boolean {
  const libre =
    brute.endurance -
    PETS.filter((p) => brute.pets.includes(p.id)).reduce((s, p) => s + p.enduranceCost, 0);
  return (PETS.find((p) => p.id === petId)?.enduranceCost ?? Infinity) <= libre;
}

/**
 * Cuantas manas pueden ir prendidas segun el nivel (motor 9): 3, 4 desde el 25 y 5 desde el
 * 50. Sueltas son justas, pero se acumulan, y quien las cogia todas ganaba el 78% a nivel 30.
 * Tener, se tienen todas las que salgan: el dueno elige cuales lleva.
 */
export function cupoDeManas(level: number): number {
  if (level >= 50) return 5;
  if (level >= 25) return 4;
  return 3;
}

/**
 * Las manas que lleva prendidas: las que no apago, por orden, hasta llenar el cupo. Asi una
 * nueva entra sola si hay hueco, y si no, se queda apagada sin quitarle el sitio a otra.
 */
export function manasActivas({
  skills,
  level,
  manejo,
}: Pick<Brute, 'skills' | 'level' | 'manejo'>): string[] {
  return skills.filter((id) => !manejo?.apagadas?.includes(id)).slice(0, cupoDeManas(level));
}

/** Si una mana nueva le cabria prendida, sin contar cuales apago. */
export const cabeOtraMana = ({ skills, level }: Pick<Brute, 'skills' | 'level'>): boolean =>
  skills.length < cupoDeManas(level);

function rollOption(rng: Rng, brute: Brute): LevelUpOption {
  const freeWeapons = WEAPONS.filter((w) => !brute.weapons.includes(w.id));
  const freeSkills = SKILLS.filter((s) => !brute.skills.includes(s.id));
  const freePets = PETS.filter((p) => !brute.pets.includes(p.id) && puedePagar(brute, p.id));

  // Los pesos de PLAN.md §6. Una categoria agotada pasa a 0 y el resto se reparte solo.
  return weightedPick<LevelUpOption>(rng, [
    {
      value:
        freeWeapons.length > 0
          ? { type: 'weapon', id: pick(rng, freeWeapons).id }
          : rollStatOption(rng),
      // El arma N-esima casi no aporta: solo se empuna una. Pasado el tercer
      // arma el peso baja para que la eleccion siga significando algo (`pnpm balance`).
      weight: freeWeapons.length === 0 ? 0 : brute.weapons.length < 3 ? 35 : 10,
    },
    {
      value:
        freeSkills.length > 0
          ? { type: 'skill', id: pick(rng, freeSkills).id }
          : rollStatOption(rng),
      // Sin hueco siguen saliendo, la mitad: tiene que poder llegar la que se espera. Cuenta
      // las que tiene y no las prendidas, o apagando una se volverian a tirar las opciones.
      weight: freeSkills.length === 0 ? 0 : cabeOtraMana(brute) ? 35 : 17,
    },
    {
      value:
        freePets.length > 0 ? { type: 'pet', id: pick(rng, freePets).id } : rollStatOption(rng),
      weight: freePets.length > 0 ? 10 : 0,
    },
    { value: rollStatOption(rng), weight: 20 },
  ]);
}

/**
 * Las 2 opciones del nivel `brute.level`. Determinista: mismo luchador y mismo
 * nivel dan siempre las mismas opciones, asi el servidor puede regenerarlas.
 */
export function rollLevelUpOptions(brute: Brute): [LevelUpOption, LevelUpOption] {
  const rng = mulberry32(hashString(`${brute.slug}:lvl:${brute.level}`));
  // Siempre una de estadistica (COMBATE.md §2): asi nunca te obligan a llevarte
  // un arma o un bicho que no quieres.
  const first = rollStatOption(rng);

  let second = rollOption(rng, brute);
  for (let i = 0; i < 20 && optionKey(second) === optionKey(first); i++) {
    second = rollOption(rng, brute);
  }
  if (optionKey(second) === optionKey(first)) {
    second = { type: 'stat', gains: { endurance: 2 } };
    if (optionKey(second) === optionKey(first)) second = { type: 'stat', gains: { strength: 2 } };
  }

  return [first, second];
}

/** Las armas que lleva al combate: todas menos las que se quedan en casa. */
export function armasQueLleva({ weapons, manejo }: Pick<Brute, 'weapons' | 'manejo'>): string[] {
  return manejo === undefined ? weapons : weapons.filter((id) => !manejo.enCasa.includes(id));
}

/** Con que puede empezar aparte de un arma suya. */
const PARTIDAS: readonly string[] = ['mejor', 'azar', FISTS.id];

/**
 * El ajuste, sin armas ni manas que no tiene ni repetidas. Empezar con un arma ajena es
 * empezar con la mejor. Las manas que no caben quedan apagadas a la vista: si no, al apagar
 * otra se prenderia sola una que el dueno no eligio.
 */
export function normalizarManejo(
  { weapons, skills, level }: Pick<Brute, 'weapons' | 'skills' | 'level'>,
  { enCasa, apagadas, ...resto }: ManejoArmas,
): ManejoArmas {
  const { partida } = resto;
  const vale = partida === undefined || PARTIDAS.includes(partida) || weapons.includes(partida);
  const activas = manasActivas({
    skills,
    level,
    manejo: { enCasa, ...(apagadas === undefined ? {} : { apagadas }) },
  });
  return {
    ...resto,
    ...(vale ? {} : { partida: 'mejor' }),
    ...(apagadas === undefined ? {} : { apagadas: skills.filter((id) => !activas.includes(id)) }),
    enCasa: weapons.filter((id) => enCasa.includes(id)),
  };
}

/** Aplica una mejora. Devuelve un luchador nuevo, no muta el original. */
export function applyLevelUpOption(brute: Brute, option: LevelUpOption): Brute {
  switch (option.type) {
    case 'weapon': {
      const punto = PUNTO_DE_ARMA[getWeapon(option.id).category];
      return { ...brute, weapons: [...brute.weapons, option.id], [punto]: brute[punto] + 1 };
    }
    case 'skill':
      return { ...brute, skills: [...brute.skills, option.id] };
    case 'pet':
      return { ...brute, pets: [...brute.pets, option.id] };
    case 'stat': {
      const next = { ...brute };
      for (const stat of STATS) next[stat] += option.gains[stat] ?? 0;
      return next;
    }
  }
}

/**
 * Suma XP y sube de nivel si llega. Como mucho un nivel por llamada: cada nivel
 * trae su mejora y solo cabe una pendiente. Lo que sobre queda guardado y sube
 * el siguiente nivel en la proxima pelea. Asi un cambio de `xpForLevel` que
 * deje a alguien con XP de sobra no le hace saltarse mejoras.
 */
export function addXp(brute: Brute, amount: number): { brute: Brute; levelsGained: number } {
  const next = { ...brute, xp: brute.xp + amount };
  if (next.xp < xpForLevel(next.level)) return { brute: next, levelsGained: 0 };
  return {
    brute: { ...next, xp: next.xp - xpForLevel(next.level), level: next.level + 1 },
    levelsGained: 1,
  };
}

/**
 * Sube al luchador hasta `targetLevel` eligiendo una de las 2 opciones con `rng`.
 * Lo usan el script de balance y (Fase 2) el seed de bots. Una mana que no le cabria
 * prendida no la coge: seria tirar el nivel, y nadie le va a apagar otra.
 */
export function growTo(brute: Brute, targetLevel: number, rng: Rng): Brute {
  let next = brute;
  while (next.level < targetLevel) {
    const options = rollLevelUpOptions(next);
    const elegida = options[randInt(rng, 0, 1)] ?? options[0];
    const sobra = elegida.type === 'skill' && !cabeOtraMana(next);
    next = applyLevelUpOption(next, sobra ? options[0] : elegida);
    next = { ...next, level: next.level + 1 };
  }
  return next;
}
