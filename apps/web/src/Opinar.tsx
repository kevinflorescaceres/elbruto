/**
 * El boton de la beta, en la barra de madera de cada pantalla: contar lo que sea
 * (un fallo, una idea, algo que gusto o que sobra) sin buscar donde y sin quitarle
 * sitio al juego. Se guarda en la tabla `Feedback` y avisa por ntfy; la pagina y el
 * tamano de pantalla van solos, para no pedirselos al jugador.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { api, ApiError } from './api.js';
import { IconoBocadillo } from './iconos.js';

const CLAVE_VISTO = 'camorra:opinar-visto';

/**
 * El latido solo la primera vez: tres pulsos en cada carga competian con el
 * combate. El almacen puede no existir o lanzar (modo privado).
 */
function primeraVez(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_VISTO) === null;
  } catch {
    return false;
  }
}

function marcarVisto(): void {
  try {
    window.localStorage.setItem(CLAVE_VISTO, '1');
  } catch {
    // Sin almacen no hay latido que apagar.
  }
}

/** El error del servidor viene sin traducir (validacion, limite): se cuenta en castellano. */
function porQueFallo(error: Error): string {
  if (error instanceof ApiError && error.status === 429)
    return 'Has enviado varios seguidos. Espera un momento y vuelve a probar.';
  return 'No se ha podido enviar. Revisa la conexión y vuelve a probar.';
}

export function Opinar({ className }: { className?: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // Puede haber dos en la misma pagina (barra y texto): ids propios de cada uno.
  const id = useId();
  const { pathname, search } = useLocation();
  const [mensaje, setMensaje] = useState('');
  const [contacto, setContacto] = useState('');
  const [latir] = useState(primeraVez);
  useEffect(() => {
    if (latir) marcarVisto();
  }, [latir]);

  const enviar = useMutation({
    mutationFn: () =>
      api.feedback({
        message: mensaje,
        page: pathname + search,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        ...(contacto.trim() === '' ? {} : { contact: contacto }),
      }),
    onSuccess: () => {
      setMensaje('');
      setContacto('');
    },
  });

  const abrir = () => {
    enviar.reset();
    dialogo.current?.showModal();
  };
  const cerrar = () => dialogo.current?.close();
  const clases = ['boton', 'opinar', latir ? 'latir' : '', className ?? ''].filter(Boolean);

  return (
    <>
      <button type="button" className={clases.join(' ')} onClick={abrir}>
        <IconoBocadillo />
        Opina
      </button>

      <dialog ref={dialogo} className="reporte" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`}>¿Qué te parece Camorra?</h2>
        {enviar.isSuccess ? (
          <>
            <p>Recibido. Gracias: cada mensaje se lee.</p>
            <div className="reporte-acciones">
              <button type="button" className="boton principal" onClick={cerrar} autoFocus>
                Cerrar
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar.mutate();
            }}
          >
            <label htmlFor={`${id}-mensaje`}>Cuéntanos lo que quieras</label>
            <textarea
              id={`${id}-mensaje`}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="Un fallo, una idea, algo que te gustó o que sobra…"
              required
              autoFocus
            />
            <label htmlFor={`${id}-contacto`}>
              Correo o usuario para responderte <span className="apagado">(opcional)</span>
            </label>
            <input
              id={`${id}-contacto`}
              value={contacto}
              onChange={(e) => setContacto(e.target.value)}
              maxLength={200}
              autoComplete="email"
            />
            <p className="apagado reporte-nota">
              Se envía también la página en la que estás y el tamaño de tu pantalla.
            </p>
            {enviar.isError && (
              <p className="reporte-error" role="alert">
                {porQueFallo(enviar.error)}
              </p>
            )}
            <div className="reporte-acciones">
              <button type="button" className="boton" onClick={cerrar}>
                Cancelar
              </button>
              <button
                type="submit"
                className="boton principal"
                disabled={mensaje.trim().length < 5 || enviar.isPending}
              >
                {enviar.isPending ? 'Enviando…' : 'Enviar'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
