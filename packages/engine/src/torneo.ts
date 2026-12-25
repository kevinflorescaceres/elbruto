/**
 * El torneo diario: un cuadro de eliminacion directa que se juega entero de una vez.
 * El servidor guarda lo que sale de aqui y lo va mostrando por rondas.
 */

import { mulberry32, randInt, type Rng } from './prng.js';
import { simulate } from './simulate.js';
import type { Brute, FightResult } from './types.js';

export const TORNEO_MINIMO = 4;
export const TORNEO_POR_PERSONA = 2;
/** Hora de Chile de la final. Las rondas anteriores van una por hora hacia atras. */
export const TORNEO_HORA_FINAL = 21;

export interface Inscrito {
  id: string;
  dueno: string;
  brute: Brute;
}

export interface PeleaTorneo {
  /** Desde 1. */
  ronda: number;
  /** Desde 0: el ganador va al puesto floor(puesto / 2) de la siguiente. */
  puesto: number;
  a: Inscrito;
  /** Nulo: pase directo, solo en la primera ronda. */
  b: Inscrito | null;
  gana: 'A' | 'B';
  /** Nulo en el pase directo, como el resultado. */
  seed: number | null;
  result: FightResult | null;
}

/** Cuantas rondas hacen falta. 0 si no hay inscritos para jugarlo. */
export function rondasDe(inscritos: number): number {
  if (inscritos < TORNEO_MINIMO) return 0;
  let rondas = 0;
  while (2 ** rondas < inscritos) rondas++;
  return rondas;
}

const NOMBRES_DESDE_LA_FINAL = ['Final', 'Semifinales', 'Cuartos', 'Octavos'] as const;

export function nombreDeRonda(ronda: number, rondas: number): string {
  return NOMBRES_DESDE_LA_FINAL[rondas - ronda] ?? `Ronda ${ronda}`;
}

type Cruce = readonly [Inscrito, Inscrito | null];

/** Fisher-Yates sobre una copia. */
function barajar<T>(rng: Rng, items: readonly T[]): T[] {
  const copia = [...items];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/**
 * Dos mitades que solo se cruzan en la final, a uno de diferencia como mucho. Los
 * peleones de un mismo dueno alternan de mitad, asi que dos nunca se ven antes.
 */
function repartir(rng: Rng, inscritos: readonly Inscrito[]): [Inscrito[], Inscrito[]] {
  const porDueno = new Map<string, Inscrito[]>();
  for (const inscrito of inscritos) {
    porDueno.set(inscrito.dueno, [...(porDueno.get(inscrito.dueno) ?? []), inscrito]);
  }
  const mitades: [Inscrito[], Inscrito[]] = [[], []];
  const menor = (): 0 | 1 => {
    const diferencia = mitades[0].length - mitades[1].length;
    if (diferencia === 0) return randInt(rng, 0, 1) === 0 ? 0 : 1;
    return diferencia < 0 ? 0 : 1;
  };
  const grupos = [...porDueno.values()];
  // Primero los duenos con varios: los sueltos despues emparejan las mitades.
  for (const grupo of grupos.filter((g) => g.length > 1)) {
    let mitad = menor();
    for (const inscrito of grupo) {
      mitades[mitad].push(inscrito);
      mitad = mitad === 0 ? 1 : 0;
    }
  }
  for (const grupo of grupos.filter((g) => g.length === 1)) mitades[menor()].push(...grupo);
  return mitades;
}

/**
 * La primera ronda de una mitad. Si sobran plazas, pasan directo los de menor nivel.
 * `orden` es el barajado: desempata niveles y empareja al resto.
 */
function cruzar(
  rng: Rng,
  orden: readonly Inscrito[],
  mitad: readonly Inscrito[],
  plazas: number,
): Cruce[] {
  const gente = orden.filter((i) => mitad.includes(i));
  // El sort es estable: entre iguales manda el orden barajado.
  const libres = new Set(
    [...gente].sort((x, y) => x.brute.level - y.brute.level).slice(0, plazas - gente.length),
  );
  const cruces: Cruce[] = [...libres].map((i) => [i, null]);
  const resto = gente.filter((i) => !libres.has(i));
  for (let i = 0; i + 1 < resto.length; i += 2) cruces.push([resto[i]!, resto[i + 1]!]);
  return barajar(rng, cruces);
}

function pelear(
  semillaDePelea: () => number,
  ronda: number,
  puesto: number,
  [a, b]: Cruce,
): PeleaTorneo {
  if (b === null) return { ronda, puesto, a, b, gana: 'A', seed: null, result: null };
  const seed = semillaDePelea();
  const result = simulate(a.brute, b.brute, seed);
  return { ronda, puesto, a, b, gana: result.winner, seed, result };
}

const ganadorDe = ({ a, b, gana }: PeleaTorneo): Inscrito => (gana === 'B' && b !== null ? b : a);

/**
 * El torneo entero, ronda a ronda y puesto a puesto. La misma semilla con los mismos
 * inscritos da lo mismo, lleguen en el orden que lleguen. Vacio sin el minimo.
 *
 * `semillaDePelea` da la de cada combate. Quien ensena el torneo por partes tiene que pasar
 * una impredecible: las del rng salen seguidas, y con una ya vista se sacan las siguientes.
 */
export function jugarTorneo(
  inscritos: readonly Inscrito[],
  seed: number,
  semillaDePelea?: () => number,
): PeleaTorneo[] {
  const rondas = rondasDe(inscritos.length);
  if (rondas === 0) return [];
  const rng = mulberry32(seed);
  const semilla = semillaDePelea ?? (() => randInt(rng, 0, 2 ** 31 - 2));
  const orden = barajar(
    rng,
    [...inscritos].sort((x, y) => (x.id < y.id ? -1 : 1)),
  );
  const plazas = 2 ** (rondas - 1);
  let cruces = repartir(rng, orden).flatMap((mitad) => cruzar(rng, orden, mitad, plazas));

  const peleas: PeleaTorneo[] = [];
  for (let ronda = 1; ronda <= rondas; ronda++) {
    const jugadas = cruces.map((cruce, puesto) => pelear(semilla, ronda, puesto, cruce));
    peleas.push(...jugadas);
    cruces = [];
    for (let i = 0; i + 1 < jugadas.length; i += 2) {
      cruces.push([ganadorDe(jugadas[i]!), ganadorDe(jugadas[i + 1]!)]);
    }
  }
  return peleas;
}
