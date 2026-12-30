/**
 * La franja bajo la barra: el aviso para todos (`pnpm admin avisar`) o, si el juego esta en
 * mantenimiento, que lo esta. Va debajo de la barra y no encima: la barra se pinta antes de que
 * baje el JS (index.html), y encima la empujaria.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';
import { avisoCerrado, cerrarAviso } from './avisoCerrado.js';
import { enMantenimiento, seguirMantenimiento } from './mantenimiento.js';

const CADA_MS = 2 * 60_000;
/** En mantenimiento la misma consulta dice cuando ha vuelto. */
const CADA_MS_EN_MANTENIMIENTO = 10_000;

export function FranjaAviso() {
  const mantenimiento = useSyncExternalStore(seguirMantenimiento, enMantenimiento);
  // Con la pestana oculta no pregunta (`refetchIntervalInBackground`).
  const { data } = useQuery({
    queryKey: ['aviso'],
    queryFn: api.aviso,
    // Cada pagina monta la suya: navegar no vuelve a preguntar.
    staleTime: CADA_MS / 2,
    refetchInterval: mantenimiento ? CADA_MS_EN_MANTENIMIENTO : CADA_MS,
  });
  const [cerrado, setCerrado] = useState(() => avisoCerrado());

  const cliente = useQueryClient();
  useEffect(() => {
    if (!mantenimiento) return;
    // Al volver, lo que fallo durante el corte se pide otra vez: la pagina se arregla sola.
    return () => {
      if (!enMantenimiento())
        void cliente.refetchQueries({ predicate: (q) => q.state.status === 'error' });
    };
  }, [mantenimiento, cliente]);

  const aviso = data?.aviso ?? null;
  const cerrar = (id: string): void => {
    cerrarAviso(id);
    setCerrado(id);
    // El boton se va con la franja: sin esto el foco caeria al principio de la pagina.
    document.getElementById('contenido')?.focus({ preventScroll: true });
  };

  return (
    // Siempre montado: un lector solo lee lo que aparece dentro de una region que ya estaba.
    <div role="status">
      {mantenimiento ? (
        <div className="franja">
          <p>Estamos de mantenimiento. El juego vuelve en un rato.</p>
        </div>
      ) : (
        aviso !== null &&
        aviso.id !== cerrado && (
          <div className="franja">
            <p>{aviso.texto}</p>
            <button type="button" aria-label="Cerrar el aviso" onClick={() => cerrar(aviso.id)}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3l10 10M13 3 3 13" />
              </svg>
            </button>
          </div>
        )
      )}
    </div>
  );
}
