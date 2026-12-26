import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { aparienciaCompleta } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { api, ApiError } from './api.js';
import type { Aspecto } from './art/opciones.js';
import { EditorAspecto } from './EditorAspecto.js';
import { Boton } from './ui.js';

/**
 * El unico cambio de aspecto de un peleon, en su ficha. Solo lo ve su dueno, y puede dejarlo
 * para otro dia: por eso va al final de sus datos y no arriba.
 */
export function CambiarAspecto({
  brute: b,
  alAbrir,
}: {
  brute: BruteProfile;
  /** La ficha para su escena mientras el editor la tapa. */
  alAbrir: (abierto: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<'cerrado' | 'abierto' | 'yendose'>('cerrado');
  // Al gastarlo se queda el aviso en su sitio, con el foco: el boton ya no esta.
  const [hecho, setHecho] = useState(false);
  const aviso = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!hecho || editor !== 'cerrado') return;
    aviso.current?.focus({ preventScroll: true });
    // En el movil el peleon queda arriba, fuera de la pantalla: se vuelve a el, que cambia ahora.
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .querySelector('.ficha-escena')
      ?.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  }, [hecho, editor]);

  const guardar = useMutation({
    mutationFn: (aspecto: Aspecto) => api.cambiarAspecto(b.slug, aspecto),
    onSuccess: () => setEditor('yendose'),
  });
  /** Con la ventana ya cerrada: repintar mientras se iba se comia la animacion en un movil. */
  const estrenar = ({ appearance, cambioAspecto }: BruteProfile) => {
    setHecho(true);
    queryClient.setQueryData<BruteProfile>(['brute', b.slug], (antes) =>
      antes === undefined ? antes : { ...antes, appearance, cambioAspecto },
    );
    // Su cara sale en la portada, las tablas y las listas.
    void queryClient.invalidateQueries();
  };

  if (!b.cambioAspecto && !hecho) return null;
  return (
    <section aria-labelledby="aspecto-titulo">
      <h2 className="rotulo" id="aspecto-titulo">
        Aspecto
      </h2>
      {b.cambioAspecto ? (
        <div className="aspecto-aviso">
          <p>Puedes cambiarle el aspecto una sola vez. Pelea igual.</p>
          <Boton
            disabled={guardar.isPending}
            onClick={() => {
              guardar.reset();
              setEditor('abierto');
              alAbrir(true);
            }}
          >
            {guardar.isPending ? 'Guardando…' : 'Cambiar aspecto'}
          </Boton>
        </div>
      ) : (
        <p ref={aviso} tabIndex={-1} className="aspecto-hecho">
          Listo, {b.name} se queda así.
        </p>
      )}
      {editor !== 'cerrado' && (
        <EditorAspecto
          nombre={b.name}
          slug={b.slug}
          inicial={aparienciaCompleta(b.appearance, b.slug)}
          guardar={(aspecto) => guardar.mutate(aspecto)}
          unaVez={{
            abierto: editor === 'abierto',
            // Tambien mientras se va: el pie no vuelve a «Que quede así».
            guardando: guardar.isPending || editor === 'yendose',
            error:
              guardar.error === null
                ? null
                : guardar.error instanceof ApiError
                  ? guardar.error.message
                  : 'No se ha podido guardar. Inténtalo otra vez.',
            olvidarError: () => {
              if (guardar.isError) guardar.reset();
            },
          }}
          alCerrar={() => {
            setEditor('cerrado');
            alAbrir(false);
            if (guardar.data !== undefined) estrenar(guardar.data.brute);
          }}
        />
      )}
    </section>
  );
}
