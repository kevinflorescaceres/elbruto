import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { masCercano } from './masCercano.js';

/** El mismo corte que `.rivales` en styles.css: por debajo, carrusel; desde ahi, rejilla. */
const MOVIL = '(max-width: 47.99rem)';

/** Sin eventos de scroll en este rato, esta quieto. `scrollend` aun no esta en todos los Safari. */
const QUIETO_MS = 120;

function seguirMovil(avisar: () => void): () => void {
  const consulta = window.matchMedia(MOVIL);
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
}

export const esMovil = (): boolean => window.matchMedia(MOVIL).matches;

/** Si la pantalla es de movil, al dia si cambia de ancho. */
export const useMovil = (): boolean => useSyncExternalStore(seguirMovil, esMovil);

const centroDe = (el: Element): number => {
  const caja = el.getBoundingClientRect();
  return caja.left + caja.width / 2;
};

/**
 * Una fila que se desliza con el scroll del navegador (`scroll-snap`): dice que hijo
 * esta centrado y si aun se mueve. `total` es cuantos hijos hay, para volver a mirar
 * cuando cambian. En escritorio, o si `permitido` es false (la opcion de Opciones), no
 * hace nada (`activo` a false).
 */
export function useCarrusel(total: number, permitido = true) {
  // En estado y no en un ref: si la caja llega tarde, el efecto tiene que enterarse.
  const [caja, setCaja] = useState<HTMLElement | null>(null);
  const activo = useMovil() && permitido;
  const [indice, setIndice] = useState(0);
  const [moviendo, setMoviendo] = useState(false);
  // Si va camino de una tarjeta pedida (un toque, una flecha): ya se sabe cual queda, y
  // el boton de pelear no se apaga. Deslizar con el dedo o la rueda lo cancela.
  const conDestino = useRef(false);

  useLayoutEffect(() => {
    if (caja === null || !activo) return;
    setIndice(masCercano([...caja.children].map(centroDe), centroDe(caja)));
  }, [caja, activo, total]);

  useEffect(() => {
    if (caja === null || !activo) return;
    let reloj: number | undefined;
    const aMano = () => {
      conDestino.current = false;
    };
    const alDeslizar = () => {
      if (!conDestino.current) setMoviendo(true);
      window.clearTimeout(reloj);
      reloj = window.setTimeout(() => {
        setIndice(masCercano([...caja.children].map(centroDe), centroDe(caja)));
        setMoviendo(false);
        conDestino.current = false;
      }, QUIETO_MS);
    };
    caja.addEventListener('scroll', alDeslizar, { passive: true });
    caja.addEventListener('pointerdown', aMano, { passive: true });
    caja.addEventListener('wheel', aMano, { passive: true });
    return () => {
      caja.removeEventListener('scroll', alDeslizar);
      caja.removeEventListener('pointerdown', aMano);
      caja.removeEventListener('wheel', aMano);
      window.clearTimeout(reloj);
      setMoviendo(false);
    };
  }, [caja, activo]);

  const centrar = useCallback(
    (i: number, deGolpe = false) => {
      const hijo = caja?.children[i];
      if (caja === null || hijo === undefined) return;
      const quieto = deGolpe || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      conDestino.current = true;
      setIndice(i);
      setMoviendo(false);
      // A una posicion y no `scrollBy`: ese se para en cada tarjeta (`scroll-snap-stop`).
      caja.scrollTo({
        left: caja.scrollLeft + centroDe(hijo) - centroDe(caja),
        behavior: quieto ? 'instant' : 'smooth',
      });
    },
    [caja],
  );

  /** Enfoca el boton del hijo `i`: la tarjeta misma, o el de «Mostrar mas». */
  const enfocar = useCallback(
    (i: number) => {
      const hijo = caja?.children[i];
      const boton = hijo instanceof HTMLButtonElement ? hijo : hijo?.querySelector('button');
      // En el carrusel el scroll lo lleva `centrar`.
      boton?.focus({ preventScroll: activo });
    },
    [caja, activo],
  );

  return { ref: setCaja, activo, indice, moviendo, centrar, enfocar };
}
