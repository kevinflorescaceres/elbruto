/**
 * Varias tablas de la misma pagina: solapas arriba y, en el movil, se pasa de una a otra con el
 * dedo. La vista va en la direccion (`?ver=`), sin entrada nueva en el historial: «atras» sale.
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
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

/** Lo que tarda en llegar a la otra tabla. El `scroll-snap` del navegador va a su ritmo. */
const LLEGAR_MS = 180;
/** Hasta aqui no se sabe si el dedo va de lado o hacia abajo. */
const HOLGURA = 8;
/** Px por ms al soltar: con menos no es un empujon, y decide lo recorrido. */
const EMPUJON = 0.2;
/** Lo recorrido, en anchos, para pasar sin empujon. */
const RECORRIDO = 0.25;
/** La velocidad al soltar se mide sobre este rato: quien frena antes de soltar no empuja. */
const MUESTRA_MS = 100;

interface Dedo {
  id: number;
  x: number;
  y: number;
  /** Lo que hay que restarle al dedo para saber donde va la caja. Nulo: aun no se sabe si va de lado. */
  agarre: number | null;
  muestras: { x: number; t: number }[];
}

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

  /** La solapa se marca al soltar; la direccion cambia al llegar. Nulo: la de la direccion. */
  const [marcada, setMarcada] = useState<number | null>(null);
  const [antes, setAntes] = useState(actual);
  if (antes !== actual) {
    setAntes(actual);
    setMarcada(null);
  }

  /** La tabla a la que va, o en la que esta. */
  const va = useRef(actual);
  const cuadro = useRef<number | null>(null);
  const dedo = useRef<Dedo | null>(null);
  const deAhora = useRef(actual);
  const elegir = useRef((_: number): void => undefined);
  useLayoutEffect(() => {
    deAhora.current = actual;
    elegir.current = (i) => {
      const vista = vistas[i];
      if (vista === undefined || i === actual) return;
      setParams(i === 0 ? {} : { ver: vista.id }, { replace: true });
    };
  });

  /*
   * El alto lo da la tabla activa, y la de al lado empieza a la altura de la pantalla (`--bajo`):
   * a mitad de una lista larga, deslizar ensenaba un hueco. Al llegar se sube la pagina
   * lo mismo que se habia bajado la tabla, y no se nota el cambio.
   */
  const alinear = (el: HTMLElement): void => {
    // Aun no se ha pintado la ultima elegida: tras pintarla, la pagina ya queda en su sitio.
    if (solapas.current === null || va.current !== deAhora.current) return;
    const vista = alturaALaVista(solapas.current, el);
    const bajo = Math.max(0, vista - el.getBoundingClientRect().top);
    el.style.setProperty('--bajo', `${bajo}px`);
  };

  const parar = (): void => {
    if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
    cuadro.current = null;
  };

  const irA = (i: number): void => {
    const el = caja.current;
    if (el === null) {
      elegir.current(i);
      return;
    }
    parar();
    va.current = i;
    setMarcada(i);
    const desde = el.scrollLeft;
    const falta = i * el.clientWidth - desde;
    const quieto =
      Math.abs(falta) < 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quieto) {
      el.scrollLeft = desde + falta;
      elegir.current(i);
      return;
    }
    const inicio = performance.now();
    const paso = (ahora: number): void => {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / LLEGAR_MS));
      el.scrollLeft = desde + falta * (1 - (1 - t) ** 3);
      if (t < 1) {
        cuadro.current = requestAnimationFrame(paso);
        return;
      }
      cuadro.current = null;
      elegir.current(i);
    };
    cuadro.current = requestAnimationFrame(paso);
  };

  const alTocar = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    alinear(e.currentTarget);
    dedo.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      agarre: null,
      muestras: [{ x: e.clientX, t: e.timeStamp }],
    };
  };

  const alMover = (e: PointerEvent<HTMLDivElement>): void => {
    const d = dedo.current;
    if (d?.id !== e.pointerId) return;
    const el = e.currentTarget;
    if (d.agarre === null) {
      const deLado = Math.abs(e.clientX - d.x);
      if (deLado < HOLGURA || deLado <= Math.abs(e.clientY - d.y)) return;
      // Iba de camino a otra tabla: el dedo la toma donde esta, y esa ya cuenta como elegida.
      if (cuadro.current !== null) {
        parar();
        elegir.current(va.current);
      }
      d.agarre = el.scrollLeft + e.clientX;
    }
    el.scrollLeft = d.agarre - e.clientX;
    // La anterior siempre: con la pagina ocupada, el navegador junta varios movimientos en uno.
    d.muestras = [
      ...d.muestras.filter((m, i, l) => i === l.length - 1 || e.timeStamp - m.t <= MUESTRA_MS),
      { x: e.clientX, t: e.timeStamp },
    ];
  };

  const alSoltar = (e: PointerEvent<HTMLDivElement>): void => {
    const d = dedo.current;
    if (d?.id !== e.pointerId) return;
    dedo.current = null;
    if (d.agarre === null) return;
    const el = e.currentTarget;
    const primera = d.muestras[0];
    const ultima = d.muestras.at(-1);
    const freno = ultima === undefined || e.timeStamp - ultima.t > MUESTRA_MS;
    const velocidad =
      freno || primera === undefined || ultima.t === primera.t
        ? 0
        : (primera.x - ultima.x) / (ultima.t - primera.t);
    // Lo que se movio el dedo y no la caja: tomada a medio camino, el segundo gesto cuenta entero.
    const avance = d.x - (ultima?.x ?? d.x);
    const empuja = Math.abs(velocidad) >= EMPUJON;
    const seArrepiente = empuja && Math.sign(velocidad) !== Math.sign(avance);
    const pasa = !seArrepiente && (empuja || Math.abs(avance) >= RECORRIDO * el.clientWidth);
    irA(Math.min(vistas.length - 1, Math.max(0, va.current + (pasa ? Math.sign(avance) : 0))));
  };

  useLayoutEffect(() => {
    const el = caja.current;
    if (!movil || el === null) return;
    const bajo = parseFloat(el.style.getPropertyValue('--bajo')) || 0;
    el.style.removeProperty('--bajo');
    if (bajo > 0 && solapas.current !== null) {
      const arriba = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: arriba - alturaALaVista(solapas.current, el),
        behavior: 'instant',
      });
    }
    // Con el dedo encima o de camino a otra, la caja la llevan ellos.
    if (dedo.current !== null || cuadro.current !== null) return;
    va.current = actual;
    el.scrollLeft = actual * el.clientWidth;
  }, [actual, movil]);

  // Al girar el telefono cambia el ancho, y se quedaba entre dos tablas.
  useEffect(() => {
    const cuadrar = (): void => {
      const el = caja.current;
      if (el !== null && dedo.current === null) el.scrollLeft = va.current * el.clientWidth;
    };
    window.addEventListener('resize', cuadrar);
    return () => {
      window.removeEventListener('resize', cuadrar);
      if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
    };
  }, []);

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
            aria-pressed={i === (marcada ?? actual)}
            onClick={() => {
              if (caja.current !== null) alinear(caja.current);
              irA(i);
            }}
          >
            {v.emblema}
            {v.corto !== undefined && movil ? v.corto : v.nombre}
          </button>
        ))}
      </div>
      {movil ? (
        <div
          ref={caja}
          className="deslizable"
          onPointerDown={alTocar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
        >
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
