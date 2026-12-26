/**
 * Lo que se puede elegir en el editor de aspecto: por cada campo de la apariencia, los
 * valores que se dibujan distintos, con su nombre. Una variante nueva en `parts.ts` entra
 * tambien aqui (`opciones.test.ts` falla si falta).
 */
import { RANGOS_APARIENCIA, type AparienciaElegida, type Appearance } from '@camorra/engine';
import { ATUENDOS, PIELES_RETIRADAS } from './parts.js';

/** Con todos los campos, sexo incluido (`aparienciaCompleta` del motor). */
export type Aspecto = Required<Appearance>;
export type CampoAspecto = keyof AparienciaElegida;

export interface Opcion {
  valor: number;
  nombre: string;
}

export interface GrupoAspecto {
  id: 'cuerpo' | 'cara' | 'pelo' | 'ropa';
  titulo: string;
  campos: { campo: CampoAspecto; titulo: string }[];
}

export const GRUPOS_ASPECTO: readonly GrupoAspecto[] = [
  {
    id: 'cuerpo',
    titulo: 'Cuerpo',
    campos: [
      { campo: 'body', titulo: 'Complexión' },
      { campo: 'skinColor', titulo: 'Piel' },
    ],
  },
  {
    id: 'cara',
    titulo: 'Cara',
    campos: [
      { campo: 'head', titulo: 'Forma' },
      { campo: 'brow', titulo: 'Cejas' },
      { campo: 'mouth', titulo: 'Boca' },
      { campo: 'mark', titulo: 'Marca' },
    ],
  },
  {
    id: 'pelo',
    titulo: 'Pelo',
    campos: [
      { campo: 'hair', titulo: 'Peinado' },
      { campo: 'hairColor', titulo: 'Color' },
      { campo: 'beard', titulo: 'Barba' },
    ],
  },
  {
    id: 'ropa',
    titulo: 'Ropa',
    campos: [
      { campo: 'outfit', titulo: 'Atuendo' },
      { campo: 'clothColor', titulo: 'Color' },
      { campo: 'clothColor2', titulo: 'Segundo color' },
    ],
  },
];

/** La boca mellada: en reposo es la sonrisa, asi que se ensena riendo. */
export const BOCA_MELLADA = 3;

const numerar = (nombres: readonly string[]): Opcion[] =>
  nombres.map((nombre, valor) => ({ valor, nombre }));

/** Las pieles de la mas clara a la mas oscura, sin las retiradas. */
const PIELES = [5, 0, 6, 1, 7, 8, 2, 3];
const COLORES_ROPA = numerar([
  'Café',
  'Azul',
  'Verde',
  'Frambuesa',
  'Morado',
  'Oliva',
  'Verde azulado',
  'Burdeo',
]);

const FIJAS: Record<Exclude<CampoAspecto, 'hair' | 'beard' | 'clothColor2'>, Opcion[]> = {
  // De menos a mas.
  body: [
    { valor: 0, nombre: 'Delgada' },
    { valor: 2, nombre: 'Media' },
    { valor: 1, nombre: 'Ancha' },
  ],
  skinColor: PIELES.map((valor, i) => ({ valor, nombre: `Tono ${i + 1} de ${PIELES.length}` })),
  head: numerar(['Redonda', 'Cuadrada', 'Alargada', 'Ancha']),
  brow: numerar(['Rectas', 'Enojadas', 'Arqueadas', 'Partida']),
  mouth: numerar(['Sonrisa', 'De lado', 'Seria', 'Mellada']),
  // Del 0 al 2 son vacias: se ofrece una.
  mark: [
    { valor: 0, nombre: 'Ninguna' },
    { valor: 3, nombre: 'Chirlo' },
    { valor: 4, nombre: 'Parche' },
    { valor: 5, nombre: 'Cintillo' },
  ],
  hairColor: numerar(['Negro', 'Castaño', 'Castaño claro', 'Rubio', 'Cano', 'Colorín']),
  outfit: ATUENDOS.map(({ nombre }, valor) => ({
    valor,
    nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
  })),
  clothColor: COLORES_ROPA,
};

const PEINADOS = numerar(['Rapado', 'Greñas', 'Cresta', 'Melena', 'Coleta', 'Calvo']);
const PEINADOS_MUJER = numerar([
  'Moño',
  'Trenza',
  'Coletas',
  'Melena con chasquilla',
  'Media melena',
  'Coleta alta',
]);
const BARBAS = numerar([
  'Sin barba',
  'Chivita',
  'Bigote',
  'Patillas',
  'Barba corta',
  'Barba larga',
]);

/** Las opciones de un campo para este aspecto. Vacia si con el no se dibuja. */
export function opcionesDe(campo: CampoAspecto, a: Aspecto): readonly Opcion[] {
  if (campo === 'hair') return a.gender === 'female' ? PEINADOS_MUJER : PEINADOS;
  // La barba guardada se conserva, por si vuelve a ser hombre.
  if (campo === 'beard') return a.gender === 'female' ? [] : BARBAS;
  // Del mismo color que la ropa, la faja se perderia: el arte pinta la siguiente.
  if (campo === 'clothColor2') return COLORES_ROPA.filter((o) => o.valor !== a.clothColor);
  return FIJAS[campo];
}

/** La opcion que se le ve puesta: varios valores guardados se pintan igual (ver `lookFrom`). */
export function marcada(campo: CampoAspecto, a: Aspecto): number {
  const valor = a[campo];
  if (campo === 'mark') return valor < 3 ? 0 : valor;
  if (campo === 'skinColor') return PIELES_RETIRADAS[valor] ?? valor;
  if (campo === 'clothColor2' && valor === a.clothColor)
    return (valor + 1) % (RANGOS_APARIENCIA.clothColor2 + 1);
  return valor;
}

const CAMPOS = GRUPOS_ASPECTO.flatMap((g) => g.campos.map((c) => c.campo));

/** Se ven iguales, aunque guarden numeros distintos. */
export const seVenIguales = (a: Aspecto, b: Aspecto): boolean =>
  a.gender === b.gender &&
  CAMPOS.every((c) => opcionesDe(c, a).length === 0 || marcada(c, a) === marcada(c, b));

/** Otra opcion de un solo campo, siempre distinta de la puesta: si no, pareceria que no hizo nada. */
export function alAzarUno(
  campo: CampoAspecto,
  a: Aspecto,
  rnd: () => number = Math.random,
): Aspecto {
  const otras = opcionesDe(campo, a).filter((o) => o.valor !== marcada(campo, a));
  const elegida = otras[Math.floor(rnd() * otras.length)];
  return elegida === undefined ? a : { ...a, [campo]: elegida.valor };
}

/** Como se llama lo que lleva puesto. */
export const nombrePuesto = (campo: CampoAspecto, a: Aspecto): string =>
  opcionesDe(campo, a).find((o) => o.valor === marcada(campo, a))?.nombre ?? '';

/** Otro aspecto entero con el mismo sexo. La mitad, sin marca, como los que salen del nombre. */
export function alAzar(a: Aspecto, rnd: () => number = Math.random): Aspecto {
  const nuevo = { ...a };
  for (const campo of CAMPOS) {
    const opciones = opcionesDe(campo, nuevo);
    const elegida = opciones[Math.floor(rnd() * opciones.length)];
    if (elegida !== undefined) nuevo[campo] = elegida.valor;
  }
  if (rnd() < 0.5) nuevo.mark = 0;
  return nuevo;
}
