/**
 * El ultimo peleon que se vio en la portada: al volver de una pelea se sigue con el, y
 * /competencia abre en su tabla. En memoria: al recargar se empieza de nuevo.
 */
let slug: string | null = null;

export const ultimoVisto = (): string | null => slug;
export const recordarVisto = (visto: string | null): void => {
  slug = visto;
};

/** Estado de un enlace a la portada: con quien abrirla, como si se hubiera elegido a mano. */
export interface ConPeleon {
  peleon: string;
}
export function peleonPedido(estado: unknown): string | null {
  if (typeof estado !== 'object' || estado === null || !('peleon' in estado)) return null;
  return typeof estado.peleon === 'string' ? estado.peleon : null;
}
