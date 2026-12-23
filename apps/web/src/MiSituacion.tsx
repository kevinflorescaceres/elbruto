/** Bajo el podio: como va mi peleon hoy y lo que puede hacer para subir. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { TramoId } from '@camorra/engine';
import type { BruteProfile, Rankings } from '@camorra/shared';
import { Cara } from './Cara.js';
import { miDelTramo, situacion } from './competencia.js';
import { useMe } from './hooks.js';
import { BuscarPelea } from './ui.js';
import { ultimoVisto, type ConPeleon } from './ultimoVisto.js';

type Mio = Rankings['mios'][number];

/** Sin nadie mio en el tramo no sale nada, salvo que no tenga ninguno. */
export function MiSituacion({ tramo, mios }: { tramo: TramoId; mios: readonly Mio[] }) {
  const me = useMe();
  if (me.data === undefined) return null;
  if (me.data.brutes.length === 0)
    return (
      <div className="mi-situacion sin-cara">
        <p>Entra hoy mismo: basta un nombre y ganar una pelea.</p>
        <Link to="/" className="boton principal">
          Crea tu peleón
        </Link>
      </div>
    );
  const mio = miDelTramo(mios, tramo, ultimoVisto());
  if (mio === undefined) return null;

  const { texto, puedeSubir } = situacion(mio, mios);
  const brute = me.data.brutes.find((b) => b.slug === mio.slug);
  return (
    <div className="mi-situacion">
      <Cara appearance={mio.appearance} slug={mio.slug} />
      <p>
        <b>{mio.name}</b>
        <span>
          {texto}
          {puedeSubir && brute?.pendingLevelUp === true && ' Antes, elige su mejora.'}
        </span>
      </p>
      {puedeSubir && brute !== undefined && <Accion brute={brute} mio={mio} />}
    </div>
  );
}

function Accion({ brute, mio: { quedan, gratis } }: { brute: BruteProfile; mio: Mio }): ReactNode {
  if (brute.pendingLevelUp)
    return (
      <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
        Elegir mejora
      </Link>
    );
  // Con reclutas puede tener mas peleas, pero en la arena ya no sumaria.
  if (gratis && quedan === 1)
    return (
      <Link to="/" state={{ peleon: brute.slug } satisfies ConPeleon} className="boton principal">
        Ir a la gratis
      </Link>
    );
  return <BuscarPelea slug={brute.slug} quedan={brute.fightsLeftToday} />;
}
