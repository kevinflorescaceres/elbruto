/** El premio del podio de ayer: la cinta que se lleva un dia, y quien gano. */
import { Link } from 'react-router';
import type { Cinta as Metal } from '@camorra/engine';
import type { Rankings } from '@camorra/shared';
import { Cara } from './Cara.js';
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
 * El cartel de quien gano ayer: tabla de madera sobre la plaza, con su cara. En oro, que es
 * lo ganado. Va pegado a la tabla de hoy (`.puestos`): es a quien hay que quitarle el sitio.
 */
export function Campeon({ quien }: { quien: Rankings['tramos'][number]['ganoAyer'] }) {
  if (quien === null) return null;
  return (
    <Link to={`/b/${quien.slug}`} className="campeon">
      <Cara appearance={quien.appearance} slug={quien.slug} />
      <span className="campeon-quien">
        <span className="campeon-rotulo">
          {segun(quien.appearance.gender, 'Campeón', 'Campeona')} de ayer
        </span>{' '}
        <b>{quien.name}</b>
      </span>
      <span className="cinta" data-metal="oro">
        <Escarapela metal="oro" />
      </span>
    </Link>
  );
}
