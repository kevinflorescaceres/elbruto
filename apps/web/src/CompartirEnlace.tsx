/**
 * Compartir un enlace es como crece el juego (combates y reclutamientos). En el
 * movil va al menu de compartir y en escritorio copia; las dos dicen que ha
 * pasado. Antes se copiaba en silencio y no se sabia si habia funcionado.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Boton } from './ui.js';
import { IconoEnlace } from './iconos.js';

/** En movil abre el menu de compartir (WhatsApp, notas...). En escritorio casi nunca existe. */
const puedeCompartir = (): boolean => typeof navigator.share === 'function';

export function CompartirEnlace({
  url,
  titulo,
  texto,
  dondeCopiar,
  children,
  textos = { compartir: 'Compartir', copiar: 'Copiar enlace' },
  enlace = false,
}: {
  url: string;
  /** Lo que ve quien lo recibe en el menu de compartir. */
  titulo: string;
  texto?: string;
  /** Donde esta el enlace a la vista, para cuando no se puede copiar. */
  dondeCopiar: string;
  /** Lo que va en la fila entre el boton y el aviso. */
  children?: ReactNode;
  /** Lo que dice el boton: "Copiar enlace" a secas no dice de que. */
  textos?: { compartir: string; copiar: string };
  /** Como enlace con su icono (el final del combate): el aviso sale en un globo encima. */
  enlace?: boolean;
}) {
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  // El globo se va solo: tapa lo de debajo. El aviso de texto se queda.
  useEffect(() => {
    if (!enlace || aviso === null) return;
    const t = window.setTimeout(() => setAviso(null), 2500);
    return () => window.clearTimeout(t);
  }, [enlace, aviso]);

  const copiar = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      setAviso({ texto: 'Enlace copiado.', error: false });
    } catch {
      setAviso({ texto: `No se ha podido copiar. Cópialo ${dondeCopiar}.`, error: true });
    }
  };

  const compartir = async (): Promise<void> => {
    try {
      await navigator.share({ title: titulo, text: texto, url });
    } catch (e) {
      // Cerrar el menu de compartir no es un error: no se dice nada.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      await copiar();
    }
  };

  return (
    <>
      {enlace ? (
        <span className="enlace-compartir">
          <button
            type="button"
            className="boton-texto"
            onClick={() => void (puedeCompartir() ? compartir() : copiar())}
          >
            <IconoEnlace />
            {puedeCompartir() ? textos.compartir : textos.copiar}
          </button>
          <span
            className={`globo-aviso${aviso?.error === true ? ' error' : ''}`}
            aria-live="polite"
          >
            {aviso?.texto ?? ''}
          </span>
        </span>
      ) : puedeCompartir() ? (
        <Boton onClick={() => void compartir()}>{textos.compartir}</Boton>
      ) : (
        <Boton onClick={() => void copiar()}>{textos.copiar}</Boton>
      )}
      {/* El aviso va al final de la fila: delante empujaria lo de al lado. */}
      {children}
      {!enlace && (
        <span className={aviso?.error === true ? 'error' : 'apagado'} aria-live="polite">
          {aviso?.texto ?? ''}
        </span>
      )}
    </>
  );
}
