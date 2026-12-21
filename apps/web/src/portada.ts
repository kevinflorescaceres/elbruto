/**
 * Las decisiones de la portada de quien ya juega, sin React: a que peleon
 * lleva el boton y cuanto le falta para el podio de hoy.
 */
import type { BruteProfile, Hoy, Me, Recomendada } from '@camorra/shared';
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
  return motivo === 'revancha' ? 'Revancha' : `Va ${puesto}.º hoy`;
}

export const PODIO = 3;

export type FilaHoy = Hoy['mios'][number];

/**
 * Cuantas victorias mas le hacen falta al mejor de los mios para entrar en el
 * podio de hoy. 0 si ya esta; null si todavia no ha peleado hoy. A igualdad de
 * victorias manda tener menos derrotas, asi que a veces basta con empatar.
 */
export function victoriasParaPodio(hoy: Pick<Hoy, 'ranking' | 'mios'>): number | null {
  const mio = hoy.mios[0];
  if (mio === undefined) return null;
  if (mio.rank <= PODIO && mio.wins > 0) return 0;
  const tercero = hoy.ranking.filter((f) => f.slug !== mio.slug)[PODIO - 1];
  // Hay sitio libre en el podio: con una victoria (o la que ya tiene) entra.
  if (tercero === undefined) return mio.wins > 0 ? 0 : 1;
  const empatar = tercero.wins - mio.wins;
  return Math.max(1, mio.losses < tercero.losses ? empatar : empatar + 1);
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
  return faltan === 1 ? 'a una victoria del podio' : `a ${faltan} victorias del podio`;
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
