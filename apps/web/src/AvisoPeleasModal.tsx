/**
 * Al entrar, las peleas 1v1 que otros jugadores empezaron contra mis peleones
 * desde la ultima vez (`GET /api/avisos/peleas`). Va antes que las novedades:
 * `Pagina` no monta `NovedadesModal` hasta que este termina, y termina siempre
 * (cerrado, sin peleas, apagado en /opciones o sin red) para no atascar la fila.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { AvisoPeleas } from '@camorra/shared';
import { api } from './api.js';
import { guardarOpciones, leerOpciones } from './opciones.js';
import { cuando, Resultado } from './historial.js';

/** Una vez por carga de la app: cada pagina monta su `Pagina` y no debe volver a pedirlo. */
let terminado = false;

export const avisoPeleasTerminado = (): boolean => terminado;

export function AvisoPeleasModal({ alTerminar }: { alTerminar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [aviso, setAviso] = useState<AvisoPeleas | null>(null);
  const [noMostrar, setNoMostrar] = useState(false);

  useEffect(() => {
    if (terminado) return;
    if (!leerOpciones().peleasAlEntrar) {
      terminado = true;
      alTerminar();
      return;
    }
    let vivo = true;
    api
      .avisoPeleas()
      .then((res) => {
        if (!vivo) return;
        if (res.peleas.length === 0) {
          terminado = true;
          alTerminar();
          return;
        }
        setAviso(res);
      })
      .catch(() => {
        // Sin red el aviso espera a la proxima visita; las novedades no.
        if (!vivo) return;
        terminado = true;
        alTerminar();
      });
    return () => {
      vivo = false;
    };
  }, [alTerminar]);

  useEffect(() => {
    if (aviso === null || dialogo.current?.open === true) return;
    dialogo.current?.showModal();
    // Como en las novedades: el lector empieza por el titulo, no por el primer enlace.
    titulo.current?.focus();
    if (dialogo.current !== null) dialogo.current.scrollTop = 0;
  }, [aviso]);

  if (aviso === null) return null;

  /**
   * Se llama al cerrar de cualquier forma. Tambien desde los enlaces antes de
   * navegar: el evento close llega tarde y la pagina ya se habria desmontado.
   * Al navegar no se avisa a `Pagina`: la navegacion va en una transicion y
   * esta pagina abriria las novedades justo antes de desmontarse, perdiendolas.
   * La `Pagina` de destino ya nace con el aviso terminado y las abre ella.
   */
  const terminar = (navegando = false) => {
    if (terminado) return;
    terminado = true;
    if (aviso.hasta !== null) api.marcarPeleasVistas(aviso.hasta).catch(() => {});
    if (noMostrar) guardarOpciones({ ...leerOpciones(), peleasAlEntrar: false });
    if (!navegando) alTerminar();
  };
  const cerrar = () => {
    terminar();
    dialogo.current?.close();
  };
  const irse = () => {
    terminar(true);
    dialogo.current?.close();
  };

  const resto = aviso.total - aviso.peleas.length;
  const slugs = new Set(aviso.peleas.map((p) => p.mio.slug));
  const unSoloPeleon = slugs.size === 1 ? [...slugs][0] : undefined;

  return (
    <dialog
      ref={dialogo}
      className="aviso-modal"
      aria-labelledby="aviso-peleas-titulo"
      onClose={() => terminar()}
    >
      <h2 id="aviso-peleas-titulo" ref={titulo} tabIndex={-1}>
        Mientras no estabas
      </h2>
      <p className="apagado">Otros jugadores atacaron a tus luchadores.</p>
      <ul className="historial">
        {aviso.peleas.map((p) => (
          <li key={p.id}>
            <Link to={`/fight/${p.id}`} onClick={irse}>
              <Resultado gano={p.gane} />
              <span className="historial-rival">
                {p.mio.name} contra {p.rival.name}{' '}
                <span className="apagado">(nivel {p.rival.level})</span>
              </span>
              <time dateTime={p.createdAt}>{cuando(p.createdAt)}</time>
            </Link>
            {p.rachaCortada !== null && (
              <p className="apagado aviso-racha">Te cortó una racha de {p.rachaCortada}.</p>
            )}
          </li>
        ))}
      </ul>
      {resto > 0 && (
        <p className="apagado aviso-modal-resto">
          Y {resto} más.
          {unSoloPeleon !== undefined && (
            <>
              {' '}
              <Link to={`/b/${unSoloPeleon}`} onClick={irse}>
                Ver su historial
              </Link>
            </>
          )}
        </p>
      )}
      <div className="aviso-modal-pie">
        <label className="opcion">
          <input
            type="checkbox"
            checked={noMostrar}
            onChange={(e) => setNoMostrar(e.target.checked)}
          />
          <span>No volver a mostrar</span>
        </label>
        <button type="button" className="boton principal" onClick={cerrar}>
          Entendido
        </button>
      </div>
      <p className="apagado aviso-modal-nota">
        También puedes cambiarlo en{' '}
        <Link to="/opciones" onClick={irse}>
          Opciones
        </Link>
        .
      </p>
    </dialog>
  );
}
