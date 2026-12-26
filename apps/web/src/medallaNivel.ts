/**
 * La forma de la medalla del nivel (`MedallaNivel.tsx`): cambia al llegar a cada escalon y cada
 * vez es mas elaborada. Mas seguidos al principio, que es donde se juega casi todo. Puro.
 */
export const ESCALONES = [
  { desde: 1, forma: 'disco' },
  { desde: 3, forma: 'hexagono' },
  { desde: 5, forma: 'octagono' },
  { desde: 8, forma: 'escudo' },
  { desde: 12, forma: 'escudo-dorado' },
  { desde: 16, forma: 'estrella' },
  { desde: 21, forma: 'estrella-dorada' },
  { desde: 26, forma: 'sol' },
] as const;

export type FormaMedalla = (typeof ESCALONES)[number]['forma'];

export const formaDe = (nivel: number): FormaMedalla =>
  ESCALONES.filter((e) => nivel >= e.desde).at(-1)?.forma ?? 'disco';

/** Vertices de un poligono centrado en 0,0, con uno arriba. Con `r2`, una estrella. */
export function puntas(cuantas: number, r: number, r2 = r, giro = -90): string {
  const paso = r2 === r ? 360 / cuantas : 180 / cuantas;
  const total = r2 === r ? cuantas : cuantas * 2;
  return Array.from({ length: total }, (_, i) => {
    const a = ((giro + i * paso) * Math.PI) / 180;
    const radio = i % 2 === 0 ? r : r2;
    return `${(radio * Math.cos(a)).toFixed(2)},${(radio * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}
