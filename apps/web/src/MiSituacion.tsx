/** Sobre el podio: como va mi peleon hoy y lo que puede hacer para subir. */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { TramoId } from '@camorra/engine';
import type { BruteProfile, Rankings } from '@camorra/shared';
import { Cara } from './Cara.js';
import { miDelTramo, situacion } from './competencia.js';
import { segun } from './genero.js';
import { useMe } from './hooks.js';
import { Modal, useCerrarModal } from './Modal.js';
import { BuscarPelea } from './ui.js';
import { recordarVisto, ultimoVisto, type ConPeleon } from './ultimoVisto.js';

type Mio = Rankings['mios'][number];

/** Sin nadie mio en el tramo no sale nada, salvo que no tenga ninguno. */
export function MiSituacion({ tramo, mios }: { tramo: TramoId; mios: readonly Mio[] }) {
  const me = useMe();
  const [elegido, setElegido] = useState(ultimoVisto);
  const [eligiendo, setEligiendo] = useState(false);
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
  const mio = miDelTramo(mios, tramo, elegido);
  if (mio === undefined) return null;

  const { texto, corto, puedeSubir } = situacion(mio, mios);
  const brute = me.data.brutes.find((b) => b.slug === mio.slug);
  const deAqui = mios.filter((m) => m.tramo === tramo);
  const quien = (
    <>
      <Cara appearance={mio.appearance} slug={mio.slug} />
      <span>
        <span className="rotulo">{segun(mio.appearance.gender, 'Tu peleón', 'Tu peleona')}</span>
        <b>
          {mio.name}
          {deAqui.length > 1 && <span aria-hidden="true"> ▾</span>}
        </b>
        <span className="mi-situacion-corto">{corto}</span>
        <span className="mi-situacion-largo">
          {texto}
          {puedeSubir &&
            brute?.pendingLevelUp === true &&
            (brute.pendingManas ? ' Antes, elige sus mañas.' : ' Antes, elige su mejora.')}
        </span>
        {deAqui.length > 1 && <span className="solo-lector"> (cambiar)</span>}
      </span>
    </>
  );
  return (
    <div className="mi-situacion">
      {deAqui.length > 1 ? (
        <button
          type="button"
          className="mi-situacion-quien"
          aria-haspopup="dialog"
          onClick={() => setEligiendo(true)}
        >
          {quien}
        </button>
      ) : (
        <div className="mi-situacion-quien">{quien}</div>
      )}
      {puedeSubir && brute !== undefined && <Accion brute={brute} mio={mio} />}
      <Modal
        abierto={eligiendo}
        alCerrar={() => setEligiendo(false)}
        titulo="¿Con quién compites?"
        className="modal-hoja"
      >
        <Elegir
          de={deAqui}
          mios={mios}
          actual={mio.slug}
          alElegir={(slug) => {
            // La portada tambien se abre con el.
            recordarVisto(slug);
            setElegido(slug);
          }}
        />
      </Modal>
    </div>
  );
}

/** Los mios de este tramo, con como va cada uno. Tocar uno lo elige y cierra la hoja. */
function Elegir({
  de,
  mios,
  actual,
  alElegir,
}: {
  de: readonly Mio[];
  mios: readonly Mio[];
  actual: string;
  alElegir: (slug: string) => void;
}) {
  const cerrar = useCerrarModal();
  return (
    <ul className="elegir-peleon" role="list">
      {de.map((m) => (
        <li key={m.slug}>
          <button
            type="button"
            className="elegir-peleon-opcion"
            aria-current={m.slug === actual}
            onClick={() => cerrar(() => alElegir(m.slug))}
          >
            <Cara appearance={m.appearance} slug={m.slug} />
            <span className="elegir-peleon-nombre">{m.name}</span>
            <span className="elegir-peleon-dato">{situacion(m, mios).corto}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Accion({ brute, mio: { quedan, gratis } }: { brute: BruteProfile; mio: Mio }): ReactNode {
  if (brute.pendingLevelUp)
    return (
      <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
        {brute.pendingManas ? 'Elegir mañas' : 'Elegir mejora'}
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
