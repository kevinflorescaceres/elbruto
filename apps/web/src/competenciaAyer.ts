/** Los textos de «La competencia de ayer», sin React. */
import type { AvisoCompetencia } from '@camorra/shared';

type Resultado = AvisoCompetencia['resultados'][number];
type PodioPasado = AvisoCompetencia['podios'][number];

/** Los que se ven sin pedir mas. */
export const RESULTADOS_VISIBLES = 3;

export function textoBalance({
  ganadas,
  perdidas,
}: Pick<Resultado, 'ganadas' | 'perdidas'>): string {
  return `${ganadas} ${ganadas === 1 ? 'ganada' : 'ganadas'}, ${perdidas} ${perdidas === 1 ? 'perdida' : 'perdidas'}`;
}

export const textoPuesto = ({ puesto }: Pick<Resultado, 'puesto'>): string =>
  puesto === null ? 'Sin puesto' : `Quedó ${puesto}.º`;

const DIA = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', timeZone: 'UTC' });

/** «ayer» o «el miércoles 23». `ayer` es el dia que cuenta el aviso. */
export function textoDia(dia: string, ayer: string): string {
  if (dia === ayer) return 'ayer';
  const partes = DIA.formatToParts(new Date(`${dia}T00:00:00Z`));
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `el ${parte('weekday')} ${parte('day')}`;
}

export const textoPodioPasado = ({ dia, puesto }: PodioPasado, ayer: string): string =>
  `quedó ${puesto}.º ${textoDia(dia, ayer)}`;
