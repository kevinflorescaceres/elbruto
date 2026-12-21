/**
 * Las decisiones de la portada de quien ya juega, sin React: a que peleon
 * lleva el boton y cuanto le falta para el podio de hoy.
 */
import type { BruteProfile, Hoy, Me } from '@camorra/shared';
import { segun } from './genero.js';

export type Turno =
  | { tipo: 'pelear'; brute: BruteProfile }
  | { tipo: 'mejora'; brute: BruteProfile }
  | { tipo: 'esperar'; brute: BruteProfile };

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

/** Bajo el titulo de «A pelear», solo cuando no se puede pelear sin mas: que hacer o cuando. */
export function razonDeHoy(turno: Turno, cuantos: number, quedaGratis = false): string | null {
  const { brute } = turno;
  // Puede pelear: la tarjeta ya lo dice todo.
  if (turno.tipo === 'pelear') return null;
  if (turno.tipo === 'mejora') {
    return `${brute.name} ha subido de nivel: elige su mejora y vuelve a la calle.`;
  }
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
