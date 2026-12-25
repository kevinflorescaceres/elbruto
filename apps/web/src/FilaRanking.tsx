/** Una fila de tabla: la de siempre (/ranking) y las de hoy (/competencia y la portada). */
import { Link } from 'react-router';
import type { Appearance, Cinta as Metal } from '@camorra/engine';
import { Cara } from './Cara.js';
import { Cinta } from './Cinta.js';
import { Copa } from './Copa.js';
import { SelloRacha } from './SelloRacha.js';
import { segun } from './genero.js';
import { textoGanadas } from './portada.js';

export interface Fila {
  /** Nulo solo en mi fila aparte: hoy no tiene puesto. */
  rank: number | null;
  name: string;
  slug: string;
  level: number;
  wins: number;
  losses: number;
  racha?: number | null;
  cinta?: Metal | null;
  copa?: boolean;
}

/**
 * Los dos renglones de la derecha. `dia`: solo cuentan las ganadas, el record despistaria.
 * `historico`: sin el nivel, que ya lo dice el titulo de su grupo.
 */
export type Dato = 'record' | 'dia' | 'historico';

function Marcador({ fila: { level, wins, losses }, dato = 'record' }: { fila: Fila; dato?: Dato }) {
  const nivel = `Nivel ${level}`;
  const ganadas = textoGanadas(wins);
  const perdidas = losses === 1 ? '1 perdida' : `${losses} perdidas`;
  const [arriba, abajo] = {
    record: [nivel, `${ganadas} · ${perdidas}`],
    dia: [ganadas, nivel],
    historico: [ganadas, perdidas],
  }[dato];
  return (
    <span className="rk-marcador">
      <span className="rk-nivel">{arriba}</span>
      <span className="apagado">{abajo}</span>
    </span>
  );
}

export function FilaRanking({
  fila,
  mia,
  etiqueta,
  cara,
  dato = 'record',
}: {
  fila: Fila;
  mia: boolean;
  /** Tras el nombre, apagada: «· Tu peleón». */
  etiqueta?: string;
  /** Delante del nombre. */
  cara?: Appearance | undefined;
  dato?: Dato;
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
      {cara !== undefined && (
        <Cara appearance={cara} slug={fila.slug} alVerse={dato === 'historico'} />
      )}
      <span className="rk-nombre rk-con-sello">
        <span className="rk-nombre-texto">
          {fila.name} <Cinta cinta={fila.cinta ?? null} compacta />{' '}
          {fila.copa === true && <Copa compacta />}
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
      <Marcador fila={fila} dato={dato} />
    </Link>
  );
}
