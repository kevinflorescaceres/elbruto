import { useId } from 'react';
import type { Stat } from '@camorra/engine';
import { cifraEnCombate, ESTADISTICAS, QUE_HACE } from './ui.js';

/** «¿Qué le subes?»: a que estadistica van los puntos de un arma. Van juntos a una sola. */
export function EligePunto({
  titulo,
  puntos,
  brute,
  elegido,
  elegir,
  disabled,
}: {
  titulo: string;
  puntos: number;
  /** Las cifras a las que se suman. */
  brute: Record<Stat, number> & { pets: readonly string[] };
  elegido: Stat | null;
  elegir: (stat: Stat) => void;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <div className="elige-punto" role="group" aria-labelledby={id}>
      <h3 id={id}>{titulo}</h3>
      <div className="elige-punto-opciones">
        {ESTADISTICAS.map(([etiqueta, campo]) => (
          <button
            key={campo}
            type="button"
            className="tarjeta tarjeta-boton"
            aria-pressed={elegido === campo}
            disabled={disabled}
            onClick={() => elegir(campo)}
          >
            <strong>
              {etiqueta} {cifraEnCombate(brute, campo)} →{' '}
              {cifraEnCombate({ ...brute, [campo]: brute[campo] + puntos }, campo)}
            </strong>
            <span className="apagado">{QUE_HACE[campo].corto}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
