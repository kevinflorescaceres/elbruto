/**
 * Mide los objetivos de sensacion de COMBATE.md §3. Son objetivos propios del
 * proyecto, no datos de nadie: se ajustan las constantes hasta entrar en rango.
 */
import {
  aplicarAlAzar,
  applyLevelUpOption,
  createBrute,
  entregarArma,
  growTo,
  puedePagar,
  rollLevelUpOptions,
} from './brute.js';
import { PETS, SKILLS, WEAPONS } from './catalog.js';
import { mulberry32, pick, randInt, type Rng } from './prng.js';
import { simulate, simulateTeams } from './simulate.js';
import { cabeOtraMana, STATS } from './brute.js';
import type { Brute, FightEvent, FightResult, LevelUpOption, Rotacion, Stat } from './types.js';

export interface Medida {
  nombre: string;
  valor: number;
  min: number;
  max: number;
  unidad: string;
}

interface Bruto {
  impactos: number;
  acciones: number;
  dano: number;
  ataques: number;
  fallados: number;
  conCombo: number;
  racha: number;
  tope: boolean;
}

/** Recorre un combate una vez y saca todo lo que hace falta. */
export function medirCombate(result: FightResult): Bruto {
  const log = result.log as FightEvent[];
  let impactos = 0;
  let acciones = 0;
  let dano = 0;
  let ataques = 0;
  let fallados = 0;
  let conCombo = 0;
  let racha = 0;

  let actor: string | null = null;
  let seguidas = 0;
  // Impactos dentro de la accion en curso: 2 o mas es un combo.
  let impactosDeLaAccion = 0;

  const cerrarAccion = (): void => {
    if (impactosDeLaAccion >= 2) conCombo += 1;
    impactosDeLaAccion = 0;
  };

  for (const event of log) {
    switch (event.type) {
      case 'turn': {
        cerrarAccion();
        acciones += 1;
        seguidas = event.id === actor ? seguidas + 1 : 1;
        actor = event.id;
        racha = Math.max(racha, seguidas);
        break;
      }
      case 'attack':
        ataques += 1;
        break;
      case 'evade':
      case 'block':
        fallados += 1;
        break;
      case 'damage':
        impactos += 1;
        impactosDeLaAccion += 1;
        dano += event.amount;
        break;
      default:
        break;
    }
  }
  cerrarAccion();

  return {
    impactos,
    acciones,
    dano,
    ataques,
    fallados,
    conCombo,
    racha,
    tope: result.turns >= 500,
  };
}

/**
 * Cuanto debe durar un combate segun el nivel (COMBATE.md §3), en acciones y en golpes
 * para tumbar. Hasta el nivel 10, corto; desde ahi se alarga con cada tramo (motor 9),
 * para que haya que usar varias armas. Hasta el motor 8 se pedia que no se alargara.
 */
const DURACION: readonly { desde: number; acciones: [number, number]; golpes: [number, number] }[] =
  [
    { desde: 100, acciones: [35, 55], golpes: [16, 27] },
    { desde: 50, acciones: [26, 40], golpes: [13, 23] },
    { desde: 30, acciones: [20, 31], golpes: [11, 18] },
    { desde: 20, acciones: [17, 26], golpes: [9, 16] },
    { desde: 15, acciones: [15, 23], golpes: [8, 14] },
    { desde: 1, acciones: [14, 20], golpes: [6, 13] },
  ];

export function duracionObjetivo(level: number): {
  acciones: [number, number];
  golpes: [number, number];
} {
  const tramo = DURACION.find((t) => level >= t.desde);
  if (tramo === undefined) throw new Error(`Nivel sin objetivo de duracion: ${level}`);
  return tramo;
}

/**
 * Combate entre dos luchadores del nivel dado, sin mascotas (COMBATE.md §3). Con
 * `conBichos` cada uno lleva los que le hayan tocado al subir, como en el juego: los
 * objetivos son los mismos, pero estan pensados para la pelea sin bichos.
 */
export function medir(combates: number, level: number, conBichos = false): Medida[] {
  const rng = mulberry32(0x5e5a);
  const suma: Bruto = {
    impactos: 0,
    acciones: 0,
    dano: 0,
    ataques: 0,
    fallados: 0,
    conCombo: 0,
    racha: 0,
    tope: false,
  };
  let topes = 0;
  let vida = 0;
  let rachas = 0;

  for (let i = 0; i < combates; i++) {
    // growTo, no un `level` puesto a mano: si no, serian peleones de nivel 1 con
    // la vida de nivel 10 y las metricas no medirian nada real.
    const crecido = (lado: string): Brute => {
      const brute = growTo(createBrute(`sens-${level}-${i}-${lado}`), level, rng);
      return conBichos ? brute : { ...brute, pets: [] };
    };
    const a = crecido('a');
    const b = crecido('b');
    const r = simulate(a, b, randInt(rng, 0, 2 ** 30));
    const m = medirCombate(r);
    // Solo la de los peleones: los bichos traen su propia vida.
    for (const e of r.log) if (e.type === 'spawn' && !e.isPet) vida += e.maxHp;

    suma.impactos += m.impactos;
    suma.acciones += m.acciones;
    suma.dano += m.dano;
    suma.ataques += m.ataques;
    suma.fallados += m.fallados;
    suma.conCombo += m.conCombo;
    rachas += m.racha;
    if (m.tope) topes += 1;
  }

  const media = (v: number): number => v / combates;
  const { acciones, golpes } = duracionObjetivo(level);
  return [
    {
      nombre: 'impactos por combate',
      valor: media(suma.impactos),
      min: golpes[0] * 2,
      max: golpes[1] * 2,
      unidad: '',
    },
    {
      nombre: 'acciones por combate',
      valor: media(suma.acciones),
      min: acciones[0],
      max: acciones[1],
      unidad: '',
    },
    {
      // La vida media entre el dano medio de un impacto. Hasta el v2 se miraba el dano
      // solo, en [5, 12]: sube con el nivel a la par que la vida y avisaba sin motivo.
      nombre: 'golpes para tumbar',
      valor: suma.dano > 0 ? vida / (2 * combates) / (suma.dano / suma.impactos) : 0,
      min: golpes[0],
      max: golpes[1],
      unidad: '',
    },
    {
      nombre: 'combates al tope de turnos',
      valor: (topes / combates) * 100,
      min: 0,
      max: 0.5,
      unidad: '%',
    },
    {
      nombre: 'acciones con combo',
      valor: suma.acciones > 0 ? (suma.conCombo / suma.acciones) * 100 : 0,
      min: 10,
      max: 25,
      unidad: '%',
    },
    {
      nombre: 'ataques que no conectan',
      valor: suma.ataques > 0 ? (suma.fallados / suma.ataques) * 100 : 0,
      min: 20,
      max: 35,
      unidad: '%',
    },
    { nombre: 'racha maxima seguida', valor: rachas / combates, min: 2, max: 4, unidad: '' },
  ];
}

/**
 * Victorias por categoria de arma, con AMBOS armados y con armas de distinta
 * clase. Medir "tener arma contra no tenerla" no sirve: a nivel 1 eso da 86%
 * para cualquier categoria, porque mide que un arma vale mas que una mania, no
 * que una categoria domine a otra. Por encima del nivel 1 se les quitan las armas que
 * tengan y se les da una sola: si llevaran varias no se sabria cual se mide.
 */
export function porCategoria(
  combates: number,
  nivel = 1,
  semilla = 0xca7,
): Map<string, { con: number; gana: number }> {
  const rng = mulberry32(semilla);
  const tabla = new Map<string, { con: number; gana: number }>();

  for (let i = 0; i < combates; i++) {
    // El nivel 1 empieza sin arma: se le pone una a cada uno para medir esto.
    const a = armado(growTo(createBrute(`cat-${i}-a`), nivel, rng), rng);
    const b = armado(growTo(createBrute(`cat-${i}-b`), nivel, rng), rng);
    const ganaA = simulate(a, b, randInt(rng, 0, 2 ** 30)).winner === 'A';

    for (const [brute, gano] of [
      [a, ganaA],
      [b, !ganaA],
    ] as const) {
      const rival = brute === a ? b : a;
      if (brute.weapons.length === 0 || rival.weapons.length === 0) continue;
      const suya = categoriaDe(brute.weapons[0]);
      const otra = categoriaDe(rival.weapons[0]);
      if (suya === undefined || otra === undefined || suya === otra) continue;

      const fila = tabla.get(suya) ?? { con: 0, gana: 0 };
      fila.con += 1;
      if (gano) fila.gana += 1;
      tabla.set(suya, fila);
    }
  }
  return tabla;
}

const armado = (brute: Brute, rng: Rng): Brute =>
  aplicarAlAzar({ ...brute, weapons: [] }, { type: 'weapon', id: pick(rng, WEAPONS).id }, rng);

const categoriaDe = (id: string | undefined): string | undefined =>
  id === undefined ? undefined : WEAPONS.find((w) => w.id === id)?.category;

/** Una opcion de estadistica cualquiera, como las que salen al subir de nivel: 3 puntos. */
function puntosAlAzar(rng: Rng): LevelUpOption {
  if (randInt(rng, 1, 2) === 1) return { type: 'stat', gains: { [pick(rng, STATS)]: 3 } };
  const primera = pick(rng, STATS);
  const segunda = pick(
    rng,
    STATS.filter((s) => s !== primera),
  );
  return { type: 'stat', gains: { [primera]: 2, [segunda]: 1 } };
}

/** Peleones que se prueban por combate: a nivel 20 casi todos llevan el cupo de manas lleno. */
const INTENTOS = 20;

/** Una mana que se quedaria apagada: medirla seria medir un nivel tirado. */
const leSobra = (brute: Brute, opcion: LevelUpOption): boolean =>
  opcion.type === 'skill' && !cabeOtraMana(brute);

/**
 * `growTo`, pero eligiendo el elemento (arma, mana o bicho) el `porcentaje` de las
 * veces que se ofrece uno. `growTo` elige a cara o cruz, que es un supuesto: asi se ve
 * si un veredicto depende de el.
 */
export function crecerEligiendo(brute: Brute, nivel: number, rng: Rng, porcentaje: number): Brute {
  let next = brute;
  while (next.level < nivel) {
    // La primera opcion siempre es de puntos; la segunda puede ser un elemento.
    const [puntos, otra] = rollLevelUpOptions(next);
    const coge = randInt(rng, 1, 100) <= porcentaje && !leSobra(next, otra);
    next = aplicarAlAzar(next, coge ? otra : puntos, rng);
    next = entregarArma({ ...next, level: next.level + 1 }, pick(rng, STATS));
  }
  return next;
}

/**
 * La eleccion de verdad: al subir de nivel siempre se ofrecen 3 puntos de
 * estadistica, y la otra opcion puede ser esto. Se clona el MISMO peleon y uno
 * se lleva el elemento y el otro los puntos. El 50% es una eleccion justa; por
 * encima del 60% nadie elegiria los puntos, por debajo del 40% es una trampa.
 *
 * Medir "quien lo tiene contra quien no" en combates al azar no sirve para
 * esto: quien tiene mas elementos tiene menos estadisticas, y casi todo sale
 * por debajo del 50%.
 */
export function frenteAPuntos(
  combates: number,
  nivel: number,
  semilla = 0xe1e,
  ids: readonly string[] = IDS_DEL_CATALOGO,
  /** Cada cuanto elige el elemento al crecer; sin el, a cara o cruz con `growTo`. */
  eligeElemento?: number,
): Map<string, number> {
  const tabla = new Map<string, number>();
  for (const id of ids) {
    const rng = mulberry32(semilla + nivel);
    const opcion = opcionDe(id);
    let jugados = 0;
    let ganados = 0;
    for (let i = 0; jugados < combates && i < combates * INTENTOS; i++) {
      const nuevo = createBrute(`elige-${nivel}-${i}`);
      const base =
        eligeElemento === undefined
          ? growTo(nuevo, nivel, rng)
          : crecerEligiendo(nuevo, nivel, rng, eligeElemento);
      if ([...base.weapons, ...base.skills, ...base.pets].includes(id)) continue;
      // Un bicho que no puede pagar no se le ofrece: medirlo seria medir una eleccion que no existe.
      if (opcion.type === 'pet' && !puedePagar(base, id)) continue;
      if (leSobra(base, opcion)) continue;
      const con = aplicarAlAzar(base, opcion, rng);
      const sin = applyLevelUpOption(base, puntosAlAzar(rng));
      // Lado alterno: el lado A no lleva ventaja, pero asi ni se plantea.
      const aLaIzquierda = i % 2 === 0;
      const r = simulate(
        aLaIzquierda ? con : sin,
        aLaIzquierda ? sin : con,
        randInt(rng, 0, 2 ** 30),
      );
      jugados += 1;
      if ((r.winner === 'A') === aLaIzquierda) ganados += 1;
    }
    tabla.set(id, jugados === 0 ? Number.NaN : (ganados / jugados) * 100);
  }
  return tabla;
}

/** Todo lo que se puede elegir al subir de nivel, salvo los puntos. */
const IDS_DEL_CATALOGO: readonly string[] = [
  ...WEAPONS.map((w) => w.id),
  ...SKILLS.map((s) => s.id),
  ...PETS.map((p) => p.id),
];

function opcionDe(id: string): LevelUpOption {
  if (WEAPONS.some((w) => w.id === id)) return { type: 'weapon', id };
  if (SKILLS.some((s) => s.id === id)) return { type: 'skill', id };
  return { type: 'pet', id };
}

/** Si `yo` gana a `rival` con esta semilla, peleando en el lado que toca. */
function gana(yo: Brute, rival: Brute, semilla: number, aLaIzquierda: boolean): boolean {
  const r = simulate(aLaIzquierda ? yo : rival, aLaIzquierda ? rival : yo, semilla);
  return (r.winner === 'A') === aLaIzquierda;
}

/**
 * La misma eleccion que `frenteAPuntos`, pero contra el campo y no contra el
 * clon: las dos versiones del peleon pelean contra el MISMO rival al azar de su
 * nivel, con la misma semilla. Devuelve la diferencia en puntos de victoria
 * (con el elemento menos con los 3 puntos): 0 es una eleccion justa.
 *
 * Contra el clon solo se mide el cara a cara entre las dos versiones; un
 * elemento que gana a su clon puede rendir distinto contra los rivales que de
 * verdad te tocan, y al reves.
 */
export function frenteAPuntosEnCampo(combates: number, nivel: number): Map<string, number> {
  const tabla = new Map<string, number>();
  for (const id of IDS_DEL_CATALOGO) {
    const rng = mulberry32(0xca3f0 + nivel);
    const opcion = opcionDe(id);
    let jugados = 0;
    let diferencia = 0;
    for (let i = 0; jugados < combates && i < combates * INTENTOS; i++) {
      const base = growTo(createBrute(`campo-${nivel}-${i}`), nivel, rng);
      if ([...base.weapons, ...base.skills, ...base.pets].includes(id)) continue;
      // Un bicho que no puede pagar no se le ofrece: medirlo seria medir una eleccion que no existe.
      if (opcion.type === 'pet' && !puedePagar(base, id)) continue;
      if (leSobra(base, opcion)) continue;
      const con = aplicarAlAzar(base, opcion, rng);
      const sin = applyLevelUpOption(base, puntosAlAzar(rng));
      const rival = growTo(createBrute(`campo-rival-${nivel}-${i}`), nivel, rng);
      const semilla = randInt(rng, 0, 2 ** 30);
      const aLaIzquierda = i % 2 === 0;
      jugados += 1;
      diferencia +=
        Number(gana(con, rival, semilla, aLaIzquierda)) -
        Number(gana(sin, rival, semilla, aLaIzquierda));
    }
    tabla.set(id, jugados === 0 ? Number.NaN : (diferencia / jugados) * 100);
  }
  return tabla;
}

/**
 * Lo que valen TRES puntos de cada estadistica, que es lo que se ofrece al subir: el
 * mismo peleon con y sin ellos, contra el mismo rival al azar de su nivel y con la
 * misma semilla. Devuelve los puntos de victoria que gana. Sirve para ver si una
 * estadistica vale mucho mas que otra, que ninguna otra tabla mide. Hasta el v2 se
 * sumaba uno solo: con ±3 de ruido y los topes, la diferencia casi no se veia.
 */
export function valorDeTresPuntos(combates: number, nivel: number): Map<Stat, number> {
  const tabla = new Map<Stat, number>();
  for (const stat of STATS) {
    const rng = mulberry32(0x9e7 + nivel);
    let diferencia = 0;
    for (let i = 0; i < combates; i++) {
      const base = growTo(createBrute(`punto-${nivel}-${i}`), nivel, rng);
      const mas = applyLevelUpOption(base, { type: 'stat', gains: { [stat]: 3 } });
      const rival = growTo(createBrute(`punto-rival-${nivel}-${i}`), nivel, rng);
      const semilla = randInt(rng, 0, 2 ** 30);
      const aLaIzquierda = i % 2 === 0;
      diferencia +=
        Number(gana(mas, rival, semilla, aLaIzquierda)) -
        Number(gana(base, rival, semilla, aLaIzquierda));
    }
    tabla.set(stat, (diferencia / combates) * 100);
  }
  return tabla;
}

/**
 * % de victorias de un peleon de `nivel` contra rivales `diferencia` niveles por
 * encima (o por debajo, en negativo). El emparejamiento real cruza niveles
 * (`puedeAtacar`), y las demas medidas solo comparan peleones del mismo.
 */
export function porDiferencia(combates: number, nivel: number, diferencia: number): number {
  const rng = mulberry32(0xd1f + nivel * 100 + diferencia);
  let ganados = 0;
  for (let i = 0; i < combates; i++) {
    const yo = growTo(createBrute(`dif-${nivel}-${i}`), nivel, rng);
    const rival = growTo(createBrute(`dif-rival-${nivel}-${i}`), nivel + diferencia, rng);
    if (gana(yo, rival, randInt(rng, 0, 2 ** 30), i % 2 === 0)) ganados += 1;
  }
  return (ganados / combates) * 100;
}

/**
 * Como elige al subir de nivel un jugador con un plan: lo que busca, siempre que sale,
 * y si no, puntos. `growTo` elige a cara o cruz, y asi no se ve si repetir la misma
 * eleccion rompe el juego aunque cada elemento suelto sea justo.
 */
const ESTRATEGIAS: Readonly<Record<string, readonly LevelUpOption['type'][]>> = {
  'solo puntos': [],
  'arma si sale': ['weapon'],
  // Solo si le cabe prendida: con el cupo lleno, cada mana de mas es un nivel tirado.
  'mana si cabe': ['skill'],
  'bicho si sale': ['pet'],
  'nunca puntos si hay otra': ['weapon', 'skill', 'pet'],
};

/** % de victorias de cada estrategia contra peleones de su nivel que eligen al azar. */
export function porEstrategia(combates: number, nivel: number): Map<string, number> {
  const tabla = new Map<string, number>();
  for (const [nombre, busca] of Object.entries(ESTRATEGIAS)) {
    const rng = mulberry32(0xe57 + nivel);
    let ganados = 0;
    for (let i = 0; i < combates; i++) {
      let yo = createBrute(`plan-${i}`);
      while (yo.level < nivel) {
        const [puntos, otra] = rollLevelUpOptions(yo);
        const coge = busca.includes(otra.type) && !leSobra(yo, otra);
        yo = aplicarAlAzar(yo, coge ? otra : puntos, rng);
        yo = entregarArma({ ...yo, level: yo.level + 1 }, pick(rng, STATS));
      }
      const rival = growTo(createBrute(`plan-rival-${i}`), nivel, rng);
      if (gana(yo, rival, randInt(rng, 0, 2 ** 30), i % 2 === 0)) ganados += 1;
    }
    tabla.set(nombre, (ganados / combates) * 100);
  }
  return tabla;
}

/** Lo que hace la rotacion con quien lleva dos armas o mas. */
export interface EfectoRotacion {
  /** % que gana «a veces» y «mucho» contra el mismo peleon con «nunca». */
  aveces: number;
  mucho: number;
  /** % de peleas en las que quien rota a veces ataca con una sola arma. */
  unaSola: number;
}

export function medirRotacion(combates: number, nivel: number): EfectoRotacion {
  const rng = mulberry32(0x707a + nivel);
  let [jugados, aveces, mucho, unaSola] = [0, 0, 0, 0];
  for (let i = 0; jugados < combates && i < combates * 20; i++) {
    const base = growTo(createBrute(`rota-${nivel}-${i}`), nivel, rng);
    if (base.weapons.length < 2) continue;
    const con = (rotacion: Rotacion): Brute => ({ ...base, manejo: { enCasa: [], rotacion } });
    const semilla = randInt(rng, 0, 2 ** 30);
    const aLaIzquierda = i % 2 === 0;
    jugados += 1;
    if (gana(con('mucho'), con('nunca'), semilla, aLaIzquierda)) mucho += 1;
    const [a, b] = aLaIzquierda ? [con('aveces'), con('nunca')] : [con('nunca'), con('aveces')];
    const r = simulate(a, b, semilla);
    const yo = aLaIzquierda ? 'A' : 'B';
    if (r.winner === yo) aveces += 1;
    const usadas = new Set(
      r.log.flatMap((e) => (e.type === 'attack' && e.id === yo ? [e.weapon] : [])),
    );
    // Los punos de quien se quedo sin arma, o la patada, no son otra arma.
    usadas.delete('punos');
    if (usadas.size <= 1) unaSola += 1;
  }
  const pct = (v: number): number => (v / jugados) * 100;
  return { aveces: pct(aveces), mucho: pct(mucho), unaSola: pct(unaSola) };
}

/** La sensacion del 2v2, por combate. Sin objetivos: los de §3 son del 1v1. */
export interface SensacionEquipos {
  acciones: number;
  impactos: number;
  combo: number;
  fallos: number;
}

export function medirEquipos(combates: number, nivel: number): SensacionEquipos {
  const rng = mulberry32(0x2e2 + nivel);
  const suma = { acciones: 0, impactos: 0, conCombo: 0, ataques: 0, fallados: 0 };
  for (let i = 0; i < combates; i++) {
    const uno = (n: string): Brute => growTo(createBrute(`eq-${nivel}-${i}-${n}`), nivel, rng);
    const m = medirCombate(
      simulateTeams([uno('a0'), uno('a1')], [uno('b0'), uno('b1')], randInt(rng, 0, 2 ** 30)),
    );
    suma.acciones += m.acciones;
    suma.impactos += m.impactos;
    suma.conCombo += m.conCombo;
    suma.ataques += m.ataques;
    suma.fallados += m.fallados;
  }
  return {
    acciones: suma.acciones / combates,
    impactos: suma.impactos / combates,
    combo: (suma.conCombo / suma.acciones) * 100,
    fallos: (suma.fallados / suma.ataques) * 100,
  };
}

/** Lo que gana un peleon recien creado segun lo que le toco al crearlo. */
export interface Salidas {
  /** % de victorias segun la mana de salida. */
  manas: Map<string, { con: number; gana: number }>;
  /** % de victorias con cada estadistica en 5 o mas (el 5% de los peleones). */
  altas: Map<Stat, { con: number; gana: number }>;
}

/**
 * Las salidas de nivel 1: todo lo decide el nombre (estadisticas y mana), asi
 * que nadie elige y `frenteAPuntos` no lo ve. Peleones nuevos contra peleones
 * nuevos, con el lado alterno.
 */
export function salidasNivel1(combates: number): Salidas {
  const rng = mulberry32(0x5a1);
  const manas = new Map<string, { con: number; gana: number }>();
  const altas = new Map<Stat, { con: number; gana: number }>();
  const apunta = <K>(tabla: Map<K, { con: number; gana: number }>, k: K, gana: boolean): void => {
    const fila = tabla.get(k) ?? { con: 0, gana: 0 };
    fila.con += 1;
    if (gana) fila.gana += 1;
    tabla.set(k, fila);
  };
  for (let i = 0; i < combates; i++) {
    const yo = createBrute(`salida-${i}`);
    const rival = createBrute(`rival-${i}`);
    const gano = gana(yo, rival, randInt(rng, 0, 2 ** 30), i % 2 === 0);
    const mana = yo.skills[0];
    if (mana !== undefined) apunta(manas, mana, gano);
    for (const stat of STATS) if (yo[stat] >= 5) apunta(altas, stat, gano);
  }
  return { manas, altas };
}
