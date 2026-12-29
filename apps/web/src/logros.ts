/** Como se cuenta cada logro. Cuanto pide cada nivel lo dice el motor. */
import {
  DERROTAS_DEL_ABUSO,
  getLogro,
  NIVEL_DEL_RECLUTA,
  RACHA_AGUAFIESTAS,
  type LogroId,
} from '@camorra/engine';

export const TEXTO_LOGRO: Record<LogroId, { nombre: string; que: string }> = {
  victorias: { nombre: 'Victorias', que: 'Ganar peleas. Suman todos tus peleones.' },
  racha: {
    nombre: 'Mejor racha',
    que: 'Victorias seguidas con un mismo peleón, atacando o defendiendo. Vale la mejor.',
  },
  defensa: { nombre: 'En tu casa no', que: 'Ganar cuando te atacan.' },
  matagigantes: { nombre: 'Matagigantes', que: 'Ganarle a un gigante.' },
  aguafiestas: {
    nombre: 'Aguafiestas',
    que: `Cortarle a otro una racha de ${RACHA_AGUAFIESTAS} o más victorias.`,
  },
  abuso: {
    nombre: 'Se acabó el abuso',
    que: `Ganarle a alguien que te había ganado ${DERROTAS_DEL_ABUSO} veces seguidas o más.`,
  },
  rasguno: { nombre: 'Ni un rasguño', que: 'Ganar sin que a tu peleón le quiten vida.' },
  podios: {
    nombre: 'Podios',
    que: 'Quedar entre los tres primeros de la competencia. Suman todos tus peleones.',
  },
  primero: { nombre: 'Primer lugar', que: 'Ganar la competencia del día.' },
  nivel: { nombre: 'Nivel', que: 'Hasta qué nivel has llevado a un peleón.' },
  dias: {
    nombre: 'Días seguidos',
    que: 'Atacar al menos una vez cada día, con el peleón que sea. Vale tu mejor marca.',
  },
  reclutas: { nombre: 'Reclutas', que: `Reclutas tuyos que llegan a nivel ${NIVEL_DEL_RECLUTA}.` },
};

/** En que orden y bajo que titulo salen. */
export const GRUPOS: readonly { titulo: string; logros: readonly LogroId[] }[] = [
  {
    titulo: 'Peleas',
    logros: [
      ...(['victorias', 'racha', 'defensa', 'matagigantes'] as const),
      ...(['aguafiestas', 'abuso', 'rasguno'] as const),
    ],
  },
  { titulo: 'Competencia', logros: ['podios', 'primero'] },
  { titulo: 'Constancia y reclutas', logros: ['nivel', 'dias', 'reclutas'] },
];

/** De una sola vez: sin peldanos que ensenar. */
export const esDeUnaVez = (id: LogroId): boolean => getLogro(id).niveles.length === 1;

const UNIDADES: Record<LogroId, readonly [uno: string, varios: string]> = {
  victorias: ['victoria', 'victorias'],
  racha: ['victoria seguida', 'victorias seguidas'],
  defensa: ['ataque aguantado', 'ataques aguantados'],
  matagigantes: ['gigante vencido', 'gigantes vencidos'],
  aguafiestas: ['racha cortada', 'rachas cortadas'],
  abuso: ['vez', 'veces'],
  rasguno: ['vez', 'veces'],
  podios: ['podio', 'podios'],
  primero: ['primer lugar', 'primeros lugares'],
  nivel: ['nivel', 'niveles'],
  dias: ['día seguido', 'días seguidos'],
  reclutas: [`recluta en nivel ${NIVEL_DEL_RECLUTA}`, `reclutas en nivel ${NIVEL_DEL_RECLUTA}`],
};

/** «10.000», con punto; en español los de cuatro cifras van seguidos: «1000». */
export const cifra = (n: number): string => n.toLocaleString('es');

/** Lo que pide un nivel (desde 1): «5 victorias seguidas», o el nombre si es de una sola vez. */
export function metaDe(id: LogroId, nivel: number): string {
  if (esDeUnaVez(id)) return TEXTO_LOGRO[id].nombre;
  const pide = getLogro(id).niveles[nivel - 1] ?? 0;
  if (id === 'nivel') return `Nivel ${pide}`;
  return `${cifra(pide)} ${UNIDADES[id][pide === 1 ? 0 : 1]}`;
}

/** Los de una pelea en una frase. De cada logro, solo el nivel mas alto. */
export function fraseDeLogros(nuevos: readonly { logro: LogroId; nivel: number }[]): string | null {
  const altos = new Map<LogroId, number>();
  for (const { logro, nivel } of nuevos) altos.set(logro, Math.max(nivel, altos.get(logro) ?? 0));
  const textos = [...altos].map(([logro, nivel]) =>
    esDeUnaVez(logro) ? `«${metaDe(logro, nivel)}»` : metaDe(logro, nivel),
  );
  const ultimo = textos.pop();
  if (ultimo === undefined) return null;
  return textos.length === 0 ? `Logro: ${ultimo}.` : `Logros: ${textos.join(', ')} y ${ultimo}.`;
}
