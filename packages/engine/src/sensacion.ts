/**
 * Mide los objetivos de sensacion de COMBATE.md §3. Son objetivos propios del
 * proyecto, no datos de nadie: se ajustan las constantes hasta entrar en rango.
 */
import { applyLevelUpOption, createBrute, growTo, puedePagar } from './brute.js';
import { PETS, SKILLS, WEAPONS } from './catalog.js';
import { mulberry32, pick, randInt, type Rng } from './prng.js';
import { simulate } from './simulate.js';
import { STATS } from './brute.js';
import type { Brute, FightEvent, FightResult, LevelUpOption, Stat } from './types.js';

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
 * Cuanto debe durar un combate segun el nivel. Que se alargue al subir es
 * normal: hay mas vida, mas armas y mas manas en juego. 15 a 20 a nivel bajo
 * (COMBATE.md §3; con 20 a 40 el aviso saltaba sin nada que arreglar), y un
 * tramo mas largo desde el nivel 10 y otro desde el 20.
 */
export function accionesObjetivo(level: number): { min: number; max: number } {
  if (level >= 20) return { min: 19, max: 26 };
  if (level >= 10) return { min: 17, max: 23 };
  return { min: 15, max: 20 };
}

/** Combate entre dos luchadores del nivel dado, sin mascotas (COMBATE.md §3). */
export function medir(combates: number, level: number): Medida[] {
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
  let rachas = 0;

  for (let i = 0; i < combates; i++) {
    // growTo, no un `level` puesto a mano: si no, serian peleones de nivel 1 con
    // la vida de nivel 10 y las metricas no medirian nada real.
    const a = { ...growTo(createBrute(`sens-${level}-${i}-a`), level, rng), pets: [] };
    const b = { ...growTo(createBrute(`sens-${level}-${i}-b`), level, rng), pets: [] };
    const m = medirCombate(simulate(a, b, randInt(rng, 0, 2 ** 30)));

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
  return [
    { nombre: 'impactos por combate', valor: media(suma.impactos), min: 12, max: 25, unidad: '' },
    {
      nombre: 'acciones por combate',
      valor: media(suma.acciones),
      ...accionesObjetivo(level),
      unidad: '',
    },
    {
      nombre: 'dano medio por impacto',
      valor: suma.impactos > 0 ? suma.dano / suma.impactos : 0,
      min: 5,
      max: 12,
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
 * que una categoria domine a otra.
 */
export function porCategoria(combates: number): Map<string, { con: number; gana: number }> {
  const rng = mulberry32(0xca7);
  const tabla = new Map<string, { con: number; gana: number }>();

  for (let i = 0; i < combates; i++) {
    // El nivel 1 empieza sin arma: se le pone una a cada uno para medir esto.
    const a = armado(createBrute(`cat-${i}-a`), rng);
    const b = armado(createBrute(`cat-${i}-b`), rng);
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
  applyLevelUpOption(brute, { type: 'weapon', id: pick(rng, WEAPONS).id });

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
): Map<string, number> {
  const tabla = new Map<string, number>();
  for (const id of ids) {
    const rng = mulberry32(semilla + nivel);
    const opcion = opcionDe(id);
    let jugados = 0;
    let ganados = 0;
    for (let i = 0; jugados < combates && i < combates * 3; i++) {
      const base = growTo(createBrute(`elige-${nivel}-${i}`), nivel, rng);
      if ([...base.weapons, ...base.skills, ...base.pets].includes(id)) continue;
      // Un bicho que no puede pagar no se le ofrece: medirlo seria medir una eleccion que no existe.
      if (opcion.type === 'pet' && !puedePagar(base, id)) continue;
      const con = applyLevelUpOption(base, opcion);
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
    for (let i = 0; jugados < combates && i < combates * 3; i++) {
      const base = growTo(createBrute(`campo-${nivel}-${i}`), nivel, rng);
      if ([...base.weapons, ...base.skills, ...base.pets].includes(id)) continue;
      // Un bicho que no puede pagar no se le ofrece: medirlo seria medir una eleccion que no existe.
      if (opcion.type === 'pet' && !puedePagar(base, id)) continue;
      const con = applyLevelUpOption(base, opcion);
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
 * Lo que vale UN punto de cada estadistica: el mismo peleon con y sin el punto,
 * contra el mismo rival al azar de su nivel y con la misma semilla. Devuelve los
 * puntos de victoria que gana. Sirve para ver si una estadistica vale mucho mas
 * que otra, que ninguna otra tabla mide.
 */
export function valorDePunto(combates: number, nivel: number): Map<Stat, number> {
  const tabla = new Map<Stat, number>();
  for (const stat of STATS) {
    const rng = mulberry32(0x9e7 + nivel);
    let diferencia = 0;
    for (let i = 0; i < combates; i++) {
      const base = growTo(createBrute(`punto-${nivel}-${i}`), nivel, rng);
      const mas = applyLevelUpOption(base, { type: 'stat', gains: { [stat]: 1 } });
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
