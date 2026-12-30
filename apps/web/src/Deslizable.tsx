/**
 * Varias tablas de la misma pagina: solapas arriba y, en el movil, se pasa de una a otra con el
 * dedo. La vista va en la direccion (`?ver=`), sin entrada nueva en el historial: «atras» sale.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useMovil } from './useCarrusel.js';

export interface Vista {
  /** Lo que va en `?ver=`. La primera no lo lleva. */
  id: string;
  nombre: string;
  /** Con muchas, en el movil la solapa lleva esto y el nombre entero encabeza la tabla. */
  corto?: string;
  emblema?: ReactNode;
  /** `activa`: es la que se ve. La otra esta al lado, para cuando se deslice. */
  panel: (activa: boolean) => ReactNode;
}

/** Sin eventos de scroll en este rato, esta quieto. `scrollend` aun no esta en todos los Safari. */
const QUIETO_MS = 100;

/** A que altura de la pantalla empieza la tabla con sus solapas justo bajo la barra de arriba. */
function alturaALaVista(solapas: HTMLElement, caja: HTMLElement): number {
  const barra = document.querySelector('.barra-superior')?.getBoundingClientRect().bottom ?? 0;
  const deSolapas = caja.getBoundingClientRect().top - solapas.getBoundingClientRect().top;
  return Math.max(0, barra) + deSolapas;
}

export function Deslizable({
  etiqueta,
  vistas,
}: {
  etiqueta: string;
  vistas: readonly [Vista, ...Vista[]];
}) {
  const [params, setParams] = useSearchParams();
  const movil = useMovil();
  const caja = useRef<HTMLDivElement>(null);
  const solapas = useRef<HTMLDivElement>(null);
  const actual = Math.max(
    0,
    vistas.findIndex((v) => v.id === params.get('ver')),
  );

  /** Donde tiene que acabar cuando se mueve sola (una solapa tocada). Nulo: la lleva el dedo. */
  const destino = useRef<number | null>(null);
  const elegir = useRef((_: number): void => undefined);
  useEffect(() => {
    elegir.current = (i) => {
      const vista = vistas[i];
      if (vista === undefined || i === actual) return;
      setParams(i === 0 ? {} : { ver: vista.id }, { replace: true });
    };
  });

  /*
   * El alto lo da la tabla activa, y la de al lado empieza a la altura de la pantalla (`--bajo`):
   * a mitad de una lista larga, deslizar ensenaba un hueco. Al quedarse quieto se sube la pagina
   * lo mismo que se habia bajado la tabla, y no se nota el cambio.
   */
  useEffect(() => {
    const el = caja.current;
    if (!movil || el === null) return;
    let reloj: number | undefined;
    const alTocar = (): void => {
      destino.current = null;
      if (solapas.current === null) return;
      const vista = alturaALaVista(solapas.current, el);
      const bajo = Math.max(0, vista - el.getBoundingClientRect().top);
      el.style.setProperty('--bajo', `${bajo}px`);
    };
    const alDeslizar = (): void => {
      window.clearTimeout(reloj);
      reloj = window.setTimeout(() => {
        const va = destino.current;
        destino.current = null;
        // Cortada a mitad de camino, parecia que el dedo la habia devuelto a la de antes.
        if (va !== null) el.scrollTo({ left: va * el.clientWidth, behavior: 'instant' });
        else elegir.current(Math.round(el.scrollLeft / el.clientWidth));
      }, QUIETO_MS);
    };
    el.addEventListener('pointerdown', alTocar, { passive: true });
    el.addEventListener('scroll', alDeslizar, { passive: true });
    return () => {
      window.clearTimeout(reloj);
      el.removeEventListener('pointerdown', alTocar);
      el.removeEventListener('scroll', alDeslizar);
    };
  }, [movil]);

  const primera = useRef(true);
  useLayoutEffect(() => {
    const el = caja.current;
    const alEntrar = primera.current;
    primera.current = false;
    if (!movil || el === null) return;
    const bajo = parseFloat(el.style.getPropertyValue('--bajo')) || 0;
    el.style.removeProperty('--bajo');
    if (bajo > 0 && !alEntrar && solapas.current !== null) {
      const arriba = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: arriba - alturaALaVista(solapas.current, el),
        behavior: 'instant',
      });
    }
    // Si llego deslizando ya esta en su sitio, y no se mueve.
    const izquierda = actual * el.clientWidth;
    if (Math.abs(el.scrollLeft - izquierda) < 2) return;
    destino.current = actual;
    const quieto = alEntrar || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: izquierda, behavior: quieto ? 'instant' : 'smooth' });
  }, [actual, movil]);

  return (
    <>
      <div
        ref={solapas}
        className={`solapas de-vistas${vistas.some((v) => v.emblema) ? ' con-emblema' : ''}`}
        role="group"
        aria-label={etiqueta}
      >
        {vistas.map((v, i) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={i === actual}
            onClick={() => elegir.current(i)}
          >
            {v.emblema}
            {v.corto !== undefined && movil ? v.corto : v.nombre}
          </button>
        ))}
      </div>
      {movil ? (
        <div ref={caja} className="deslizable">
          {vistas.map((v, i) => (
            // `inert`: lo que no se ve no entra en el Tab ni lo lee el lector de pantalla.
            <section
              key={v.id}
              aria-label={v.nombre}
              className={i === actual ? 'activa' : undefined}
              inert={i !== actual}
            >
              {v.corto !== undefined && <h2 className="deslizable-nombre">{v.nombre}</h2>}
              {v.panel(i === actual)}
            </section>
          ))}
        </div>
      ) : (
        <section aria-label={vistas[actual]?.nombre}>{vistas[actual]?.panel(true)}</section>
      )}
    </>
  );
}
