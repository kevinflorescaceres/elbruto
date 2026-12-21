import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { BruteProfile } from '@camorra/shared';
import { Cara } from './Cara.js';
import { ordenarPeleones } from './ordenPeleones.js';
import { textoSelector } from './portada.js';

/**
 * Con cual de los mios se sale hoy. Primero los que tienen algo que hacer. En el movil
 * es una fila que se desliza; en el escritorio, dos lineas como mucho (ocho y el elegido).
 * Al lado, siempre a la vista, la lista entera. Radios de verdad: las flechas del teclado ya funcionan.
 */
export function SelectorPeleon({
  brutes,
  elegido,
  alElegir,
  bloqueado,
}: {
  brutes: BruteProfile[];
  elegido: string;
  alElegir: (slug: string) => void;
  /** Con una pelea arrancando: es del que esta puesto. */
  bloqueado: boolean;
}) {
  const fila = useRef<HTMLDivElement>(null);
  // El elegido, a la vista. A mano y no con scrollIntoView, que moveria tambien la pagina.
  useEffect(() => {
    const caja = fila.current;
    const opcion = caja?.querySelector('input:checked')?.closest('label');
    if (caja === null || opcion == null) return;
    const [c, o] = [caja.getBoundingClientRect(), opcion.getBoundingClientRect()];
    if (o.left < c.left || o.right > c.right)
      caja.scrollLeft += o.left - c.left - (c.width - o.width) / 2;
  }, [elegido]);
  return (
    <div className="selector-peleon">
      <fieldset disabled={bloqueado}>
        <legend className="solo-lector">Elige peleón</legend>
        <div className="selector-fila" ref={fila}>
          {ordenarPeleones(brutes, 'jugar').map((b) => (
            <label
              key={b.slug}
              className={b.pendingLevelUp ? 'selector-opcion mejora' : 'selector-opcion'}
            >
              <input
                type="radio"
                name="peleon-elegido"
                value={b.slug}
                checked={b.slug === elegido}
                onChange={() => alElegir(b.slug)}
              />
              <Cara appearance={b.appearance} slug={b.slug} />
              <span className="selector-texto">
                <b>{b.name}</b> <span>{textoSelector(b)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Link to="/mis-peleones" className="boton selector-todos">
        Ver los {brutes.length}
        <span className="solo-lector"> peleones</span>
      </Link>
    </div>
  );
}
