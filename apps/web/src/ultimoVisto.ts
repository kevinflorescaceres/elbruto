/**
 * El ultimo peleon que se vio en la portada: al volver de una pelea se sigue con el, y
 * /ranking abre en su tabla. En memoria: al recargar se empieza de nuevo.
 */
let slug: string | null = null;

export const ultimoVisto = (): string | null => slug;
export const recordarVisto = (visto: string | null): void => {
  slug = visto;
};
