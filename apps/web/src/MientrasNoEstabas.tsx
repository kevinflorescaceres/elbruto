/**
 * Los ataques recibidos, en la portada de quien ya juega. Hace el papel de
 * `AvisoPeleasModal`, que aqui no se monta: verlos aqui los da por vistos.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { AvisoPeleas, BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import { darAvisoPorTerminado } from './AvisoPeleasModal.js';
import { Cara } from './Cara.js';
import { candadoActivo } from './enlacesPendientes.js';
import { cuando, RachaCortada } from './historial.js';
import { useMe, usePelear, usePendientes } from './hooks.js';
import { conRevancha, recordarAtaques, type PeleaRecibida } from './recibidas.js';
import { Boton } from './ui.js';

/** Los que se ensenan: la portada es para pelear, el resto esta en el historial. */
const MAXIMO = 3;

function Ataque({ pelea, revancha }: { pelea: PeleaRecibida; revancha: boolean }) {
  const { mio, rival, gane, rachaCortada } = pelea;
  const pelear = usePelear(mio.slug);
  const me = useMe();
  const pendientes = usePendientes();
  const puede = revancha && !candadoActivo(mio.slug, pendientes, me.data?.account);
  return (
    <li className="ataque">
      <Cara appearance={rival.appearance} slug={rival.slug} />
      <div className="ataque-texto">
        <p>
          <Link to={`/b/${rival.slug}`}>{rival.name}</Link> atacó a <strong>{mio.name}</strong>
        </p>
        <p className="ataque-detalle">
          <span className={gane ? 'resultado gana' : 'resultado pierde'}>
            {gane ? 'Ganaste' : 'Perdiste'}
          </span>
          {rachaCortada !== null && <RachaCortada racha={rachaCortada} />}
          <time dateTime={pelea.createdAt}>{cuando(pelea.createdAt)}</time>
          <Link to={`/fight/${pelea.id}`}>Ver pelea</Link>
        </p>
        {pelear.isError && (
          <p className="error" role="alert">
            {pelear.error instanceof ApiError ? pelear.error.message : 'No se ha podido pelear'}
          </p>
        )}
      </div>
      {puede && (
        <Boton
          disabled={pelear.isPending}
          nombre={`Revancha de ${mio.name} contra ${rival.name}`}
          onClick={() => pelear.mutate(rival.slug)}
        >
          {pelear.isPending ? 'Peleando…' : 'Revancha'}
        </Boton>
      )}
    </li>
  );
}

export function MientrasNoEstabas({
  aviso,
  brutes,
}: {
  aviso: AvisoPeleas;
  brutes: BruteProfile[];
}) {
  const { hasta, peleas } = aviso;
  const [todos, setTodos] = useState(false);
  useEffect(() => {
    if (hasta === null) return;
    darAvisoPorTerminado();
    api.marcarPeleasVistas(hasta).catch(() => {});
  }, [hasta]);
  useEffect(() => recordarAtaques(peleas), [peleas]);
  if (peleas.length === 0) return null;

  const revanchas = conRevancha(peleas, brutes);
  const resto = todos ? 0 : peleas.length - MAXIMO;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-ataques">
      <h2 id="hoy-ataques">Mientras no estabas</h2>
      <ul className="ataques">
        {(todos ? peleas : peleas.slice(0, MAXIMO)).map((p) => (
          <Ataque key={p.id} pelea={p} revancha={revanchas.has(p.id)} />
        ))}
      </ul>
      {resto > 0 && (
        <button type="button" className="boton-texto" onClick={() => setTodos(true)}>
          Ver {resto} más
        </button>
      )}
    </section>
  );
}
