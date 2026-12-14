/**
 * El lienzo del escenario de la ficha (`escenaFicha.ts`). Se carga aparte, con
 * Pixi: hasta que esta listo, y si no hay WebGL, se ve el retrato quieto que le
 * pasa la pagina. Los gestos llegan por `gesto`; `vez` cambia en cada toque,
 * para que tocar dos veces la misma arma la use dos veces.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Application } from 'pixi.js';
// Igual que en `FightPlayer.tsx`: extensiones, sin eval por la CSP, y el
// renderer de WebGL en este mismo trozo.
import 'pixi.js/browser';
import 'pixi.js/unsafe-eval';
export { WebGLRenderer } from 'pixi.js';
import type { Appearance } from '@camorra/engine';
import { aEntero, TOKENS } from '@camorra/shared';
import { LIENZO_FICHA, montarEscenaFicha, type EscenaFicha, type Gesto } from './escenaFicha.js';

export interface PropsEscena {
  appearance: Appearance;
  slug: string;
  name: string;
  arma: string;
  pets: string[];
  gesto: { g: Gesto; vez: number } | null;
  /** El indice del bicho que esta de pie, o null si todos echados. */
  bichoEnPie: number | null;
  /** Lo que se ve hasta que hay lienzo, o si no puede haberlo. */
  retrato: ReactNode;
}

function resolucion(contenedor: HTMLElement): number {
  const { width } = contenedor.getBoundingClientRect();
  const escala = width / LIENZO_FICHA.width;
  const densidad = window.devicePixelRatio || 1;
  return Math.max(0.75, escala > 0 ? densidad * Math.min(1, escala) : densidad);
}

export function EscenaFichaLienzo({
  appearance,
  slug,
  name,
  arma,
  pets,
  gesto,
  bichoEnPie,
  retrato,
}: PropsEscena) {
  const host = useRef<HTMLDivElement>(null);
  const escena = useRef<EscenaFicha | null>(null);
  const [listo, setListo] = useState(false);
  const clave = `${slug}|${pets.join(',')}`;

  useEffect(() => {
    const contenedor = host.current;
    if (contenedor === null) return;
    let cancelado = false;
    let app: Application | null = null;
    let mirador: IntersectionObserver | null = null;
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    void (async () => {
      try {
        const aplicacion = new Application();
        await aplicacion.init({
          width: LIENZO_FICHA.width,
          height: LIENZO_FICHA.height,
          background: aEntero(TOKENS.pizarraHonda),
          antialias: true,
          skipExtensionImports: true,
          resolution: resolucion(contenedor),
        });
        if (cancelado) {
          aplicacion.destroy(true, { children: true });
          return;
        }
        app = aplicacion;
        aplicacion.canvas.style.width = '100%';
        aplicacion.canvas.style.height = '100%';
        aplicacion.canvas.setAttribute('aria-hidden', 'true');
        contenedor.appendChild(aplicacion.canvas);
        escena.current = montarEscenaFicha(
          aplicacion,
          { appearance, slug, name, arma, pets },
          sinMovimiento,
        );
        // Fuera de la pantalla no se pinta: la ficha es larga y el lienzo se queda arriba.
        mirador = new IntersectionObserver(([entrada]) => {
          if (entrada === undefined) return;
          if (entrada.isIntersecting) aplicacion.ticker.start();
          else aplicacion.ticker.stop();
        });
        mirador.observe(contenedor);
        setListo(true);
      } catch (error) {
        console.error(error);
      }
    })();

    return () => {
      cancelado = true;
      mirador?.disconnect();
      escena.current?.destruir();
      escena.current = null;
      app?.destroy(true, { children: true });
      setListo(false);
    };
    // El arma de la mano solo cuenta al montar: luego la cambian los gestos.
  }, [clave]);

  useEffect(() => {
    if (gesto !== null && listo) escena.current?.hacer(gesto.g);
  }, [gesto, listo]);

  useEffect(() => {
    if (listo) escena.current?.enfocarBicho(bichoEnPie);
  }, [bichoEnPie, listo]);

  return (
    <div className={listo ? 'escena-lienzo listo' : 'escena-lienzo'} ref={host}>
      {!listo && retrato}
    </div>
  );
}
