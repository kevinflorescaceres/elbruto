/**
 * Las decisiones de la portada de quien ya juega, sin React: a que peleon
 * lleva el boton y cuanto le falta para el podio de hoy.
 */
import type { BruteProfile, Hoy, Me } from '@camorra/shared';

export type Turno =
  | { tipo: 'pelear'; brute: BruteProfile }
  | { tipo: 'mejora'; brute: BruteProfile }
  | { tipo: 'esperar'; brute: BruteProfile };

/**
 * El peleon del boton unico. Primero el que puede pelear ya (mas peleas por
 * delante y, a igualdad, mas nivel); si ninguno, el que tiene una mejora por
 * elegir, que es lo que le desbloquea. Si no, el primero, a esperar al dia siguiente.
 * `preferido` es el que ya va en la tabla de hoy: si puede pelear, va el, para que
 * el boton y «Tu dia» hablen del mismo peleon.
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
 * El segundo de «A pelear», si otro tiene algo que hacer. Primero el de una mejora
 * por elegir, que sin avisar se queda parado; si no, el siguiente que puede pelear.
 */
export function otroDeHoy(brutes: BruteProfile[], turno: Turno): BruteProfile | null {
  const resto = brutes.filter((b) => b.slug !== turno.brute.slug);
  const conMejora = resto.find((b) => b.pendingLevelUp);
  if (conMejora !== undefined) return conMejora;
  const siguiente = peleonDeHoy(resto);
  return siguiente?.tipo === 'pelear' ? siguiente.brute : null;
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

/**
 * Por que el boton lleva a este peleon, en una frase bajo el titulo: sin ella la
 * tarjeta parecia una ficha suelta entre la tabla y las peleas para ver.
 */
export function razonDeHoy(
  turno: Turno,
  mios: FilaHoy[],
  cuantos: number,
  quedaGratis = false,
): string {
  const { brute } = turno;
  const [el, lo, peleon] =
    brute.appearance.gender === 'female' ? ['ella', 'la', 'peleona'] : ['él', 'lo', 'peleón'];
  if (turno.tipo === 'mejora') {
    return `${brute.name} ha subido de nivel: elige su mejora y vuelve a la calle.`;
  }
  if (turno.tipo === 'esperar') {
    // La tarjeta ya dice que no le quedan: aqui, lo que pasa despues. La pelea gratis
    // contra su rival del dia no cuenta, y esta abajo: si queda, se avisa aqui.
    if (quedaGratis) {
      return `A ${brute.name} le queda una pelea que no gasta: la de su rival del día, abajo en «Tu día».`;
    }
    return cuantos > 1
      ? 'A medianoche tus peleones recuperan sus peleas y la tabla empieza de cero.'
      : `A medianoche tu ${peleon} recupera sus peleas y la tabla empieza de cero.`;
  }
  const fila = mios.find((f) => f.slug === brute.slug);
  if (fila !== undefined) {
    return `${brute.name} va ${fila.rank}.º hoy. Cada victoria ${lo} sube en la tabla.`;
  }
  return cuantos > 1
    ? `${brute.name} es quien más peleas tiene por delante. Sus victorias cuentan para la tabla de hoy.`
    : `${brute.name} todavía no ha peleado hoy. Con una victoria, ${el} también sale en la tabla.`;
}

/** La racha de dias seguidos peleando, dicha en una frase. */
export function textoDias(dias: Me['dias']): string {
  const { seguidos, mejor, jugoHoy } = dias;
  const record = mejor > seguidos ? ` Tu mejor racha: ${mejor} días.` : '';
  if (seguidos === 0) return `Pelea hoy y empieza una racha de días seguidos.${record}`;
  if (!jugoHoy) {
    const llevas = seguidos === 1 ? 'Ayer peleaste' : `Llevas ${seguidos} días seguidos peleando`;
    return `${llevas}. Pelea hoy para no perder la racha.${record}`;
  }
  if (seguidos === 1) return `Hoy empieza tu racha: vuelve mañana y van dos días.${record}`;
  return `Hoy ya cuenta: llevas ${seguidos} días seguidos peleando.${record}`;
}
