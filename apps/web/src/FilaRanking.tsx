/** Una fila de tabla: la de siempre (/ranking), la de hoy (/ranking/hoy) y las de la competencia. */
import { Link } from 'react-router';
import type { Appearance, Cinta as Metal } from '@camorra/engine';
import { Cara } from './Cara.js';
import { Cinta } from './Cinta.js';
import { SelloRacha } from './SelloRacha.js';
import { segun } from './genero.js';
import { textoGanadas, textoPorcentaje, textoPuntos } from './portada.js';

export interface Fila {
  /** Nulo solo en mi fila aparte: hoy no tiene puesto. */
  rank: number | null;
  name: string;
  slug: string;
  level: number;
  /** Faltan solo en «Nadie los baja», que no las pinta. */
  wins?: number;
  losses?: number;
  /** Los dos, solo en las de la competencia. */
  puntos?: number;
  bajoAlPrimero?: boolean;
  /** Solo en «Los más buscados»: cuantos rivales distintos lo atacaron hoy. */
  rivales?: number;
  /** Solo en «Nadie los baja»: las defensas ganadas seguidas. */
  defensas?: number;
  racha?: number | null;
  cinta?: Metal | null;
}

/**
 * Los dos renglones de la derecha. `dia`: mandan los puntos; las perdidas despistarian.
 * `hoy`: todas las peleas del dia. `buscado`: las ganadas y perdidas son solo defendiendose.
 * `temido`: que parte gana. `hoy` sirve tambien para el historico.
 */
export type Dato = 'dia' | 'hoy' | 'temido' | 'buscado' | 'defensa';

function Marcador({
  fila: { level, wins = 0, losses = 0, puntos = 0, rivales = 0, defensas = 0 },
  dato,
}: {
  fila: Fila;
  dato: Dato;
}) {
  const nivel = `Nivel ${level}`;
  const ganadas = textoGanadas(wins);
  const perdidas = losses === 1 ? '1 perdida' : `${losses} perdidas`;
  const [arriba, abajo] = {
    dia: [textoPuntos(puntos), `${ganadas} · ${nivel}`],
    // Si parte en dos, el punto se queda arriba.
    hoy: [ganadas, `${perdidas}\u00a0· ${nivel}`],
    temido: [textoPorcentaje(wins, losses), `Ganó ${wins} de ${wins + losses}`],
    buscado: [rivales === 1 ? '1 rival' : `${rivales} rivales`, `Ganó ${wins} de ${wins + losses}`],
    // Sin «seguidas», que a secas es el sello de la racha de victorias.
    defensa: [`${defensas} defensas`, nivel],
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
  dato,
}: {
  fila: Fila;
  mia: boolean;
  /** Tras el nombre, apagada: «· Tu peleón». */
  etiqueta?: string;
  /** Delante del nombre. */
  cara?: Appearance | undefined;
  dato: Dato;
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
      {cara !== undefined && <Cara appearance={cara} slug={fila.slug} alVerse={dato !== 'dia'} />}
      <span className="rk-nombre rk-con-sello">
        <span className="rk-nombre-texto">
          {fila.name} <Cinta cinta={fila.cinta ?? null} compacta />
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
        {fila.bajoAlPrimero === true && (
          <span className="rk-bajo">
            <span className="solo-lector">, </span>Bajó al primero
          </span>
        )}
        <SelloRacha racha={fila.racha ?? null} />
      </span>
      <Marcador fila={fila} dato={dato} />
    </Link>
  );
}
