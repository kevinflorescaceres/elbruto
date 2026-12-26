/**
 * El combate cuando no hay escena que ver: el texto abierto y, en la barra, «Resultado». Sin
 * Pixi, porque tambien se usa cuando no se ha podido bajar el reproductor.
 */
import { useEffect, type ReactNode, type Ref } from 'react';
import { peleonesDe, type CualquierCombate } from './combate.js';
import { EscenaCombate } from './EscenaCombate.js';
import type { Final } from './FinCombate.js';

export function SinEscena({
  replay,
  motivo,
  alTerminar,
  resultado,
  texto,
}: {
  replay: CualquierCombate;
  /** `sin-lienzo`: el navegador no dibuja, y recargar no lo arregla. `sin-bajar`: fallo la red. */
  motivo: 'sin-lienzo' | 'sin-bajar';
  alTerminar?: (final: Final | null) => void;
  resultado?: { abrir: () => void; boton: Ref<HTMLButtonElement> };
  texto?: ReactNode;
}) {
  useEffect(() => alTerminar?.('leido'), [alTerminar]);
  return (
    <EscenaCombate
      peleones={peleonesDe(replay)}
      sinEscena
      pie=""
      {...(resultado !== undefined && { resultado })}
      texto={texto}
      aviso={
        <div className="sin-escena-aviso" role="alert">
          <p>
            {motivo === 'sin-lienzo'
              ? 'Este navegador no puede dibujar la pelea. Aquí la tienes en texto.'
              : 'No se pudo cargar la animación. Aquí tienes la pelea en texto.'}
          </p>
          {motivo === 'sin-bajar' && (
            <button type="button" className="boton-texto" onClick={() => window.location.reload()}>
              Reintentar
            </button>
          )}
        </div>
      }
    />
  );
}
