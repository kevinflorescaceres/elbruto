/**
 * Ordenar y buscar en «Mis peleones». Puro salvo el almacen, que se inyecta.
 *
 * Todo en el cliente: /api/me ya trae la lista entera, por orden de creacion.
 * Por eso el indice en la lista hace de fecha de creacion (el perfil no la trae)
 * y sirve de desempate estable en todos los ordenes.
 */
import type { BruteProfile } from '@camorra/shared';
import { almacenPorDefecto, type Almacen } from './almacen.js';

/**
 * Cada orden con su sentido natural primero y el invertido despues, contados
 * para el jugador: el boton de invertir ensena el que esta puesto.
 */
export const ORDENES = [
  { id: 'jugar', texto: 'Por jugar', sentidos: ['Pendientes primero', 'Pendientes al final'] },
  { id: 'nivel', texto: 'Por nivel', sentidos: ['Mayor a menor', 'Menor a mayor'] },
  { id: 'nombre', texto: 'Por nombre', sentidos: ['De la A a la Z', 'De la Z a la A'] },
  { id: 'victorias', texto: 'Por victorias', sentidos: ['Más a menos', 'Menos a más'] },
  { id: 'racha', texto: 'Por racha', sentidos: ['Mejor a peor', 'Peor a mejor'] },
  {
    id: 'antiguedad',
    texto: 'Por antigüedad',
    sentidos: ['Más antiguos primero', 'Más nuevos primero'],
  },
] as const;

export type Orden = (typeof ORDENES)[number]['id'];

/** El orden y si va al reves de su sentido natural. */
export interface Eleccion {
  orden: Orden;
  inversa: boolean;
}

/** Lo que busca quien vuelve cada dia: que le queda por hacer. */
export const ORDEN_POR_DEFECTO: Orden = 'jugar';

/** Con menos peleones, los controles estorban mas de lo que ayudan. */
export const MINIMO_PARA_ORDENAR = 5;

const CLAVE = 'camorra:orden-peleones';

/** El texto del sentido que esta puesto: «Mayor a menor», «De la Z a la A». */
export function sentido({ orden, inversa }: Eleccion): string {
  const o = ORDENES.find((x) => x.id === orden) ?? ORDENES[0];
  return o.sentidos[inversa ? 1 : 0];
}

/** Mayor primero en el sentido natural. */
type Clave = (b: BruteProfile) => number;

const CLAVES: Record<Exclude<Orden, 'nombre' | 'antiguedad'>, Clave[]> = {
  // Mejora pendiente antes que nada: hasta elegirla no puede pelear.
  jugar: [(b) => (b.pendingLevelUp ? 1 : 0), (b) => b.fightsLeftToday],
  nivel: [(b) => b.level, (b) => b.xp],
  victorias: [(b) => b.wins],
  racha: [(b) => b.racha ?? 0],
};

const nombre = new Intl.Collator('es', { sensitivity: 'base' });

/**
 * Invertir da la vuelta al criterio, no a la lista: los empates siguen por
 * orden de creacion, y en la racha los que no tienen (nula) siguen al final.
 */
export function ordenarPeleones(
  brutes: readonly BruteProfile[],
  orden: Orden,
  inversa = false,
): BruteProfile[] {
  const signo = inversa ? -1 : 1;
  const conIndice = brutes.map((brute, i) => ({ brute, i }));
  conIndice.sort((a, b) => {
    if (orden === 'antiguedad') return signo * (a.i - b.i);
    if (orden === 'nombre') return signo * nombre.compare(a.brute.name, b.brute.name) || a.i - b.i;
    if (orden === 'racha') {
      const sinA = a.brute.racha === null;
      const sinB = b.brute.racha === null;
      if (sinA !== sinB) return sinA ? 1 : -1;
    }
    for (const clave of CLAVES[orden]) {
      const d = clave(b.brute) - clave(a.brute);
      if (d !== 0) return signo * d;
    }
    return a.i - b.i;
  });
  return conIndice.map((x) => x.brute);
}

/** Minusculas y sin tildes: «matias» encuentra a «Matías» y «puñe» a «Puñetas». */
function plano(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();
}

export function filtrarPeleones(brutes: readonly BruteProfile[], texto: string): BruteProfile[] {
  const buscado = plano(texto);
  if (buscado === '') return [...brutes];
  return brutes.filter((b) => plano(b.name).includes(buscado));
}

/** Cuantos se ven en cada tanda; despues, todos. Pares: en el escritorio van de a dos por fila. */
const TANDAS = [6, 12];

/** Cuantos peleones de la lista se ven en esa tanda. No se corta para esconder uno solo. */
export function cuantosSeVen(total: number, tanda: number): number {
  const tope = TANDAS[tanda] ?? total;
  return total - tope <= 1 ? total : tope;
}

function esOrden(valor: string | undefined): valor is Orden {
  return ORDENES.some((o) => o.id === valor);
}

/** Se guarda como `nivel` o `nivel:inversa`. Cualquier otra cosa, el de por defecto. */
export function leerOrden(almacen: Almacen | null = almacenPorDefecto()): Eleccion {
  const defecto: Eleccion = { orden: ORDEN_POR_DEFECTO, inversa: false };
  try {
    const [orden, resto, ...mas] = (almacen?.getItem(CLAVE) ?? '').split(':');
    if (!esOrden(orden) || mas.length > 0) return defecto;
    if (resto === undefined) return { orden, inversa: false };
    return resto === 'inversa' ? { orden, inversa: true } : defecto;
  } catch {
    return defecto;
  }
}

export function guardarOrden(
  { orden, inversa }: Eleccion,
  almacen: Almacen | null = almacenPorDefecto(),
): void {
  try {
    almacen?.setItem(CLAVE, inversa ? `${orden}:inversa` : orden);
  } catch {
    // Modo privado o almacen lleno: el orden dura lo que la pagina.
  }
}
