/**
 * Empieza de cero cada dia, cierra a medianoche y da premios, por puntos. Las tablas que solo
 * cuentan peleas son los rankings (`RankingHoy.tsx` y `Ranking.tsx`).
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ARMA_CAMPEON, PODIO, TRAMOS, type TramoId } from '@camorra/engine';
import type { Rankings } from '@camorra/shared';
import { api } from '../api.js';
import { Arma } from '../art/Arma.js';
import { AyudaRanking } from '../AyudaRanking.js';
import { Cajon } from '../Cajon.js';
import { GanadorAnterior } from '../Cinta.js';
import { podioDe } from '../competencia.js';
import { CuentaCierre } from '../Cuenta.js';
import { ListaVacia } from '../Esqueleto.js';
import { FilaRanking } from '../FilaRanking.js';
import { useRenovarAlCierre } from '../hooks.js';
import { MiSituacion } from '../MiSituacion.js';
import { textoMiTramo, textoTramo, tramoInicial } from '../portada.js';
import { Boton, Pagina } from '../ui.js';
import { ultimoVisto } from '../ultimoVisto.js';
import { INICIO } from '../inicio.js';

/** `?ver=`: el tramo; sin el, o si no existe, el que toque. */
export function CompetenciaPage() {
  const [params] = useSearchParams();
  const { data, isError, refetch } = useQuery({ queryKey: ['rankings'], queryFn: api.rankings });
  useRenovarAlCierre(data?.cierraA);

  const pedido = TRAMOS.find((t) => t.id === params.get('ver'))?.id;
  // Fijo desde los primeros datos: al cerrar el dia, el mejor de los mios puede ser otro.
  const [primero, setPrimero] = useState<TramoId | null>(null);
  if (primero === null && data !== undefined) setPrimero(tramoInicial(data, ultimoVisto()));
  const id = pedido ?? primero;
  const tramo = data?.tramos.find((t) => t.id === id);

  return (
    <Pagina
      volver={INICIO}
      cabecera={{
        titulo: 'Competencia de hoy',
        junto: <AyudaRanking />,
        bajada: (
          <>
            Junta puntos atacando y súbete al podio.
            {/* Con su sitio antes de saberlo: al llegar empujaba las solapas. */}
            {(data !== undefined || !isError) && (
              <span className="cierre">
                Cierra en <b>{data === undefined ? '…' : <CuentaCierre hasta={data.cierraA} />}</b>
              </span>
            )}
          </>
        ),
      }}
    >
      {/* Fuera de lo que espera: si se desmontara al cambiar, el foco se perderia. */}
      <Niveles activo={id} mios={data?.mios} />
      {data !== undefined && tramo !== undefined ? (
        <Tabla tramo={tramo} mios={data.mios} />
      ) : isError ? (
        <div className="fila">
          <p>No se ha podido cargar la competencia de hoy.</p>
          <Boton onClick={() => void refetch()}>Reintentar</Boton>
        </div>
      ) : (
        <div className="esqueleto">
          <p className="solo-lector" role="status">
            Cargando…
          </p>
          <ListaVacia filas={10} />
        </div>
      )}
    </Pagina>
  );
}

/** Un filtro, no pestanas con paneles. La vista va en la direccion: recargar o volver la conserva. */
function Niveles({ activo, mios }: { activo: TramoId | null; mios: Rankings['mios'] | undefined }) {
  const [, setParams] = useSearchParams();
  return (
    <div className="solapas de-niveles" role="group" aria-label="Qué niveles ver">
      {TRAMOS.map((t) => {
        const nota = mios === undefined ? null : textoMiTramo(mios, t.id);
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={activo === t.id}
            onClick={() => {
              if (activo !== t.id) setParams({ ver: t.id });
            }}
          >
            <span>{textoTramo(t)}</span>
            {nota !== null && <small>{nota}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Lo que se gana, a la vista: es la razon para pelear por el podio. */
function Premio() {
  return (
    <div className="premio">
      <Arma id={ARMA_CAMPEON.id} escala={1.6} />
      <p>
        <b>El primero se lleva la {ARMA_CAMPEON.name}.</b> Mañana, todo el día, la usa contra quien
        lo ataque. Los tres del podio tienen una pelea más.
      </p>
    </div>
  );
}

function Tabla({ tramo, mios }: { tramo: Rankings['tramos'][number]; mios: Rankings['mios'] }) {
  const suyos = new Set(mios.map((m) => m.slug));
  const resto = tramo.filas.slice(PODIO);
  return (
    <section className="competencia" aria-label={textoTramo(tramo)}>
      {/* Encima y no en medio: el podio y los demas puestos son una sola tabla. */}
      <MiSituacion tramo={tramo.id} mios={mios} />
      <div className="puestos">
        <Cajon puestos={podioDe(tramo.filas)} mios={suyos} />
        {resto.length > 0 && (
          <div className="rk-panel">
            {resto.map((fila) => (
              <FilaRanking
                key={fila.slug}
                fila={fila}
                mia={suyos.has(fila.slug)}
                cara={fila.appearance}
                dato="dia"
              />
            ))}
          </div>
        )}
      </div>
      <Premio />
      <GanadorAnterior quien={tramo.ganoAyer} />
    </section>
  );
}
