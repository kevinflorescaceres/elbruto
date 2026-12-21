/**
 * La plaza del hero, a todo el ancho, con dos peleones pegandose en bucle (`art/pelea.ts`).
 * Es SVG movido a mano: la portada no carga Pixi. Entre dibujo y dibujo solo cambian las
 * transformaciones de las partes; el dibujo se rehace cuando cambia la cara o el giro.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Appearance } from '@camorra/engine';
import { anchoNombre } from './anchoNombre.js';
import { chispaSvg } from './art/golpe.js';
import {
  capaDe,
  estaTumbado,
  lookFrom,
  pasoDeGiro,
  type ArmaVista,
  type Expresion,
  type PartName,
} from './art/parts.js';
import { chispaDe, enGuardiaEn, INSTANTE, momentoDe, type Momento } from './art/pelea.js';
import plaza from './art/plaza.svg';
import { figuraDe, manoDe, transformDe } from './art/svg.js';

export interface Contendiente {
  appearance: Appearance;
  slug: string;
  nombre: string;
  weapon?: ArmaVista;
  /** Solo la silueta: todavia no es nadie. */
  sombra?: boolean;
}

/** Como en el combate: los pies y la escala del lienzo de 1440 x 420. */
const SUELO = 357;
const ESCALA = 1.75;
/** El punto medio entre los dos, a la derecha de la fuente. El CSS lo centra (`--foco`). */
const FOCO = 880;
/** De un peleon al medio, en guardia. */
const LEJOS = 50 * ESCALA;

/** Un cartel no pasa de aqui: dos nombres largos no se pisan. */
const ANCHO_CARTEL = 160;

const reducido = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pinta a uno en `g`, rehaciendo el dibujo solo si hace falta. */
function pintor(g: SVGGElement, quien: Contendiente) {
  const look = lookFrom(quien.appearance, quien.slug);
  let hecho = '';
  let partes: { nodo: Element; parte: string }[] = [];
  return ({ frame, cara }: { frame: Momento['frame']; cara: Expresion }) => {
    const giro = frame.parts.torso?.giro ?? 0;
    const tumbado = frame.parts.hips?.tumbado ?? 0;
    const clave = [
      cara,
      pasoDeGiro(giro),
      estaTumbado(tumbado),
      capaDe('armBack', giro, tumbado),
      capaDe('armFront', giro, tumbado),
    ].join();
    if (clave !== hecho) {
      // Rutas y colores nuestros: ningun texto del jugador.
      g.innerHTML = figuraDe(look, frame, quien.weapon, cara);
      partes = [...g.querySelectorAll('[data-parte]')].map((nodo) => ({
        nodo,
        parte: nodo.getAttribute('data-parte') ?? '',
      }));
      hecho = clave;
      return;
    }
    for (const { nodo, parte } of partes) {
      nodo.setAttribute(
        'transform',
        parte === 'mano' ? manoDe(frame) : transformDe(look, frame, parte as PartName),
      );
    }
  };
}

function Cartel({ x, nombre }: { x: number; nombre: string }) {
  const em = anchoNombre(nombre);
  const letra = Math.min(18, (ANCHO_CARTEL - 18) / em);
  const ancho = em * letra + 18;
  return (
    <g transform={`translate(${x} 384)`}>
      <g className="hero-nombre">
        <rect x={-ancho / 2} y={-14} width={ancho} height={28} rx={3} />
        <text textAnchor="middle" y={letra * 0.33} fontSize={letra}>
          {nombre}
        </text>
      </g>
    </g>
  );
}

export function PeleaPortada({
  lados,
  pelean,
  descripcion,
}: {
  lados: readonly [Contendiente, Contendiente];
  /** Se pegan; si no, solo estan en guardia. */
  pelean: boolean;
  descripcion: string;
}) {
  const figuras = useRef<(SVGGElement | null)[]>([]);
  const sitios = useRef<(SVGGElement | null)[]>([]);
  const sombras = useRef<(SVGEllipseElement | null)[]>([]);
  const chispa = useRef<SVGGElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [parada, setParada] = useState(reducido);
  const estrella = useMemo(chispaSvg, []);

  useEffect(() => {
    const [g0, g1] = figuras.current;
    if (g0 == null || g1 == null) return;
    const pintores = [pintor(g0, lados[0]), pintor(g1, lados[1])] as const;

    const pintar = (t: number) => {
      ([0, 1] as const).forEach((i) => {
        const m = pelean ? momentoDe(i, t) : enGuardiaEn(t, i * 0.7);
        pintores[i](m);
        const hacia = i === 0 ? 1 : -1;
        const x = FOCO - hacia * (LEJOS - m.avanza * ESCALA);
        sitios.current[i]?.setAttribute(
          'transform',
          `translate(${x} ${SUELO}) scale(${hacia * ESCALA} ${ESCALA})`,
        );
        // Bajo la cadera: al esquivar, la sombra se va con el cuerpo.
        const cadera = (m.frame.parts.hips?.x ?? 0) * hacia * ESCALA;
        sombras.current[i]?.setAttribute('cx', String(x + cadera));
      });
      const c = pelean ? chispaDe(t) : null;
      const estrellaG = chispa.current;
      if (estrellaG === null) return;
      estrellaG.style.opacity = c === null ? '0' : String(Math.min(1, 2.2 * (1 - c.u)));
      if (c !== null) {
        const hacia = c.a === 0 ? 1 : -1;
        const x = FOCO - hacia * (LEJOS - 27 * ESCALA);
        const crece = ESCALA * (0.7 + 0.6 * (1 - (1 - c.u) ** 3));
        estrellaG.setAttribute(
          'transform',
          `translate(${x} ${SUELO - 86 * ESCALA}) scale(${crece})`,
        );
      }
    };

    if (parada) {
      pintar(INSTANTE);
      return;
    }
    let raf = 0;
    let antes = 0;
    let t = 0;
    let aLaVista = true;
    pintar(0);
    const paso = (ahora: number) => {
      // Sin salto al volver a la pestana o a la vista.
      t += antes === 0 ? 0 : Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      if (aLaVista) pintar(t);
      raf = requestAnimationFrame(paso);
    };
    const vigia = new IntersectionObserver(([e]) => {
      aLaVista = e?.isIntersecting ?? true;
    });
    if (caja.current !== null) vigia.observe(caja.current);
    raf = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(raf);
      vigia.disconnect();
    };
  }, [lados, pelean, parada]);

  return (
    <div className="hero-escena" ref={caja} data-parada={parada}>
      <div className="hero-lienzo" role="img" aria-label={descripcion}>
        <img src={plaza} alt="" width={1440} height={420} fetchPriority="high" />
        <svg viewBox="0 0 1440 420" aria-hidden="true">
          {([0, 1] as const).map((i) => (
            <ellipse
              key={i}
              ref={(el) => {
                sombras.current[i] = el;
              }}
              className="hero-sombra"
              cy={SUELO + 2}
              rx={62}
              ry={9}
            />
          ))}
          <g ref={chispa} style={{ opacity: 0 }} dangerouslySetInnerHTML={{ __html: estrella }} />
          {/* El segundo primero: el puno del que abre cae por delante de la cara. */}
          {([1, 0] as const).map((i) => (
            <g
              key={i}
              className={lados[i].sombra === true ? 'hero-silueta' : undefined}
              ref={(el) => {
                sitios.current[i] = el;
              }}
            >
              <g
                ref={(el) => {
                  figuras.current[i] = el;
                }}
              />
            </g>
          ))}
          {([0, 1] as const).map((i) => (
            <Cartel key={i} x={FOCO + (i === 0 ? -LEJOS : LEJOS)} nombre={lados[i].nombre} />
          ))}
        </svg>
      </div>
      <button type="button" className="hero-pausa" onClick={() => setParada(!parada)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={parada ? 'M4 2.5v11L13.5 8z' : 'M4 2.5h3v11H4zM9.5 2.5h3v11h-3z'} />
        </svg>
        <span className="solo-lector">{parada ? 'Reanudar la pelea' : 'Parar la pelea'}</span>
      </button>
    </div>
  );
}
