/**
 * Las decisiones de la portada de quien ya juega, sin React: a que peleon
 * lleva el boton y cuanto le falta para el podio de hoy.
 */
import {
  PODIO,
  type TramoId,
  NIVELES_ABAJO,
  PUNTOS_PRECIO,
  xpPorPelea,
  type Precio,
} from '@camorra/engine';
import type { BruteProfile, Hoy, Me, Rankings, Recomendada } from '@camorra/shared';
import { segun } from './genero.js';

export type Turno =
  | { tipo: 'pelear'; brute: BruteProfile }
  | { tipo: 'mejora'; brute: BruteProfile }
  | { tipo: 'esperar'; brute: BruteProfile };

export function turnoDe(brute: BruteProfile): Turno {
  if (brute.pendingLevelUp) return { tipo: 'mejora', brute };
  return { tipo: brute.fightsLeftToday > 0 ? 'pelear' : 'esperar', brute };
}

/**
 * El peleon del boton unico. Primero el que puede pelear ya (mas peleas por
 * delante y, a igualdad, mas nivel); si ninguno, el que tiene una mejora por
 * elegir, que es lo que le desbloquea. Si no, el primero, a esperar al dia siguiente.
 * `preferido` es el que ya va en la tabla de hoy: si puede pelear, va el, para que
 * el boton y la tabla hablen del mismo peleon.
 */
export function peleonDeHoy(brutes: BruteProfile[], preferido?: string): Turno | null {
  const primero = brutes[0];
  if (primero === undefined) return null;
  const listos = brutes
    .filter((b) => !b.pendingLevelUp && b.fightsLeftToday > 0)
    .sort(
      (a, b) =>
        Number(b.slug === preferido) - Number(a.slug === preferido) ||
        b.fightsLeftToday - a.fightsLeftToday ||
        b.level - a.level,
    );
  if (listos[0] !== undefined) return { tipo: 'pelear', brute: listos[0] };
  const conMejora = brutes.find((b) => b.pendingLevelUp);
  if (conMejora !== undefined) return { tipo: 'mejora', brute: conMejora };
  return { tipo: 'esperar', brute: primero };
}

/**
 * El peleon del que habla «A pelear». Manda el elegido a mano; si no, el ultimo que se
 * vio (al volver de una pelea), salvo que el ya no pueda y otro si; si no, `peleonDeHoy`.
 */
export function turnoElegido(
  brutes: BruteProfile[],
  elegido: string | null,
  recordado: string | null,
  preferido?: string,
): Turno | null {
  const aMano = brutes.find((b) => b.slug === elegido);
  if (aMano !== undefined) return turnoDe(aMano);
  const ultimo = brutes.find((b) => b.slug === recordado);
  const deHoy = peleonDeHoy(brutes, preferido);
  if (ultimo === undefined) return deHoy;
  // Si nadie puede, se queda: igual le falta la gratis.
  const suyo = turnoDe(ultimo);
  return suyo.tipo === 'esperar' && deHoy?.tipo !== 'esperar' ? deHoy : suyo;
}

/** Bajo cada nombre del selector. */
export function textoSelector(brute: BruteProfile): string {
  if (brute.pendingLevelUp) return 'mejora lista';
  const quedan = brute.fightsLeftToday;
  if (quedan <= 0) return 'sin peleas';
  return quedan === 1 ? '1 pelea' : `${quedan} peleas`;
}

/** `nadiePuede`: a ninguno de los mios le queda nada por hacer hoy. */
export function tituloPelear(quedaGratis: boolean, nadiePuede: boolean): string {
  if (!nadiePuede) return 'A pelear';
  return quedaGratis ? 'Te queda una gratis' : 'Mañana, más';
}

/** Por que se recomienda ese rival. */
export function textoMotivo({ motivo, puesto }: Pick<Recomendada, 'motivo' | 'puesto'>): string {
  if (motivo === 'gratis') return 'Gratis hoy';
  return motivo === 'revancha'
    ? 'Revancha'
    : puesto === null
      ? 'Podio de ayer'
      : `Va ${puesto}.º hoy`;
}

const RAZON_PRECIO: Record<Precio, string> = {
  primero: 'va primero',
  podio: 'está en el podio',
  ayer: 'podio de ayer',
};

/** Lo que suma de mas ganarle, y por que. No es experiencia. */
export const textoPrecio = (precio: Precio): string =>
  `+${textoPuntos(PUNTOS_PRECIO)}, ${RAZON_PRECIO[precio]}`;

/** En una recomendada: la razon sobra si el motivo («Va 1.º hoy», «Podio de ayer») ya la dice. */
export function textoPrecioDe({
  motivo,
  puesto,
  precio,
}: Pick<Recomendada, 'motivo' | 'puesto' | 'precio'>): string | null {
  if (precio === null) return null;
  const yaDicha = motivo === 'puesto' && (precio !== 'ayer' || puesto === null);
  return yaDicha ? `+${textoPuntos(PUNTOS_PRECIO)}` : textoPrecio(precio);
}

/**
 * Los recomendados que valen al acabar un combate. Sin peleas, solo la gratis: la lista puede ser de
 * antes de gastar la ultima. `conRevancha`: a quien ya se le pide con su propio boton.
 */
export function retosDelFinal(
  lista: Recomendada[],
  quedan: number,
  conRevancha?: string,
): Recomendada[] {
  return lista.filter((r) => r.rival.slug !== conRevancha && (quedan > 0 || r.motivo === 'gratis'));
}

/** Cuantas peleas quedan, junto a «Buscar pelea». La gratis no gasta: se cuenta aparte. */
export function textoQuedan(quedan: number, gratis: boolean): string {
  if (quedan <= 0) return 'Te queda la gratis de hoy';
  const cuantas = quedan === 1 ? 'Te queda 1 pelea' : `Te quedan ${quedan} peleas`;
  return `${cuantas} ${gratis ? 'y una gratis' : 'hoy'}`;
}

/** Bajo el titulo de «A pelear», solo cuando ya no quedan peleas: cuando vuelven. */
export function razonDeHoy(turno: Turno, cuantos: number, quedaGratis = false): string | null {
  const { brute } = turno;
  // Puede pelear o elegir mejora: la tarjeta ya lo dice todo.
  if (turno.tipo !== 'esperar') return null;
  // La gratis del rival del dia: ya la anuncia el titulo.
  if (quedaGratis) return null;
  return cuantos > 1
    ? 'A medianoche tus peleones recuperan sus peleas y la tabla empieza de cero.'
    : `A medianoche tu ${segun(brute.appearance.gender, 'peleón', 'peleona')} recupera sus peleas y la tabla empieza de cero.`;
}

/** La racha de dias seguidos peleando, al lado de «A pelear». */
export function textoRacha({ seguidos, mejor, jugoHoy }: Me['dias']): string {
  if (seguidos === 0) return 'Pelea hoy y empieza una racha.';
  const llevas = seguidos === 1 ? '1 día' : `${seguidos} días seguidos`;
  if (!jugoHoy) return `${llevas}. Pelea hoy y van ${seguidos + 1}.`;
  if (mejor > seguidos) return `${llevas}. Récord: ${mejor}.`;
  return seguidos === 1 ? `${llevas}. Vuelve mañana y van 2.` : `${llevas}, tu récord.`;
}

/** Lo que le falta al mejor de los mios para el podio, o nada si ya esta. */
export function textoPodio(faltan: number | null): string | null {
  if (faltan === null || faltan === 0) return null;
  return `a ${textoPuntos(faltan)} del podio`;
}

/** Sin victorias no hay puesto aunque sobren puntos, y cualquiera da como poco `MINIMO`. */
const MINIMO = xpPorPelea(1 + NIVELES_ABAJO, 1, true);
export const bastaGanarUna = ({ wins, faltan }: Pick<Mio, 'wins' | 'faltan'>): boolean =>
  wins === 0 && faltan !== null && faltan <= MINIMO;

type Mio = Rankings['mios'][number];

export function textoTramo({ desde, hasta }: { desde: number; hasta: number | null }): string {
  return hasta === null ? `Nivel ${desde} o más` : `Niveles ${desde}-${hasta}`;
}

export function textoGanadas(n: number): string {
  return n === 1 ? '1 ganada' : `${n} ganadas`;
}

export function textoPuntos(n: number): string {
  return n === 1 ? '1 punto' : `${n} puntos`;
}

/** Junto a mi nombre, en la fila que va debajo de la tabla. */
export function etiquetaPropia(mio: Mio): string {
  const { rank, wins, faltan, appearance } = mio;
  // Con victorias y sin puesto: los que caben ya van por delante.
  if (rank === null && wins > 0) return 'ya entran dos tuyos';
  if (bastaGanarUna(mio)) return 'le basta ganar una';
  return textoPodio(faltan) ?? segun(appearance.gender, 'tu peleón', 'tu peleona');
}

/** Como voy en un tramo, bajo su nombre. Nada si no tengo a nadie ahi. */
export function textoMiTramo(mios: readonly Mio[], tramo: TramoId): string | null {
  const deAqui = mios.filter((m) => m.tramo === tramo);
  if (deAqui.length === 0) return null;
  const puesto = Math.min(...deAqui.map((m) => m.rank ?? Infinity));
  if (puesto <= PODIO) return `vas ${puesto}.º`;
  if (deAqui.some(bastaGanarUna)) return 'basta 1 ganada';
  const faltan = Math.min(...deAqui.map((m) => m.faltan ?? Infinity));
  if (faltan !== Infinity) return `a ${faltan} del podio`;
  if (puesto !== Infinity) return `vas ${puesto}.º`;
  return deAqui.some((m) => m.wins + m.losses > 0) ? 'sin puesto' : 'sin pelear';
}

/** Que tabla abrir: la del ultimo peleon visto, la del mejor de los mios o la mas movida. */
export function tramoInicial(
  { mios, tramos }: Pick<Rankings, 'mios' | 'tramos'>,
  visto: string | null,
): TramoId {
  const mio = mios.find((m) => m.slug === visto) ?? mios[0];
  return mio?.tramo ?? tramoMasMovido(tramos)?.id ?? 'bajo';
}

export function tramoMasMovido(tramos: Rankings['tramos']): Rankings['tramos'][number] | undefined {
  return [...tramos].sort((a, b) => b.participantes - a.participantes)[0];
}

/** Las cifras del dia, sin las que estan a cero. Enlazan las que se pueden ver en «Para ver». */
export function cifrasDeHoy({
  participantes,
  cifras,
}: Pick<Hoy, 'participantes' | 'cifras'>): { valor: number; texto: string; enlaza: boolean }[] {
  const cifra = (valor: number, uno: string, varios: string, enlaza = false) => ({
    valor,
    texto: valor === 1 ? uno : varios,
    enlaza,
  });
  return [
    cifra(participantes, 'peleón en la calle', 'peleones en la calle'),
    cifra(cifras.peleas, 'pelea', 'peleas'),
    cifra(cifras.batacazos, 'batacazo', 'batacazos', true),
    cifra(cifras.rachasCortadas, 'racha cortada', 'rachas cortadas', true),
  ].filter((c) => c.valor > 0);
}

/**
 * Cuanto esperar para pedir la tabla nueva. Al cierre, con un segundo de margen; si el
 * servidor aun no ha cambiado de dia (el reloj de aqui va adelantado) o fallo, se insiste
 * cada vez mas espaciado, hasta cinco minutos.
 */
export function esperaDeRenovar(cierre: number, ahora: number, intento: number): number {
  const hastaElCierre = cierre - ahora + 1000;
  if (intento === 0 && hastaElCierre > 0) return hastaElCierre;
  return Math.min(5 * 60_000, 5000 * 2 ** (Math.max(intento, 1) - 1));
}

/** «63,6 %», con un decimal: entre los primeros hay menos de un punto de diferencia. */
export const textoPorcentaje = (ganadas: number, perdidas: number): string =>
  `${((100 * ganadas) / Math.max(1, ganadas + perdidas)).toFixed(1).replace('.', ',')}\u00a0%`;
