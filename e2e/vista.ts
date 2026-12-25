/**
 * La fecha de novedades vista de un jugador que vuelve: anterior a toda novedad.
 * En la primera visita (sin fecha) no salen novedades, asi que las pruebas que
 * las quieren ver parten de esta.
 */
export const VISTA_VIEJA = { name: 'camorra:novedades-vista', value: '2000-01-01' };

/** El saludo de Navidad ya visto: sale antes que las novedades (se va con `navidad.ts`). */
export const SALUDO_VISTO = { name: 'camorra:saludo-navidad-2026', value: '1' };
