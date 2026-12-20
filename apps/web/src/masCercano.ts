/** El indice del centro mas cercano al punto dado; en un empate, el primero. Sin centros, 0. */
export function masCercano(centros: readonly number[], punto: number): number {
  let mejor = 0;
  let distancia = Infinity;
  centros.forEach((centro, i) => {
    const d = Math.abs(centro - punto);
    if (d < distancia) {
      mejor = i;
      distancia = d;
    }
  });
  return mejor;
}
