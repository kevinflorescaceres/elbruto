// A quien se puede atacar. El rango solo se abre hacia arriba: atacar a alguien
// dos niveles por detras seria abusar de los debiles, pero buscar a uno que va
// por delante es un riesgo que el jugador elige.

/** Niveles por debajo del atacante que aun se pueden atacar. */
export const NIVELES_ABAJO = 1;
/** Niveles por encima del atacante que aun se pueden atacar. */
export const NIVELES_ARRIBA = 3;
/** Diferencia desde la que un rival cuenta como gigante. */
export const GIGANTE_DESDE = 2;

export function puedeAtacar(miNivel: number, nivelRival: number): boolean {
  const diferencia = nivelRival - miNivel;
  return diferencia >= -NIVELES_ABAJO && diferencia <= NIVELES_ARRIBA;
}

export function esGigante(miNivel: number, nivelRival: number): boolean {
  return nivelRival - miNivel >= GIGANTE_DESDE;
}
