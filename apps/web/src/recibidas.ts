/** Que ataques recibidos dan pie a la revancha, sin React. */
import type { AvisoPeleas, BruteProfile } from '@camorra/shared';

export type PeleaRecibida = AvisoPeleas['peleas'][number];

/** Los que se ensenan de entrada en «Mientras no estabas»; el resto, tras «Ver mas». */
export const ATAQUES_VISIBLES = 3;

const CLAVE = 'camorra:ataques-desde';

/** Desde cuando ensena ataques esta pestana: los de otro dia siguen ahi al volver de ver uno. */
export function ataquesDesde(): string | null {
  try {
    return window.sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function recordarAtaques(peleas: PeleaRecibida[]): void {
  const primera = peleas.at(-1);
  if (primera === undefined) return;
  try {
    // Un milisegundo antes: el servidor da las posteriores a la fecha.
    const desde = new Date(new Date(primera.createdAt).getTime() - 1).toISOString();
    window.sessionStorage.setItem(CLAVE, desde);
  } catch {
    // Sin almacen, los de otro dia se van al volver.
  }
}

/**
 * Los ids de las peleas con boton de «Revancha»: las que perdi contra alguien a
 * quien mi peleon puede atacar ahora mismo. Vienen de la mas reciente a la mas
 * antigua y solo cuenta la ultima de cada pareja: tres derrotas contra el mismo no
 * son tres botones, y si la ultima se la gane ya esta cobrada.
 */
export function conRevancha(peleas: PeleaRecibida[], brutes: BruteProfile[]): Set<string> {
  const miradas = new Set<string>();
  const salen = new Set<string>();
  for (const p of peleas) {
    const pareja = `${p.mio.slug}|${p.rival.slug}`;
    if (miradas.has(pareja)) continue;
    miradas.add(pareja);
    const mio = brutes.find((b) => b.slug === p.mio.slug);
    if (mio === undefined || mio.pendingLevelUp || mio.fightsLeftToday <= 0) continue;
    if (!p.gane && p.atacable && !p.cobrada) salen.add(p.id);
  }
  return salen;
}

/** Los rivales con su «Revancha» a la vista para ese peleon: no se recomiendan otra vez. */
export function rivalesConRevancha(
  peleas: PeleaRecibida[],
  brutes: BruteProfile[],
  slug: string,
): string[] {
  const salen = conRevancha(peleas, brutes);
  return peleas
    .slice(0, ATAQUES_VISIBLES)
    .filter((p) => p.mio.slug === slug && salen.has(p.id))
    .map((p) => p.rival.slug);
}
