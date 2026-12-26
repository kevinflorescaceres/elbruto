/**
 * El lienzo del escenario de la ficha (`escenaFicha.ts`). Se carga aparte, con
 * Pixi: hasta que esta listo, y si no hay WebGL, se ve el retrato quieto que le
 * pasa la pagina. Los gestos llegan por `gesto`; `vez` cambia en cada toque,
 * para que tocar dos veces la misma arma la use dos veces. Con `pausado` no se pinta
 * aunque se vea: el de la ficha, mientras la armeria tiene el suyo abierto.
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
  pausado?: boolean;
  /** Sin el nombre flotando sobre la cabeza: en el probador no cabe y ya lo dice la cartela. */
  sinLetrero?: boolean;
}

/** La parte del lienzo que tiene que verse para cambiarle el aspecto. */
const A_LA_VISTA = 0.4;

function resolucion(contenedor: HTMLElement): number {
  // La escala de lo dibujado, no la del lienzo: en uno apaisado el encaje
  // (`.ficha-escena .escena-lienzo canvas`) lo achica para no recortar mas del 15 % del alto.
  const { width, height } = contenedor.getBoundingClientRect();
  const escala = Math.min(width / LIENZO_FICHA.width, height / (0.85 * LIENZO_FICHA.height));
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
  pausado = false,
  sinLetrero = false,
}: PropsEscena) {
  const host = useRef<HTMLDivElement>(null);
  const app = useRef<Application | null>(null);
  const visible = useRef(true);
  const quieto = useRef(pausado);
  quieto.current = pausado;
  const escena = useRef<EscenaFicha | null>(null);
  // El aspecto que hay pintado y el que toca: se cambia cuando se puede ver, no debajo de un
  // modal ni fuera de la pantalla.
  const vestido = useRef(appearance);
  const porVestir = useRef(appearance);
  porVestir.current = appearance;
  const aLaVista = useRef(false);
  const vestir = () => {
    if (escena.current === null || quieto.current || !aLaVista.current) return;
    if (vestido.current === porVestir.current) return;
    vestido.current = porVestir.current;
    escena.current.vestir(porVestir.current);
  };
  const [listo, setListo] = useState(false);
  const clave = `${slug}|${pets.join(',')}`;

  useEffect(() => {
    const contenedor = host.current;
    if (contenedor === null) return;
    let cancelado = false;
    let mirador: IntersectionObserver | null = null;
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    void (async () => {
      try {
        const aplicacion = new Application();
        await aplicacion.init({
          width: LIENZO_FICHA.width,
          height: LIENZO_FICHA.height,
          background: aEntero(TOKENS.papelHondo),
          antialias: true,
          skipExtensionImports: true,
          resolution: resolucion(contenedor),
        });
        if (cancelado) {
          aplicacion.destroy(true, { children: true });
          return;
        }
        app.current = aplicacion;
        // El tamano lo pone el CSS (`.ficha-escena .escena-lienzo canvas`): el encaje que
        // recorta como mucho un 15 % del alto. Pixi lo fija en px al iniciar: se le quita.
        aplicacion.canvas.style.removeProperty('width');
        aplicacion.canvas.style.removeProperty('height');
        aplicacion.canvas.setAttribute('aria-hidden', 'true');
        contenedor.appendChild(aplicacion.canvas);
        vestido.current = porVestir.current;
        escena.current = montarEscenaFicha(
          aplicacion,
          { appearance: porVestir.current, slug, name, arma, pets },
          sinMovimiento,
          sinLetrero,
        );
        // Fuera de la pantalla no se pinta: la ficha es larga y el lienzo se queda arriba.
        mirador = new IntersectionObserver(
          (entradas) => {
            const entrada = entradas.at(-1);
            if (entrada === undefined) return;
            visible.current = entrada.isIntersecting;
            aLaVista.current = entrada.intersectionRatio >= A_LA_VISTA;
            if (entrada.isIntersecting && !quieto.current) aplicacion.ticker.start();
            else aplicacion.ticker.stop();
            vestir();
          },
          { threshold: [0, A_LA_VISTA] },
        );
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
      app.current?.destroy(true, { children: true });
      app.current = null;
      setListo(false);
    };
    // El arma de la mano va aparte, abajo: cambiarla no vuelve a montar el lienzo.
  }, [clave]);

  // Antes que el gesto: si llegan a la vez, queda en la mano la que se ha tocado.
  useEffect(() => {
    if (listo) escena.current?.empunar(arma);
  }, [arma, listo]);

  useEffect(() => {
    if (gesto !== null && listo) escena.current?.hacer(gesto.g);
  }, [gesto, listo]);

  useEffect(() => {
    if (listo) escena.current?.enfocarBicho(bichoEnPie);
  }, [bichoEnPie, listo]);

  useEffect(() => {
    const ticker = app.current?.ticker;
    if (!listo || ticker === undefined) return;
    if (pausado || !visible.current) ticker.stop();
    else ticker.start();
    vestir();
  }, [pausado, listo, appearance]);

  return (
    <div className={listo ? 'escena-lienzo listo' : 'escena-lienzo'} ref={host}>
      {!listo && retrato}
    </div>
  );
}
