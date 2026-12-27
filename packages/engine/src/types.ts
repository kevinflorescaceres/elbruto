/** Tipos del motor. Fuente de verdad: `packages/shared` construye los esquemas Zod encima. */

export type Stat = 'endurance' | 'strength' | 'agility' | 'speed';

export type WeaponCategory = 'rapida' | 'media' | 'larga' | 'pesada' | 'arrojadiza';

export interface Weapon {
  id: string;
  name: string;
  category: WeaponCategory;
  damage: number;
  /** Cuesta esquivarla: se resta de la probabilidad de esquiva (COMBATE.md §4.6). */
  accuracyBonus: number;
  /** Tiempo entre acciones antes de aplicar velocidad (COMBATE.md §4.3). */
  interval: number;
  /** Probabilidad base de encadenar otro impacto (COMBATE.md §4.2). */
  comboRate: number;
  /** Porcentaje de la fuerza que se suma al dano. */
  strengthScale: number;
  /** 1 cuerpo a cuerpo, 4 muy larga. Solo afecta a la animacion. */
  reach: number;
  /**
   * Peso de la accion "lanzar" en el sorteo de cada turno, frente a 60 de
   * atacar (COMBATE.md §4.7). 0 es que no se lanza nunca. En una arrojadiza
   * atacar ya es lanzarla: su peso solo hace que la lance algo mas a menudo.
   */
  throwWeight: number;
  /** Tiros por combate de una arrojadiza; null en las de mano. */
  stock: number | null;
  /** Probabilidad (0-100) de romperse en cada impacto que conecta. */
  breakChance: number;
}

export type SkillEffect =
  /** Una vez por combate, el golpe que lo tumbaria lo deja con 1 de vida. */
  | { kind: 'lastStand' }
  /** Al bajar del `below`% de vida, suma `speed` de ritmo el resto del combate. */
  | { kind: 'secondWind'; below: number; speed: number }
  /** Tras esquivar, su siguiente ataque no se esquiva y suma `combo` al de encadenar. */
  | { kind: 'afterDodge'; combo: number }
  /** El primer ataque del combate pega `multiplier` veces mas; si no entra, se pierde. */
  | { kind: 'firstBlow'; multiplier: number }
  /** Porcentaje que quita a cada impacto recibido, salvo de armas pesadas (motor 8; antes, puntos fijos). */
  | { kind: 'armor'; amount: number }
  | { kind: 'block'; chance: number }
  | { kind: 'counter'; chance: number }
  | { kind: 'heal'; percent: number }
  /** Una vez por combate, `attacks` ataques seguidos (motor 8; antes, un golpe x2). */
  | { kind: 'flurry'; attacks: number }
  | { kind: 'disarm' };

export interface Skill {
  id: string;
  name: string;
  /** pasiva: se aplica al construir el combatiente. activa: se usa una vez por combate. */
  type: 'pasiva' | 'activa';
  effect: SkillEffect;
}

export interface Pet {
  id: string;
  name: string;
  hp: number;
  damage: number;
  accuracyBonus: number;
  agility: number;
  /**
   * Ritmo, como el de un peleon: acelera su mordisco (`MORDISCO_INTERVALO`) y da
   * su combo. Hasta el motor 8 cada bicho traia su intervalo y no tenia ritmo.
   */
  speed: number;
  /** Lo que le cuesta al dueno en resistencia (COMBATE.md §4.8). */
  enduranceCost: number;
}

export type Gender = 'male' | 'female';

/** Variantes de dibujo derivadas del nombre. Las consume el arte (Fase 5). */
export interface Appearance {
  body: number;
  head: number;
  hair: number;
  skinColor: number;
  hairColor: number;
  clothColor: number;
  /**
   * Color de la faja. Opcional a proposito: los peleones creados antes de que
   * existiera no lo tienen guardado, y el arte lo deriva del slug al pintarlos
   * (ARTE-Y-TOKENS.md §1.3). No se rellena la base a posteriori.
   */
  clothColor2?: number;
  /** Cejas, 0-3. Con la boca, es lo que mas cambia la cara. */
  brow?: number;
  /** Boca, 0-3. */
  mouth?: number;
  /** Barba, 0-5. El 0 es sin barba. */
  beard?: number;
  /** Marca, 0-5. Los tres primeros valores son vacios: la mitad no lleva. */
  mark?: number;
  /**
   * Atuendo, 0-5 (jubon, chaleco, tirantes, mandil, blusón, remiendos). Los
   * creados antes lo derivan del slug.
   */
  outfit?: number;
  /** Sexo. Ausente = hombre: los peleones creados antes de las luchadoras no lo tienen. */
  gender?: Gender;
}

/** La que elige el jugador: entera, porque no hay nombre del que sacar lo que falte. El sexo va aparte. */
export type AparienciaElegida = Required<Omit<Appearance, 'gender'>>;

/** Lo que decide el dueno sobre sus armas y sus manas. Sin el, se lleva todas las armas. */
export interface ManejoArmas {
  /** Las que no lleva al combate. Se guardan estas y no las otras: un arma nueva se lleva sola. */
  enCasa: string[];
  /** Con que empieza: una al azar (por defecto), la mejor, un arma concreta o a punos. */
  partida?: string;
  /** Cada cuanto cambia de arma teniendo una en la mano. Por defecto, a veces. */
  rotacion?: Rotacion;
  /** Los punos cuentan como un arma mas: entran en el sorteo y en la rotacion. */
  punos?: boolean;
  /** Las manas apagadas. Sin ellas, van prendidas las primeras que caben (`manasActivas`). */
  apagadas?: string[];
}

export type Rotacion = 'nunca' | 'aveces' | 'mucho';

export interface Brute {
  name: string;
  slug: string;
  level: number;
  xp: number;
  endurance: number;
  strength: number;
  agility: number;
  speed: number;
  weapons: string[];
  skills: string[];
  pets: string[];
  appearance: Appearance;
  /** Opcional: los snapshots de peleas anteriores no lo tienen. */
  manejo?: ManejoArmas;
}

export type LevelUpOption =
  | { type: 'weapon'; id: string }
  | { type: 'skill'; id: string }
  | { type: 'pet'; id: string }
  | { type: 'stat'; gains: Partial<Record<Stat, number>> };

export type Side = 'A' | 'B';

/** Combatiente vivo dentro de una simulacion. */
export interface Combatant {
  id: string;
  name: string;
  side: Side;
  isPet: boolean;
  hp: number;
  maxHp: number;
  strength: number;
  agility: number;
  speed: number;
  /** Armas disponibles todavia sin lanzar. */
  weapons: Weapon[];
  weapon: Weapon;
  /** Va a punos porque quiere (motor 9), no por haberse quedado sin arma. */
  aPunos: boolean;
  /** Ya tuvo su primer turno: en ese ni cambia ni lanza el arma con la que empieza. */
  estrenado: boolean;
  /** Lo que decidio su dueno, con los valores por defecto ya puestos. */
  manejo: Required<Omit<ManejoArmas, 'enCasa' | 'apagadas'>>;
  /** Tiros que le quedan a cada arrojadiza, por id. */
  municion: Record<string, number>;
  armor: number;
  block: number;
  counter: number;
  /** Habilidades activas sin gastar. */
  actives: Skill[];
  /** Las pasivas que se disparan en un momento del combate, con su estado. */
  pasivas: Pasivas;
  /** Momento de su proxima accion en la cola de iniciativa. */
  next: number;
}

/** Pasivas de disparo. Cada una se gasta o se arma durante el combate. */
export interface Pasivas {
  /** Cuero Curtido sin gastar. */
  aguanta: boolean;
  /** Resuello sin disparar: umbral de vida (%) y ritmo que suma. */
  resuello: { below: number; speed: number } | null;
  /** Pies Ligeros: lo que suma al combo, y si el siguiente ataque va cargado. */
  quiebro: { combo: number; listo: boolean } | null;
  /** Brazo de Fragua sin gastar: el multiplicador del primer golpe. */
  primerGolpe: number | null;
}

export type FightEvent =
  | { type: 'start'; seed: number }
  | {
      type: 'spawn';
      id: string;
      name: string;
      side: Side;
      isPet: boolean;
      hp: number;
      maxHp: number;
      weapon: string;
    }
  | { type: 'turn'; id: string }
  | { type: 'move'; id: string; target: string }
  | { type: 'attack'; id: string; target: string; weapon: string }
  | { type: 'hit'; id: string; target: string }
  | { type: 'evade'; id: string }
  | { type: 'block'; id: string }
  | { type: 'counter'; id: string; target: string }
  | { type: 'damage'; id: string; amount: number; hp: number }
  | { type: 'heal'; id: string; amount: number; hp: number }
  | { type: 'drawWeapon'; id: string; weapon: string }
  | { type: 'throwWeapon'; id: string; target: string; weapon: string }
  | { type: 'disarm'; id: string; target: string; weapon: string }
  /**
   * El arma se rompe (o revienta, si era de un tiro), se queda sin tiros o, al cambiar
   * una larga o pesada por otra (motor 9), cae al suelo.
   */
  | { type: 'weaponLost'; id: string; weapon: string; reason: 'rota' | 'agotada' | 'soltada' }
  | { type: 'skill'; id: string; skill: string }
  | { type: 'death'; id: string }
  | { type: 'end'; winner: Side; turns: number };

export type FightEventType = FightEvent['type'];

export interface FightResult {
  engineVersion: number;
  seed: number;
  winner: Side;
  turns: number;
  log: FightEvent[];
}
