/**
 * Los logros del jugador (no de un peleon): cuanto pide cada nivel y que los hace avanzar. Sin
 * premio. Subir un umbral no quita nada a quien ya lo gano: lo ganado se guarda aparte.
 */
import { esGigante } from './emparejamiento.js';
import type { FightEvent, Side } from './types.js';

export type LogroId =
  | 'victorias'
  | 'racha'
  | 'defensa'
  | 'matagigantes'
  | 'aguafiestas'
  | 'abuso'
  | 'rasguno'
  | 'podios'
  | 'primero'
  | 'nivel'
  | 'dias'
  | 'reclutas';

export interface Logro {
  id: LogroId;
  /** Lo que pide cada nivel, de menos a mas. Los de una sola vez tienen uno. */
  niveles: readonly number[];
  /** Si cada vez se suma a lo que llevaba; si no, queda la mejor marca. */
  suma: boolean;
}

/** Un recluta cuenta cuando llega a este nivel. */
export const NIVEL_DEL_RECLUTA = 5;
/** La racha que hay que cortarle a otro para «Aguafiestas». */
export const RACHA_AGUAFIESTAS = 5;
/** Las derrotas seguidas contra alguien antes de ganarle, para «Se acabo el abuso». */
export const DERROTAS_DEL_ABUSO = 3;

export const LOGROS: readonly Logro[] = [
  { id: 'victorias', niveles: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10_000], suma: true },
  { id: 'racha', niveles: [3, 5, 10, 15, 20, 30], suma: false },
  { id: 'defensa', niveles: [10, 50, 100, 250, 500, 1000, 2500, 5000], suma: true },
  { id: 'matagigantes', niveles: [1, 5, 10, 25, 50, 100, 250, 500], suma: true },
  { id: 'aguafiestas', niveles: [1, 5, 10, 25, 50, 100, 250], suma: true },
  { id: 'abuso', niveles: [1], suma: true },
  { id: 'rasguno', niveles: [1], suma: true },
  { id: 'podios', niveles: [1, 3, 5, 10, 20, 50, 100], suma: true },
  { id: 'primero', niveles: [1, 3, 5, 10, 25, 50], suma: true },
  { id: 'nivel', niveles: [5, 10, 15, 20, 25, 30, 40, 50], suma: false },
  { id: 'dias', niveles: [3, 7, 14, 30, 60, 100, 200, 365], suma: false },
  { id: 'reclutas', niveles: [1, 3, 5, 10, 20], suma: true },
];

export function getLogro(id: LogroId): Logro {
  const logro = LOGROS.find((l) => l.id === id);
  if (logro === undefined) throw new Error(`No existe el logro ${id}`);
  return logro;
}

/** Los niveles (desde 1) que ya tiene quien lleva ese progreso. */
export function nivelesAlcanzados(id: LogroId, progreso: number): number[] {
  return getLogro(id).niveles.flatMap((pide, i) => (progreso >= pide ? [i + 1] : []));
}

/** Lo que pide el siguiente nivel; nulo si ya los tiene todos. */
export function siguienteMeta(id: LogroId, progreso: number): number | null {
  return getLogro(id).niveles.find((pide) => progreso < pide) ?? null;
}

export interface VictoriaParaLogros {
  /** El lado del que gano; A es quien ataco. */
  lado: Side;
  nivel: number;
  nivelRival: number;
  /** La racha del que gano, ya con esta victoria. */
  racha: number;
  /** La racha que traia el que perdio. */
  rachaDelRival: number;
  /** La del que gano contra ese rival, antes de esta pelea: negativa si le venia perdiendo. */
  contraElRival: number;
  log: readonly FightEvent[];
}

/** Lo que una victoria 1v1 suma a cada logro de su dueno; en los de mejor marca, la de ahora. */
export function avancesDeVictoria(v: VictoriaParaLogros): { logro: LogroId; valor: number }[] {
  const una = (logro: LogroId, si: boolean) => (si ? [{ logro, valor: 1 }] : []);
  // El dano a su bicho no cuenta: es el peleon el que sale sin un rasguno.
  const tocado = v.log.some((e) => e.type === 'damage' && e.id === v.lado && e.amount > 0);
  return [
    { logro: 'victorias', valor: 1 },
    { logro: 'racha', valor: v.racha },
    ...una('defensa', v.lado === 'B'),
    ...una('matagigantes', esGigante(v.nivel, v.nivelRival)),
    ...una('aguafiestas', v.rachaDelRival >= RACHA_AGUAFIESTAS),
    ...una('abuso', v.contraElRival <= -DERROTAS_DEL_ABUSO),
    ...una('rasguno', !tocado),
  ];
}
