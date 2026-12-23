/** Una fila de ranking: la de siempre (/ranking) y la del dia (portada). */
import { Link } from 'react-router';
import type { Appearance } from '@camorra/engine';
import { Cara } from './Cara.js';
import { SelloRacha } from './SelloRacha.js';
import { segun } from './genero.js';
import { textoGanadas } from './portada.js';
import { record } from './ui.js';

export interface Fila {
  /** Nulo solo en mi fila aparte: hoy no tiene puesto. */
  rank: number | null;
  name: string;
  slug: string;
  level: number;
  wins: number;
  losses: number;
  racha?: number | null;
}

/** Nivel y récord apilados: es lo que permite pasar de cuatro columnas a tres. */
export function Marcador({ fila, delDia = false }: { fila: Fila; delDia?: boolean }) {
  return (
    <span className="rk-marcador">
      <span className="rk-nivel">Nivel {fila.level}</span>
      <span className="apagado">
        {delDia ? textoGanadas(fila.wins) : record(fila.wins, fila.losses)}
      </span>
    </span>
  );
}

export function FilaRanking({
  fila,
  mia,
  etiqueta,
  cara,
  delDia = false,
}: {
  fila: Fila;
  mia: boolean;
  /** Tras el nombre, apagada: «· Tu peleón». */
  etiqueta?: string;
  /** En la tabla del dia, con la cara delante del nombre. */
  cara?: Appearance;
  /** En la tabla del dia solo cuentan las ganadas: el record despistaria. */
  delDia?: boolean;
}) {
  // La fila entera es el enlace: a 390 px el objetivo tactil es la fila.
  return (
    <Link
      to={`/b/${fila.slug}`}
      className={`rk-fila${mia ? ' mia' : ''}${cara === undefined ? '' : ' con-cara'}`}
    >
      <span className="rk-puesto">
        {fila.rank !== null && fila.rank <= 3 ? (
          <span className="cartel">{fila.rank}</span>
        ) : (
          (fila.rank ?? '–')
        )}
      </span>
      {cara !== undefined && <Cara appearance={cara} slug={fila.slug} />}
      <span className="rk-nombre rk-con-sello">
        <span className="rk-nombre-texto">
          {fila.name}
          {etiqueta !== undefined && (
            <span className="apagado rk-etiqueta">
              <span className="rk-punto"> · </span>
              {etiqueta}
            </span>
          )}
          {/* Dentro de la tabla solo la distingue el fondo. */}
          {mia && etiqueta === undefined && (
            <span className="solo-lector">, {segun(cara?.gender, 'tu peleón', 'tu peleona')}</span>
          )}
        </span>
        <SelloRacha racha={fila.racha ?? null} />
      </span>
      <Marcador fila={fila} delDia={delDia} />
    </Link>
  );
}
