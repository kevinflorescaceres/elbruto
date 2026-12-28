/** El premio del podio de ayer: la cinta que se lleva un dia, y quien gano. */
import { Link } from 'react-router';
import type { Cinta as Metal } from '@camorra/engine';
import type { Rankings } from '@camorra/shared';
import { puestoDeAyer, textoCinta } from './competencia.js';
import { segun } from './genero.js';

/** Una escarapela en su metal, con «1.º ayer» al lado. `compacta`: solo el dibujo. */
export function Cinta({ cinta, compacta = false }: { cinta: Metal | null; compacta?: boolean }) {
  if (cinta === null) return null;
  return (
    <span className="cinta" data-metal={cinta} title={compacta ? textoCinta(cinta) : undefined}>
      <Escarapela metal={cinta} />
      {!compacta && <span aria-hidden="true">{puestoDeAyer(cinta)}</span>}
      <span className="solo-lector">{textoCinta(cinta)}</span>
    </span>
  );
}

/** Solo el dibujo: el puesto va escrito al lado. */
export function Escarapela({ metal: cinta }: { metal: Metal }) {
  return (
    <svg viewBox="0 0 16 20" aria-hidden="true">
      <path className="cinta-colas" d="M4.4 10 2.6 18.6 6 16.8 8 19l2-2.2 3.4 1.8L11.6 10Z" />
      <circle className="cinta-roseta" cx="8" cy="7" r="6" />
      {/* Cada metal con su centro: solo por el color, el oro y la plata se confunden. */}
      {cinta === 'oro' && (
        <path
          className="cinta-centro"
          d="m8 2.8 1.2 2.6 2.8.3-2.1 1.9.6 2.8L8 9l-2.5 1.4.6-2.8L4 5.7l2.8-.3Z"
        />
      )}
      {cinta === 'plata' && <circle className="cinta-centro" cx="8" cy="7" r="2.6" />}
    </svg>
  );
}

/**
 * Quien gano ayer, en una linea bajo la tabla de hoy. Encima de ella y en grande parecia su
 * primer puesto.
 */
export function GanadorAnterior({ quien }: { quien: Rankings['tramos'][number]['ganoAyer'] }) {
  if (quien === null) return null;
  return (
    <p className="ganador-anterior">
      <span className="cinta" data-metal="oro">
        <Escarapela metal="oro" />
      </span>
      <span>
        {segun(quien.appearance.gender, 'Ganador anterior', 'Ganadora anterior')}:{' '}
        <Link to={`/b/${quien.slug}`}>{quien.name}</Link>
      </span>
    </p>
  );
}
