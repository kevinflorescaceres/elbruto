import { puedeAtacar } from './emparejamiento.js';

// A quien conviene atacar, para la portada: hasta tres rivales, cada uno con su motivo.

/** Cuantas de las ultimas peleas se miran para buscar una revancha. */
export const RECOMENDADAS_PELEAS = 50;

export type MotivoRecomendada = 'gratis' | 'revancha' | 'puesto';

export interface Recomendada {
  slug: string;
  motivo: MotivoRecomendada;
  /** Su puesto en la tabla de hoy, solo con el motivo `puesto`. */
  puesto: number | null;
}

export interface DatosRecomendadas {
  slug: string;
  nivel: number;
  quedanPeleas: boolean;
  mejoraPendiente: boolean;
  /** Su rival del dia, si aun no ha usado la pelea gratis. */
  gratis: string | null;
  /**
   * Contra quien peleo, atacara quien atacara, de la mas reciente a la mas antigua.
   * `propio`, aqui y en la tabla: de su mismo guardian, no se puede atacar. Un rival de
   * antes pasa a serlo al reclamarlo con su enlace o al entrar en la cuenta.
   */
  peleas: readonly { rival: string; nivelRival: number; gano: boolean; propio: boolean }[];
  /** Su tabla del dia, la de su tramo, en orden de puesto y solo los que tienen uno. */
  tabla: readonly { slug: string; level: number; rank: number; wins: number; propio: boolean }[];
  /** Los que ya se ofrecen en otro sitio de la pantalla. La gratis sale igual. */
  excluir: readonly string[];
}

/** El ultimo que le gano, si despues no se la ha devuelto. */
function revancha(
  { nivel, peleas }: DatosRecomendadas,
  vetados: ReadonlySet<string>,
): string | null {
  const vistos = new Set<string>();
  for (const { rival, nivelRival, gano, propio } of peleas) {
    if (vistos.has(rival)) continue;
    vistos.add(rival);
    if (!gano && !propio && !vetados.has(rival) && puedeAtacar(nivel, nivelRival)) return rival;
  }
  return null;
}

/**
 * El mas cercano por encima en la tabla de hoy, no el primero: es al que tiene a tiro,
 * y al lider no le llueven los ataques de todos.
 */
function porEncima({ slug, nivel, tabla }: DatosRecomendadas, vetados: ReadonlySet<string>) {
  const mio = tabla.find((f) => f.slug === slug)?.rank ?? Infinity;
  return tabla
    .filter(
      (f) =>
        f.rank < mio &&
        f.wins > 0 &&
        !f.propio &&
        !vetados.has(f.slug) &&
        puedeAtacar(nivel, f.level),
    )
    .at(-1);
}

export function elegirRecomendadas(datos: DatosRecomendadas): Recomendada[] {
  if (datos.mejoraPendiente) return [];
  const salen: Recomendada[] = [];
  const vetados = new Set(datos.excluir);
  if (datos.gratis !== null) {
    salen.push({ slug: datos.gratis, motivo: 'gratis', puesto: null });
    vetados.add(datos.gratis);
  }
  if (!datos.quedanPeleas) return salen;
  const quien = revancha(datos, vetados);
  if (quien !== null) {
    salen.push({ slug: quien, motivo: 'revancha', puesto: null });
    vetados.add(quien);
  }
  const fila = porEncima(datos, vetados);
  if (fila !== undefined) salen.push({ slug: fila.slug, motivo: 'puesto', puesto: fila.rank });
  return salen;
}
