/**
 * El modal unico del juego (DESIGN.md, Modal): un `<dialog>` nativo con `showModal()`,
 * cabecera con titulo y cerrar, cuerpo con scroll propio y pie fijo con las acciones.
 * Lo usan las novedades, el aviso de peleas, Opina, crear un peleon desde la ficha o la portada,
 * elegir rival (en escritorio) y el final del combate.
 *
 * `alCerrar` se llama una vez por apertura, en cuanto se cierra de cualquier forma
 * (el boton de cerrar, Esc, un toque fuera, `useCerrarModal` o `abierto` a false). Con el boton y
 * con `useCerrarModal` se llama en el acto, sin esperar al evento `close`: ese llega
 * en otra tarea, y una recarga o una navegacion lo pierden.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
} from 'react';

const CerrarModal = createContext<() => void>(() => {});

/** Cierra el modal que lo contiene: para «Entendido», un enlace que navega, etc. */
export const useCerrarModal = () => useContext(CerrarModal);

/** Si el puntero cae en el velo: sus eventos llegan al `<dialog>`, pero fuera de su caja. */
function enElVelo(e: MouseEvent<HTMLDialogElement>): boolean {
  if (e.target !== e.currentTarget) return false;
  const caja = e.currentTarget.getBoundingClientRect();
  return (
    e.clientX < caja.left ||
    e.clientX > caja.right ||
    e.clientY < caja.top ||
    e.clientY > caja.bottom
  );
}

export function Modal({
  abierto,
  alCerrar,
  titulo,
  bajada,
  junto,
  acciones,
  pie,
  children,
  foco = 'titulo',
  className,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: ReactNode;
  /** Una linea bajo el titulo, en la cabecera. */
  bajada?: ReactNode;
  /** Junto al titulo pero fuera del h2 (no entra en el nombre del dialogo): un sello. */
  junto?: ReactNode;
  /** Botones de icono antes de la equis: compartir, ir a otro sitio. 44 px cada uno. */
  acciones?: ReactNode;
  /** Las acciones: un boton principal como mucho, y la secundaria. Fijo al pie. */
  pie?: ReactNode;
  children: ReactNode;
  /**
   * Adonde va el foco al abrir: al titulo si es de lectura (el lector empieza por
   * arriba), o al primer campo si es un formulario. El `autoFocus` de React no
   * sirve aqui: enfoca al montar, con el dialogo aun cerrado.
   */
  foco?: 'titulo' | 'campo';
  className?: string;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const id = useId();
  // Si ya se aviso del cierre de esta apertura: el boton avisa antes que el evento.
  const avisado = useRef(true);
  const alCerrarActual = useRef(alCerrar);
  alCerrarActual.current = alCerrar;

  // El toque tiene que empezar y acabar fuera: seleccionar texto y soltar en el velo no cierra.
  const pulsadoFuera = useRef(false);

  const avisar = useCallback(() => {
    if (avisado.current) return;
    avisado.current = true;
    alCerrarActual.current();
  }, []);

  const cerrar = useCallback(() => {
    avisar();
    dialogo.current?.close();
  }, [avisar]);

  useEffect(() => {
    const d = dialogo.current;
    if (d === null) return;
    if (abierto && !d.open) {
      avisado.current = false;
      d.showModal();
      const campo = cuerpo.current?.querySelector<HTMLElement>('input, textarea, select');
      if (foco === 'campo' && campo != null) campo.focus();
      else refTitulo.current?.focus();
      // Con varias entradas el cuerpo se abria por el final.
      if (cuerpo.current !== null) cuerpo.current.scrollTop = 0;
    } else if (!abierto && d.open) {
      cerrar();
    }
  }, [abierto, foco, cerrar]);

  return (
    <dialog
      ref={dialogo}
      className={className === undefined ? 'modal' : `modal ${className}`}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={bajada === undefined ? undefined : `${id}-bajada`}
      onPointerDown={(e) => {
        pulsadoFuera.current = enElVelo(e);
      }}
      onClick={(e) => {
        if (pulsadoFuera.current && enElVelo(e)) cerrar();
        pulsadoFuera.current = false;
      }}
      // Un close que llega con el dialogo ya abierto otra vez es de la apertura anterior.
      onClose={() => {
        if (dialogo.current?.open !== true) avisar();
      }}
    >
      <CerrarModal.Provider value={cerrar}>
        <div className="modal-cabecera">
          <div className="modal-titulos">
            <div className="modal-titulo-fila">
              <h2 id={`${id}-titulo`} ref={refTitulo} tabIndex={-1} className="modal-titulo">
                {titulo}
              </h2>
              {junto}
            </div>
            {bajada !== undefined && (
              <p id={`${id}-bajada`} className="modal-bajada">
                {bajada}
              </p>
            )}
          </div>
          <div className="modal-iconos">
            {acciones}
            <button
              type="button"
              className="modal-icono modal-cerrar"
              onClick={cerrar}
              aria-label="Cerrar"
            >
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>
        </div>
        <div ref={cuerpo} className="modal-cuerpo">
          {children}
        </div>
        {pie !== undefined && <div className="modal-pie">{pie}</div>}
      </CerrarModal.Provider>
    </dialog>
  );
}
