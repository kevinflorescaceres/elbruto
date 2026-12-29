/**
 * El modal unico del juego (DESIGN.md, Modal): un `<dialog>` nativo con `showModal()`,
 * cabecera con titulo y cerrar, cuerpo con scroll propio y pie fijo con las acciones.
 * Lo usan las novedades, el aviso de peleas, Opina, crear un peleon desde la ficha o la portada,
 * elegir rival y el final del combate.
 *
 * Se desvanece y despues se cierra: el dialogo sigue abierto mientras se va (`data-yendose`).
 * Al reves, cerrado, solo Chromium lo deja a la vista; Firefox lo quita de golpe.
 *
 * `alCerrar` se llama una vez por apertura, de cualquier forma que se cierre (el boton de cerrar,
 * Esc, un toque fuera, `useCerrarModal` o `abierto` a false), cuando ya se ha ido: lo que
 * repinta la pagina paraba el desvanecido. Si a medias se recarga o se desmonta, en el acto. Lo que
 * navega usa `useCerrarModalYa`, que avisa antes de desvanecerse. Hasta que se cierra, la pagina
 * esta inerte y no toma el foco: lo que lo mueve va en `alCerrar` o en el `luego` de `useCerrarModal`.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';

const CerrarModal = createContext({
  cerrar: (_luego?: () => void) => {},
  cerrarYa: () => {},
});

/**
 * Cierra el modal que lo contiene, y avisa cuando se ha ido: «Entendido», «Cancelar». `luego` corre
 * despues de avisar, con el foco ya devuelto a la pagina.
 */
export const useCerrarModal = () => useContext(CerrarModal).cerrar;

/** Lo mismo, pero avisa en el acto: para lo que navega. */
export const useCerrarModalYa = () => useContext(CerrarModal).cerrarYa;

/** Si la animacion de salida no avisa de que acabo (pestana oculta), se cierra igual. */
const TOPE_SALIDA = 1000;

/** La animacion con la que se va (styles.css). */
const SALIDA = 'modal-sale';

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
  pie,
  children,
  foco = 'titulo',
  retenido = false,
  className,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: ReactNode;
  /** Una linea bajo el titulo, en la cabecera. */
  bajada?: ReactNode;
  /** Junto al titulo pero fuera del h2 (no entra en el nombre del dialogo): un sello. */
  junto?: ReactNode;
  /** Las acciones: un boton principal como mucho, y la secundaria. Fijo al pie. */
  pie?: ReactNode;
  children: ReactNode;
  /**
   * Adonde va el foco al abrir: al titulo si es de lectura (el lector empieza por
   * arriba), o al primer campo si es un formulario. El `autoFocus` de React no
   * sirve aqui: enfoca al montar, con el dialogo aun cerrado.
   */
  foco?: 'titulo' | 'campo';
  /** Guardando algo sin vuelta atras: el jugador no lo cierra; `abierto` a false, si. */
  retenido?: boolean;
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

  // Lo que cancela la salida en marcha; `null` si no se esta yendo.
  const yendose = useRef<(() => void) | null>(null);

  const alTerminar = useRef<(() => void) | undefined>(undefined);

  const terminar = useCallback(() => {
    const d = dialogo.current;
    // Cerrado antes de quitar la marca: si no, se veria entero otra vez.
    d?.close();
    yendose.current?.();
    avisar();
    const luego = alTerminar.current;
    alTerminar.current = undefined;
    luego?.();
  }, [avisar]);

  const cerrar = useCallback(
    (luego?: () => void) => {
      const d = dialogo.current;
      if (d === null || !d.open || yendose.current !== null) return;
      alTerminar.current = luego;
      d.setAttribute('data-yendose', '');
      const tope = setTimeout(terminar, TOPE_SALIDA);
      // Una recarga no espera a que acabe.
      window.addEventListener('pagehide', avisar);
      yendose.current = () => {
        yendose.current = null;
        clearTimeout(tope);
        window.removeEventListener('pagehide', avisar);
        d.removeAttribute('data-yendose');
      };
      // Con menos movimiento no hay animacion que esperar.
      if (!d.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === SALIDA))
        terminar();
    },
    [avisar, terminar],
  );

  const retenidoActual = useRef(retenido);
  retenidoActual.current = retenido;
  /** Cuando lo pide el jugador. */
  const cerrarAMano = useCallback(
    (luego?: () => void) => {
      if (!retenidoActual.current) cerrar(luego);
    },
    [cerrar],
  );

  const cerrarYa = useCallback(() => {
    avisar();
    cerrar();
  }, [avisar, cerrar]);

  const contexto = useMemo(() => ({ cerrar: cerrarAMano, cerrarYa }), [cerrarAMano, cerrarYa]);

  // Si la pagina se va a medio cerrar, el aviso no se pierde.
  useEffect(
    () => () => {
      if (yendose.current === null) return;
      yendose.current();
      avisar();
    },
    [avisar],
  );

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
    } else if (abierto && yendose.current !== null) {
      // Reabierto a medio irse: se queda.
      yendose.current();
      alTerminar.current = undefined;
      avisado.current = false;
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
        if (pulsadoFuera.current && enElVelo(e)) cerrarAMano();
        pulsadoFuera.current = false;
      }}
      // Esc: el navegador lo cerraria de golpe.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        cerrarAMano();
      }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && e.animationName === SALIDA && !e.pseudoElement)
          terminar();
      }}
      // Lo cerro el navegador (un segundo Esc seguido). Un close que llega con el dialogo ya
      // abierto otra vez es de la apertura anterior.
      onClose={() => {
        if (dialogo.current?.open !== true) terminar();
      }}
    >
      <CerrarModal.Provider value={contexto}>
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
            <button
              type="button"
              className="modal-icono modal-cerrar"
              onClick={() => cerrarAMano()}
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

/** Un enlace que cierra el modal antes de navegar: si no, el cierre se pierde al desmontar. */
export function EnlaceCerrando({
  to,
  state,
  children,
}: {
  to: string;
  state?: unknown;
  children: ReactNode;
}) {
  const cerrar = useCerrarModalYa();
  return (
    <Link to={to} state={state} onClick={cerrar}>
      {children}
    </Link>
  );
}
