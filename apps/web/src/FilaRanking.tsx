/** Una fila de ranking: la de siempre (/ranking) y la del dia (portada). */
import { Link } from 'react-router';
import type { Appearance } from '@camorra/engine';
import { Cara } from './Cara.js';
import { SelloRacha } from './SelloRacha.js';
import { record } from './ui.js';

export interface Fila {
  rank: number;
  name: string;
  slug: string;
  level: number;
  wins: number;
  losses: number;
  racha?: number | null;
}

/** Nivel y récord apilados: es lo que permite pasar de cuatro columnas a tres. */
export function Marcador({ fila }: { fila: Fila }) {
  return (
    <span className="rk-marcador">
      <span className="rk-nivel">Nivel {fila.level}</span>
      <span className="apagado">{record(fila.wins, fila.losses)}</span>
    </span>
  );
}

export function FilaRanking({
  fila,
  mia,
  etiqueta,
  cara,
}: {
  fila: Fila;
  mia: boolean;
  /** Tras el nombre, apagada: «· Tu peleón». */
  etiqueta?: string;
  /** En la tabla del dia, con la cara delante del nombre. */
  cara?: Appearance;
}) {
  // La fila entera es el enlace: a 390 px el objetivo tactil es la fila.
  return (
    <Link
      to={`/b/${fila.slug}`}
      className={`rk-fila${mia ? ' mia' : ''}${cara === undefined ? '' : ' con-cara'}`}
    >
      <span className="rk-puesto">
        {fila.rank <= 3 ? <span className="cartel">{fila.rank}</span> : fila.rank}
      </span>
      {cara !== undefined && <Cara appearance={cara} slug={fila.slug} />}
      <span className="rk-nombre rk-con-sello">
        <span className="rk-nombre-texto">
          {fila.name}
          {etiqueta !== undefined && <span className="apagado rk-etiqueta"> · {etiqueta}</span>}
        </span>
        <SelloRacha racha={fila.racha ?? null} />
      </span>
      <Marcador fila={fila} />
    </Link>
  );
}
