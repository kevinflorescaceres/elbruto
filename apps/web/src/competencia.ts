/** Lo que decide que se ve en /competencia y /ranking, sin React. */
import { PELEONES_POR_PERSONA, PODIO, type Cinta, type TramoId } from '@camorra/engine';
import type { FilaTramo, Rankings } from '@camorra/shared';
import { bastaGanarUna, textoPodio } from './portada.js';

type Mio = Rankings['mios'][number];

/** Los puestos del podio, del primero al tercero. Nulo: libre. */
export function podioDe(filas: readonly FilaTramo[]): (FilaTramo | null)[] {
  return Array.from({ length: PODIO }, (_, i) => filas[i] ?? null);
}

const PUESTO_DE_CINTA: Record<Cinta, string> = { oro: '1.º', plata: '2.º', bronce: '3.º' };

/** Lo que se lee en la cinta. Dice «ayer»: el puesto de hoy va en su propia ficha. */
export const puestoDeAyer = (cinta: Cinta): string => `${PUESTO_DE_CINTA[cinta]} ayer`;

export const textoCinta = (cinta: Cinta): string => `Cinta de ${cinta}: ${puestoDeAyer(cinta)}`;

/** Lo mismo con todas sus letras, para quien toca la cinta. */
export const explicaCinta = (cinta: Cinta): string =>
  `Quedó ${PUESTO_DE_CINTA[cinta]} en la competencia de ayer`;

/** «3 oros, 1 plata y 2 bronces», o nada si nunca ha hecho podio. */
export function textoPodios(podios: Record<Cinta, number>): string | null {
  const partes = (['oro', 'plata', 'bronce'] as const)
    .filter((c) => podios[c] > 0)
    .map((c) => `${podios[c]} ${c}${podios[c] === 1 ? '' : 's'}`);
  const ultima = partes.pop();
  if (ultima === undefined) return null;
  return partes.length === 0 ? ultima : `${partes.join(', ')} y ${ultima}`;
}

/** «Bajó al primero 3 veces», o nada si nunca. */
export function textoVecesPrimero(veces: number): string | null {
  if (veces === 0) return null;
  return `Bajó al primero ${veces} ${veces === 1 ? 'vez' : 'veces'}`;
}

/** De quien se cuenta como va: el ultimo visto o, si no es de este tramo, el mejor de ahi. */
export function miDelTramo(
  mios: readonly Mio[],
  tramo: TramoId,
  visto: string | null,
): Mio | undefined {
  const deAqui = mios.filter((m) => m.tramo === tramo);
  return deAqui.find((m) => m.slug === visto) ?? deAqui[0];
}

function leQuedan({ quedan, gratis }: Mio): string {
  if (quedan > 1) return `Le quedan ${quedan} ataques`;
  return gratis ? 'Le queda la gratis' : 'Le queda 1 ataque';
}

/**
 * Como va en la tabla, en una frase, y si atacar aun le sirve para el podio. `mios`, todos:
 * si ya van delante los que caben, el motivo es ese y no que le falten ataques.
 */
export function situacion(
  mio: Mio,
  mios: readonly Mio[],
): {
  texto: string;
  /** Para el movil, donde el tramo ya dice arriba cuanto le falta. */
  corto: string;
  puedeSubir: boolean;
} {
  const { rank, faltan, quedan, gratis, tramo } = mio;
  const conPuesto = mios.filter((m) => m.tramo === tramo && m.rank !== null).length;
  if (rank === null && faltan === null && conPuesto >= PELEONES_POR_PERSONA)
    return {
      texto: 'Ya van dos tuyos en la tabla, y solo entran dos.',
      corto: 'Ya van dos tuyos',
      puedeSubir: false,
    };
  const va = rank === null ? null : `Va ${rank}.º`;
  const cuantos = quedan > 1 ? `quedan ${quedan}` : gratis ? 'queda la gratis' : 'queda 1';
  if (faltan === 0)
    return quedan === 0
      ? {
          texto: `${va} y ya no le quedan ataques que cuenten.`,
          corto: `${va} · sin ataques`,
          puedeSubir: false,
        }
      : {
          texto: `${va}. ${leQuedan(mio)} para defenderlo.`,
          corto: `${va} · ${cuantos}`,
          puedeSubir: true,
        };
  if (bastaGanarUna(mio))
    return {
      texto: `Le basta ganar una para entrar al podio. ${leQuedan(mio)}.`,
      corto: 'Le basta 1 ganada',
      puedeSubir: true,
    };
  const lejos = textoPodio(faltan);
  if (lejos === null)
    return {
      texto: `${va === null ? '' : `${va}. `}Hoy ya no llega al podio.`,
      corto: va === null ? 'Hoy ya no llega' : `${va} · hoy no llega`,
      puedeSubir: false,
    };
  // Los puntos se juntan tambien perdiendo; el puesto, no.
  const donde =
    va !== null
      ? `${va}, ${lejos}`
      : `A${lejos.slice(1)}${mio.wins === 0 ? ', y tiene que ganar al menos una' : ''}`;
  return {
    texto: `${donde}. ${leQuedan(mio)}.`,
    corto: `${va ?? 'Sin puesto'} · ${cuantos}`,
    puedeSubir: true,
  };
}

/** Las filas seguidas del mismo nivel, juntas. El ranking ya viene ordenado por nivel. */
export function porNivel<T extends { level: number }>(
  filas: readonly T[],
): { nivel: number; filas: T[] }[] {
  const grupos: { nivel: number; filas: T[] }[] = [];
  for (const fila of filas) {
    const ultimo = grupos.at(-1);
    if (ultimo?.nivel === fila.level) ultimo.filas.push(fila);
    else grupos.push({ nivel: fila.level, filas: [fila] });
  }
  return grupos;
}
