/**
 * Si el juego esta en mantenimiento, segun lo que contesta la API. No hay pagina que avise a
 * quien ya lo tenia abierto: se nota en la primera llamada que falla (`api.ts`).
 */
let activo = false;
const oyentes = new Set<() => void>();

export const enMantenimiento = (): boolean => activo;

export function seguirMantenimiento(alCambiar: () => void): () => void {
  oyentes.add(alCambiar);
  return () => oyentes.delete(alCambiar);
}

/**
 * Con cada respuesta. `cuerpo` es nulo si no era JSON: asi se distingue el 503 de kamal-proxy,
 * que manda su pagina, de los de la app (sin correo, sin nombres), que explican su `error`.
 */
export function apuntarRespuesta(estado: number, cuerpo: unknown): void {
  // Otra respuesta sin JSON (un 502 a mitad del corte) no dice que haya vuelto.
  const ahora = estado === 503 && cuerpo === null ? true : cuerpo !== null ? false : activo;
  if (ahora === activo) return;
  activo = ahora;
  oyentes.forEach((avisar) => avisar());
}
