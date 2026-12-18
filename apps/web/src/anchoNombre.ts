/**
 * Cuanto ocupa un nombre en Alegreya negrita, en em (1 = el tamano de la letra).
 * Con eso el CSS achica la letra justo lo que hace falta para que quepa en una
 * linea, sin medir en el navegador ni esperar a que cargue la fuente.
 *
 * Anchos medidos en centesimas de em, redondeados hacia arriba por grupos.
 */
const GRUPOS: readonly (readonly [letras: string, centesimas: number])[] = [
  ["iljI' ", 30],
  ['-1ftJ', 37],
  ['crsz_', 46],
  ['aegvxy0235679', 51],
  ['bdhknopqu48FPLS', 57],
  ['ABCEKRTUVYZ', 66],
  ['DGHNOQXw', 75],
  ['mMW', 96],
];

export function anchoNombre(nombre: string): number {
  // Sin tildes: no cambian el ancho de la letra.
  const letras = [...nombre.normalize('NFD').replace(/\p{M}/gu, '')];
  const total = letras.reduce(
    // Un alfabeto que no esta en la tabla se cuenta ancho: mejor chico que partido.
    (suma, letra) => suma + (GRUPOS.find(([grupo]) => grupo.includes(letra))?.[1] ?? 100),
    0,
  );
  return total / 100;
}
