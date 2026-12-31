/**
 * «Los más altos»: un peldano por nivel con todos los que estan en el. Muchos comparten nivel, y
 * un primero seria casi al azar: lo que se destaca es el peldano de arriba entero.
 */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { Altos } from '@camorra/shared';
import { api } from './api.js';
import { Cara } from './Cara.js';
import { Esqueleto } from './Esqueleto.js';
import { fechaCorta } from './fecha.js';
import { segun } from './genero.js';
import { useMe } from './hooks.js';
import { MedallaNivel } from './MedallaNivel.js';
import { Boton } from './ui.js';

type Peldano = Altos['peldanos'][number];

function Escalon({ peldano, mios }: { peldano: Peldano; mios: ReadonlySet<string> }) {
  const { level, total, brutes } = peldano;
  return (
    <section className="peldano" aria-label={`Nivel ${level}`}>
      <header>
        <span aria-hidden="true">
          <MedallaNivel nivel={level} />
        </span>
        <h2>Nivel {level}</h2>
        <span className="peldano-cuantos">{total === 1 ? '1 peleón' : `${total} peleones`}</span>
      </header>
      <ul>
        {brutes.map((b) => (
          <li key={b.slug}>
            <Link to={`/b/${b.slug}`} className={mios.has(b.slug) ? 'mia' : undefined}>
              <Cara appearance={b.appearance} slug={b.slug} alVerse />
              <span className="peldano-nombre">{b.name}</span>
              {mios.has(b.slug) && (
                <span className="solo-lector">
                  , {segun(b.appearance.gender, 'tu peleón', 'tu peleona')},{' '}
                </span>
              )}
              <span className="peldano-desde">desde el {fechaCorta(b.creado)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {total > brutes.length && <p className="apagado">Y {total - brutes.length} más.</p>}
    </section>
  );
}

export function Escalera({ activa }: { activa: boolean }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['ranking', 'altos'],
    queryFn: api.altos,
  });
  const me = useMe();
  const mios = new Set(me.data?.brutes.map((b) => b.slug));

  if (data === undefined)
    return isError ? (
      <div className="fila">
        <p>No se ha podido cargar el ranking.</p>
        <Boton onClick={() => void refetch()}>Reintentar</Boton>
      </div>
    ) : (
      <Esqueleto forma="lista" />
    );

  const { peldanos, mio } = data;
  if (peldanos.length === 0)
    return (
      <div className="fila">
        <p>Todavía no hay nadie.</p>
      </div>
    );
  return (
    <>
      <p className="rk-explica">
        Los de nivel más alto. En cada nivel, primero los más nuevos: subieron en menos tiempo.
      </p>
      <div className="escalera">
        {peldanos.map((p) => (
          <Escalon key={p.level} peldano={p} mios={mios} />
        ))}
      </div>
      {activa && mio !== null && mio.faltan > 0 && (
        <div className="rk-propia">
          <Link to={`/b/${mio.slug}`} className="peldano-mio">
            <Cara appearance={mio.appearance} slug={mio.slug} />
            <span className="rk-nombre-texto">
              {mio.name} <span className="apagado">· Nivel {mio.level}</span>
            </span>
            <span className="apagado">
              {mio.faltan === 1 ? 'Le falta 1 nivel' : `Le faltan ${mio.faltan} niveles`}
            </span>
          </Link>
        </div>
      )}
    </>
  );
}
