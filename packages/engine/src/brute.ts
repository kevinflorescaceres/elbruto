/** Creacion de luchadores y progresion. Todo puro y derivado del nombre (PLAN.md §6). */
import { ARMA_CAMPEON, FISTS, getWeapon, PETS, SKILLS, WEAPONS } from './catalog.js';
import { hashString, mulberry32, pick, randInt, weightedPick, type Rng } from './prng.js';
import type {
  AparienciaElegida,
  Appearance,
  Brute,
  Gender,
  LevelUpOption,
  ManejoArmas,
  Stat,
  Weapon,
  WeaponCategory,
} from './types.js';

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

/** El valor mas alto de cada campo; todos empiezan en 0. */
export const RANGOS_APARIENCIA: Readonly<Record<keyof AparienciaElegida, number>> = {
  body: 2,
  head: 3,
  hair: 5,
  // Nueve pieles (eran cinco hasta el 2026-12-06). Ampliar un rango no mueve
  // nada: `randInt` gasta un solo numero sea cual sea. Solo cambia la piel de
  // los nombres aun no creados; los guardados conservan la suya.
  skinColor: 8,
  hairColor: 5,
  clothColor: 7,
  ...RANGOS_POR_SEMILLA,
};

export type CampoPorSemilla = keyof typeof RANGOS_POR_SEMILLA;

export const campoDeApariencia = (slug: string, campo: CampoPorSemilla): number =>
  appearanceField(slug, campo, RANGOS_POR_SEMILLA[campo]);

export const clothColor2For = (slug: string): number => campoDeApariencia(slug, 'clothColor2');

/** Vida que da cada punto de aguante: 5 a nivel 1, 6,2 al 10, 6,6 al 20, y se aplana sin llegar a 7,5. */
export const vidaPorAguante = (level: number): number => 7.5 - 25 / (level + 9);

/**
 * Vida maxima (COMBATE.md §4.1). El termino por nivel sube la vida en paralelo al dano y algo
 * mas (motor 9): las peleas se alargan al subir, para que se usen varias armas. Cada punto de
 * aguante vale mas a mas nivel: con 5 fijos se quedaba en la mitad de lo que daban los demas.
 *
 * Una curva y no tramos, para que ningun nivel de un salto. Sin potencias: `Math.pow` puede
 * variar entre navegadores, y la web ensena la misma cifra que calcula el servidor.
 */
export const maxHpFor = (endurance: number, level: number): number =>
  Math.floor(50 + endurance * vidaPorAguante(level) + level * (4 + 0.03 * level));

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
    body: randInt(rng, 0, RANGOS_APARIENCIA.body),
    head: randInt(rng, 0, RANGOS_APARIENCIA.head),
    hair: randInt(rng, 0, RANGOS_APARIENCIA.hair),
    skinColor: randInt(rng, 0, RANGOS_APARIENCIA.skinColor),
    hairColor: randInt(rng, 0, RANGOS_APARIENCIA.hairColor),
    clothColor: randInt(rng, 0, RANGOS_APARIENCIA.clothColor),
    ...porSemilla(slug),
  };
}

function porSemilla(slug: string): Record<CampoPorSemilla, number> {
  return {
    clothColor2: campoDeApariencia(slug, 'clothColor2'),
    brow: campoDeApariencia(slug, 'brow'),
    mouth: campoDeApariencia(slug, 'mouth'),
    beard: campoDeApariencia(slug, 'beard'),
    mark: campoDeApariencia(slug, 'mark'),
    outfit: campoDeApariencia(slug, 'outfit'),
  };
}

/**
 * La apariencia con todos los campos: a un peleon de antes se le ponen los que el arte
 * ya le pinta. Para guardarla entera cuando el slug va a cambiar.
 */
export const aparienciaCompleta = (appearance: Appearance, slug: string): Required<Appearance> => ({
  ...porSemilla(slug),
  gender: 'male',
  ...appearance,
});

function comprobarElegida(elegida: AparienciaElegida): void {
  for (const campo of Object.keys(RANGOS_APARIENCIA) as (keyof AparienciaElegida)[]) {
    const valor = elegida[campo];
    if (!Number.isInteger(valor) || valor < 0 || valor > RANGOS_APARIENCIA[campo])
      throw new Error(`Apariencia no valida: ${campo}`);
  }
}

/** Desarmar no sirve de nada a nivel 1, donde nadie tiene arma. */
const STARTER_SKILLS = SKILLS.filter((s) => s.effect.kind !== 'disarm');

/** Sexo de un bot, derivado de su slug: mitad y mitad, sin tocar el PRNG del peleon. */
export function botGender(slug: string): Gender {
  return hashString(`bot:gender:${slug}`) % 2 === 0 ? 'male' : 'female';
}

/**
 * Un luchador nuevo: nivel 1, una mejora al azar y los punos. El sexo es 'male'
 * por defecto y siempre se guarda explicito en la apariencia. La cara sale del nombre
 * salvo que se elija; se tira igual, para que las cifras y la maña no cambien.
 */
export function createBrute(
  name: string,
  gender: Gender = 'male',
  elegida?: AparienciaElegida,
): Brute {
  const slug = slugify(name);
  if (slug.length === 0) throw new Error('El nombre no produce un slug valido');

  if (elegida !== undefined) comprobarElegida(elegida);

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
    appearance: { ...rollAppearance(rng, slug), ...elegida, gender },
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

/** Lo que gana por cada mana que deja: lo mismo que habria ganado eligiendo puntos al subir. */
const PUNTOS_POR_MANA_DEJADA = 3;

/**
 * La eleccion unica de quien tenia mas manas de las que caben al salir el motor 9: se queda
 * con las que elige y cada punto va a su cifra mas baja. Las demas se van: apagadas, se
 * prenderian al nivel 25 con sus puntos ya cobrados. Nulo si no elige justo las que caben.
 */
export function dejarManas(brute: Brute, quedan: readonly string[]): Brute | null {
  const skills = brute.skills.filter((id) => quedan.includes(id));
  const cupo = cupoDeManas(brute.level);
  if (skills.length !== cupo || quedan.length !== cupo) return null;

  const cifras = ['endurance', 'strength', 'agility', 'speed'] as const;
  const { manejo, ...resto } = brute;
  const next: Brute = { ...resto, skills };
  for (let i = (brute.skills.length - cupo) * PUNTOS_POR_MANA_DEJADA; i > 0; i--) {
    next[cifras.reduce((menor, c) => (next[c] < next[menor] ? c : menor))] += 1;
  }
  if (manejo === undefined) return next;
  // Las elegidas van todas prendidas.
  const { apagadas: _, ...armas } = manejo;
  return { ...next, manejo: armas };
}

/**
 * Los puntos que trae la siguiente arma: uno las dos primeras, dos desde la tercera (motor 9).
 * Van juntos a la estadistica que elija su dueno. Sin ellos, cada arma costaba 3 puntos enteros
 * y quien cogia armas perdia siempre: solo se empuna una a la vez.
 */
export const puntosDeArma = ({ weapons }: Pick<Brute, 'weapons'>): 1 | 2 =>
  weapons.length >= 2 ? 2 : 1;

/** Suma los puntos de un arma que ya lleva (la sorpresa del nivel 3) a la que elija su dueno. */
export function puntuarArma(brute: Brute, id: string, punto: Stat): Brute {
  const otras = brute.weapons.filter((w) => w !== id);
  return { ...brute, [punto]: brute[punto] + puntosDeArma({ weapons: otras }) };
}

/** A que nivel toca un arma por sorpresa, y a cual se elige una de dos (motor 9). */
export const NIVEL_ARMA_SORPRESA = 3;
export const NIVEL_ARMA_A_ELEGIR = 5;

/**
 * Armas de mano que le tocan a este nivel, cada una de una clase distinta. Primero la clase
 * y luego el arma: si no, saldrian mas las clases con mas armas. Evita las clases que ya
 * tiene mientras quede otra.
 */
function armasQueTocan(
  { slug, level, weapons }: Brute,
  clases: readonly WeaponCategory[],
  cuantas: number,
): string[] {
  const rng = mulberry32(hashString(`${slug}:arma:${level}`));
  const suyas = new Set(weapons.map((id) => getWeapon(id).category));
  const salen: Weapon[] = [];
  while (salen.length < cuantas) {
    const libres = WEAPONS.filter(
      (w) =>
        clases.includes(w.category) &&
        !weapons.includes(w.id) &&
        !salen.some((s) => s.category === w.category),
    );
    const nuevas = libres.filter((w) => !suyas.has(w.category));
    const entre = nuevas.length > 0 ? nuevas : libres;
    if (entre.length === 0) break;
    const clase = pick(rng, [...new Set(entre.map((w) => w.category))]);
    salen.push(
      pick(
        rng,
        entre.filter((w) => w.category === clase),
      ),
    );
  }
  return salen.map((w) => w.id);
}

/** El arma que recibe al llegar a nivel 3. Sin pesadas: a ese nivel ganaban el 56%. */
export function armaSorpresa(brute: Brute): string | null {
  if (brute.level !== NIVEL_ARMA_SORPRESA) return null;
  return armasQueTocan(brute, ['rapida', 'media', 'larga'], 1)[0] ?? null;
}

/** Las dos entre las que elige al llegar a nivel 5. */
export function armasAElegir(brute: Brute): [string, string] | null {
  if (brute.level !== NIVEL_ARMA_A_ELEGIR) return null;
  const [a, b] = armasQueTocan(brute, ['rapida', 'media', 'larga', 'pesada'], 2);
  return a === undefined || b === undefined ? null : [a, b];
}

/** Quien crece sin jugador (bots y medidas) recibe la de este nivel; de las dos, la primera. */
export function entregarArma(brute: Brute, punto: Stat): Brute {
  const id = armaSorpresa(brute) ?? armasAElegir(brute)?.[0];
  return id === undefined ? brute : applyLevelUpOption(brute, { type: 'weapon', id }, punto);
}

function rollOption(rng: Rng, brute: Brute, reservadas: readonly string[]): LevelUpOption {
  const freeWeapons = WEAPONS.filter(
    (w) => !brute.weapons.includes(w.id) && !reservadas.includes(w.id),
  );
  // Las reservadas son dos entre las que se queda una: cuentan como un arma mas.
  const armas = brute.weapons.length + (reservadas.length > 0 ? 1 : 0);
  const freeSkills = SKILLS.filter((s) => !brute.skills.includes(s.id));
  const freePets = PETS.filter((p) => !brute.pets.includes(p.id) && puedePagar(brute, p.id));

  // Los pesos de PLAN.md §6. Una categoria agotada pasa a 0 y el resto se reparte solo.
  return weightedPick<LevelUpOption>(rng, [
    {
      value:
        freeWeapons.length > 0
          ? { type: 'weapon', id: pick(rng, freeWeapons).id }
          : rollStatOption(rng),
      // Desde la tercera salen la mitad: aunque cada una sea justa, quien las coge todas
      // gasta en armas niveles que otros gastan en puntos o manas.
      weight: freeWeapons.length === 0 ? 0 : armas < 3 ? 35 : 17,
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
 * `reservadas`: las armas que ya salen a elegir en ese nivel (`armasAElegir`).
 */
export function rollLevelUpOptions(
  brute: Brute,
  reservadas: readonly string[] = [],
): [LevelUpOption, LevelUpOption] {
  const rng = mulberry32(hashString(`${brute.slug}:lvl:${brute.level}`));
  // Siempre una de estadistica (COMBATE.md §2): asi nunca te obligan a llevarte
  // un arma o un bicho que no quieres.
  const first = rollStatOption(rng);

  let second = rollOption(rng, brute, reservadas);
  for (let i = 0; i < 20 && optionKey(second) === optionKey(first); i++) {
    second = rollOption(rng, brute, reservadas);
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

/** Lo que hace quien no ha tocado nada (motor 9). */
export const MANEJO_INICIAL = { partida: 'azar', rotacion: 'aveces', punos: false } as const;

/**
 * El primero de ayer cuando lo atacan: su copia con la Defensora encima y en la mano desde el
 * principio. Lo demas (cuanto rota, lo que deja en casa) sigue como lo tenga su dueno.
 */
export const conArmaDeCampeon = (brute: Brute): Brute => ({
  ...brute,
  weapons: [...brute.weapons, ARMA_CAMPEON.id],
  manejo: { enCasa: [], ...brute.manejo, partida: ARMA_CAMPEON.id },
});

/** Entre que puede elegir en el combate: las que lleva y, si los activo, los punos. */
export function piezasDelCombate(brute: Pick<Brute, 'weapons' | 'manejo'>): string[] {
  const armas = armasQueLleva(brute);
  return brute.manejo?.punos === true ? [...armas, FISTS.id] : armas;
}

/**
 * El ajuste, sin armas ni manas que no tiene ni repetidas. Empezar con algo que no lleva es
 * empezar con la mejor, como hace el combate. Las manas que no caben quedan apagadas a la vista: si no, al apagar
 * otra se prenderia sola una que el dueno no eligio.
 */
export function normalizarManejo(
  { weapons, skills, level }: Pick<Brute, 'weapons' | 'skills' | 'level'>,
  manejo: ManejoArmas,
): ManejoArmas {
  const { enCasa, apagadas, ...resto } = manejo;
  const { partida = MANEJO_INICIAL.partida } = resto;
  const vale = ['mejor', 'azar', ...piezasDelCombate({ weapons, manejo })].includes(partida);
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

/**
 * Aplica una mejora. Devuelve un luchador nuevo, no muta el original. `punto`: la estadistica
 * que sube el arma, si la mejora es un arma. Sin ella falla: un arma sin sus puntos es otra
 * eleccion, y las medidas saldrian mal sin avisar.
 */
export function applyLevelUpOption(brute: Brute, option: LevelUpOption, punto?: Stat): Brute {
  switch (option.type) {
    case 'weapon':
      if (punto === undefined) throw new Error('Falta la estadistica que sube el arma');
      return puntuarArma({ ...brute, weapons: [...brute.weapons, option.id] }, option.id, punto);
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
 *
 * `arma`: la que recibe por sorpresa en ese nivel. El peleon devuelto ya la lleva, sin sus
 * puntos: donde van lo elige su dueno con la mejora (`puntuarArma`).
 */
export function addXp(
  brute: Brute,
  amount: number,
): { brute: Brute; levelsGained: number; arma: string | null } {
  const next = { ...brute, xp: brute.xp + amount };
  if (next.xp < xpForLevel(next.level)) return { brute: next, levelsGained: 0, arma: null };
  const subido = { ...next, xp: next.xp - xpForLevel(next.level), level: next.level + 1 };
  const arma = armaSorpresa(subido);
  return {
    brute: arma === null ? subido : { ...subido, weapons: [...subido.weapons, arma] },
    levelsGained: 1,
    arma,
  };
}

/** Aplica la mejora con los puntos del arma, si lo es, donde caigan. */
export const aplicarAlAzar = (brute: Brute, option: LevelUpOption, rng: Rng): Brute =>
  applyLevelUpOption(brute, option, pick(rng, STATS));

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
    next = aplicarAlAzar(next, sobra ? options[0] : elegida, rng);
    next = entregarArma({ ...next, level: next.level + 1 }, pick(rng, STATS));
  }
  return next;
}
