/**
 * Al entrar, las peleas 1v1 que otros jugadores empezaron contra mis peleones
 * desde la ultima vez (`GET /api/avisos/peleas`). Va antes que las novedades:
 * `Pagina` no monta `NovedadesAlEntrar` hasta que este termina, y termina siempre
 * (cerrado, sin peleas, apagado en /opciones o sin red) para no atascar la fila.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { AvisoPeleas } from '@camorra/shared';
import { api } from './api.js';
import { guardarOpciones, leerOpciones } from './opciones.js';
import { cuando, RachaCortada, Resultado } from './historial.js';
import { Modal, useCerrarModal, useCerrarModalYa } from './Modal.js';

/** Una vez por carga de la app: cada pagina monta su `Pagina` y no debe volver a pedirlo. */
let terminado = false;

export const avisoPeleasTerminado = (): boolean => terminado;

/** La portada ya las ha ensenado en su seccion: que no salten en la pagina siguiente. */
export function darAvisoPorTerminado(): void {
  terminado = true;
}

export function AvisoPeleasModal({ alTerminar }: { alTerminar: () => void }) {
  const [aviso, setAviso] = useState<AvisoPeleas | null>(null);
  const [noMostrar, setNoMostrar] = useState(false);
  // Lo marca un enlace antes de cerrar: al navegar no se avisa a `Pagina` (ver `terminar`).
  const navegando = useRef(false);
  const [cerrado, setCerrado] = useState(false);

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
  const resto = aviso.total - aviso.peleas.length;
  const slugs = new Set(aviso.peleas.map((p) => p.mio.slug));
  const unSoloPeleon = slugs.size === 1 ? [...slugs][0] : undefined;

  return (
    <Modal
      abierto={!cerrado}
      className="aviso-modal"
      titulo="Mientras no estabas"
      bajada="Otros jugadores atacaron a tus peleones."
      alCerrar={() => {
        setCerrado(true);
        terminar(navegando.current);
      }}
      pie={
        <>
          <label className="opcion">
            <input
              type="checkbox"
              checked={noMostrar}
              onChange={(e) => setNoMostrar(e.target.checked)}
            />
            <span>No volver a mostrar</span>
          </label>
          <Entendido />
        </>
      }
    >
      <ul className="historial">
        {aviso.peleas.map((p) => (
          <li key={p.id}>
            <Ir a={`/fight/${p.id}`} navegando={navegando}>
              <Resultado gano={p.gane} />
              <span className="historial-rival">
                {p.mio.name} contra {p.rival.name}{' '}
                <span className="apagado">(nivel {p.rival.level})</span>
              </span>
              {p.rachaCortada !== null && <RachaCortada racha={p.rachaCortada} />}
              <time dateTime={p.createdAt}>{cuando(p.createdAt)}</time>
            </Ir>
          </li>
        ))}
      </ul>
      {resto > 0 && (
        <p className="apagado aviso-modal-resto">
          Y {resto} más.
          {unSoloPeleon !== undefined && (
            <>
              {' '}
              <Ir a={`/b/${unSoloPeleon}`} navegando={navegando}>
                Ver su historial
              </Ir>
            </>
          )}
        </p>
      )}
      <p className="apagado aviso-modal-nota">
        También puedes cambiarlo en{' '}
        <Ir a="/opciones" navegando={navegando}>
          Opciones
        </Ir>
        .
      </p>
    </Modal>
  );
}

function Entendido() {
  const cerrar = useCerrarModal();
  return (
    <button type="button" className="boton principal" onClick={() => cerrar()}>
      Entendido
    </button>
  );
}

/** Un enlace que cierra el aviso antes de navegar, sin abrir las novedades aqui. */
function Ir({
  a,
  navegando,
  children,
}: {
  a: string;
  navegando: { current: boolean };
  children: ReactNode;
}) {
  const cerrar = useCerrarModalYa();
  const aqui = useLocation();
  return (
    <Link
      to={a}
      // Las opciones se abren encima de esta pagina (main.tsx).
      state={a === '/opciones' ? { fondo: aqui } : undefined}
      onClick={() => {
        navegando.current = true;
        cerrar();
      }}
    >
      {children}
    </Link>
  );
}
