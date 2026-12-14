/**
 * La ventana del peleon en la portada (design-full.md, Ventana del peleon): marco de
 * madera con filete y, dentro, la bahia con el cielo de la hora, el zocalo y el piso
 * a cuadros donde se plantan los peleones. Es muestra: la escena definitiva llega con
 * el reboot de escenarios.
 *
 * La primera vez de la sesion se abren los postigos; volver a la portada no lo repite.
 * Con "reducir movimiento" la hoja de estilos no pinta los postigos ni mueve nada.
 *
 * Cerrada, hace de espera (Esqueleto.tsx): los postigos estan echados, tambien con
 * "reducir movimiento", porque no es un movimiento sino lo que hay mientras tanto. La
 * siguiente ventana que se monta los abre, para que la espera acabe abriendose.
 */
import { useEffect, useId, useState, type ReactNode } from 'react';

const VISTA = 'camorra:ventana-abierta';

/**
 * Una ventana cerrada estuvo en pantalla: la siguiente abre aunque no sea la primera
 * vez. Tambien la del arranque (index.html), que aun esta cuando se carga este modulo;
 * fuera de la portada el servidor la quita, y entonces no cuenta.
 */
let esperando =
  typeof document !== 'undefined' && document.querySelector('.arranque-ventana') !== null;

/** Si toca abrir los postigos, y lo apunta para el resto de la sesion. */
function abrirUnaVez(): boolean {
  const tras = esperando;
  esperando = false;
  try {
    const vista = window.sessionStorage.getItem(VISTA) !== null;
    window.sessionStorage.setItem(VISTA, '1');
    return tras || !vista;
  } catch {
    // Sin almacenamiento (modo privado estricto): mejor quieta que abriendo siempre.
    return tras;
  }
}

export function Ventana({
  children,
  className,
  cerrada = false,
}: {
  children?: ReactNode;
  className?: string;
  cerrada?: boolean;
}) {
  // Se decide al montar y no cambia: si no, los postigos volverian al re-renderizar.
  const [abre] = useState(() => !cerrada && abrirUnaVez());
  useEffect(() => {
    if (cerrada) esperando = true;
  }, [cerrada]);
  const estado = cerrada ? 'cerrada' : abre ? 'abre' : '';
  const clases = ['ventana', estado, className ?? ''].filter(Boolean).join(' ');
  return (
    <div className={clases}>
      <div className="ventana-vista">
        <Bahia />
        <div className="ventana-zocalo" />
        <div className="ventana-piso" />
        {children !== undefined && <div className="ventana-dentro">{children}</div>}
      </div>
      {(abre || cerrada) && (
        <>
          <div className="postigo izq" />
          <div className="postigo der" />
        </>
      )}
    </div>
  );
}

/* Las casas de los cerros: mismas siempre (generador fijo, como en la maqueta). */
const COLORES_CASA = [
  '#b8574a',
  '#d9a14a',
  '#5f8f8a',
  '#6b7f5a',
  '#c9b79a',
  '#4f6f8f',
  '#8a6a3a',
  '#8aa07a',
];

interface Casa {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  color: string;
  /** Retraso del parpadeo de su ventana encendida, si la tiene. */
  luz: number | null;
}

function casas(cerro: (x: number) => number, semilla: number, alto: number): Casa[] {
  let s = semilla;
  const azar = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const out: Casa[] = [];
  for (let x = -10; x <= 410;) {
    const ancho = 18 + azar() * 16;
    const h = alto * (0.6 + azar() * 0.6);
    const color = COLORES_CASA[Math.floor(azar() * COLORES_CASA.length)] ?? '#c9b79a';
    const luz = azar() > 0.35 ? azar() * 4 : null;
    out.push({ x, y: cerro(x) - h, ancho, alto: h, color, luz });
    x += ancho - 2;
  }
  return out;
}

const lejos = (x: number) => 250 - 70 * Math.sin((x / 400) * Math.PI) - 20 * Math.sin(x / 37);
const cerca = (x: number) => 320 - 50 * Math.sin(((x + 60) / 460) * Math.PI);
const perfil = (cerro: (x: number) => number) =>
  `M0,${cerro(0).toFixed(1)} ` +
  Array.from({ length: 41 }, (_, i) => `L${i * 10},${cerro(i * 10).toFixed(1)}`).join(' ') +
  ' L400,420 L0,420 Z';

const CASAS_LEJOS = casas(lejos, 7, 18);
const CASAS_CERCA = casas(cerca, 31, 26);
const CERRO_LEJOS = perfil(lejos);
const CERRO_CERCA = perfil(cerca);

function Hilera({ lista }: { lista: Casa[] }) {
  return lista.map((c) => (
    <g key={c.x}>
      <rect x={c.x} y={c.y} width={c.ancho} height={c.alto + 40} fill={c.color} />
      <path
        d={`M${c.x},${c.y} l${c.ancho / 2},-6 l${c.ancho / 2},6 Z`}
        fill="#3a3038"
        opacity=".55"
      />
    </g>
  ));
}

/* Las luces van aparte: de noche los cerros se apagan y ellas no. */
function Luces({ lista }: { lista: Casa[] }) {
  return lista.map(
    (c) =>
      c.luz !== null && (
        <rect
          key={c.x}
          className="bahia-luz"
          style={{ animationDelay: `${c.luz.toFixed(1)}s` }}
          x={c.x + c.ancho * 0.3}
          y={c.y + 5}
          width="4"
          height="5"
        />
      ),
  );
}

/** Cielo de la hora (`--cielo1..3`), cerros con casas, ascensor, mar, barco y grua. */
function Bahia() {
  const id = useId();
  const cielo = `${id}cielo`;
  const mar = `${id}mar`;
  return (
    <svg className="bahia" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id={cielo} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--cielo1)' }} />
          <stop offset=".45" style={{ stopColor: 'var(--cielo2)' }} />
          <stop offset=".75" style={{ stopColor: 'var(--cielo3)' }} />
        </linearGradient>
        <linearGradient id={mar} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f6b80" />
          <stop offset="1" stopColor="#2c4152" />
        </linearGradient>
      </defs>
      <rect width="400" height="420" fill={`url(#${cielo})`} />
      <circle className="bahia-astro" cx="300" cy="150" r="34" />
      <g
        className="bahia-gaviotas"
        fill="none"
        stroke="#3a3038"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M60,90 q6,-6 12,0 q6,-6 12,0" />
        <path d="M98,70 q5,-5 10,0 q5,-5 10,0" />
      </g>
      <g className="bahia-cerros">
        <path d={CERRO_LEJOS} fill="#5e5a50" />
        <g opacity=".75">
          <Hilera lista={CASAS_LEJOS} />
        </g>
        <path d={CERRO_CERCA} fill="#4a4640" />
        <Hilera lista={CASAS_CERCA} />
      </g>
      <g opacity=".75">
        <Luces lista={CASAS_LEJOS} />
      </g>
      <Luces lista={CASAS_CERCA} />
      <path d="M250,352 L322,250" stroke="#2c2428" strokeWidth="3" />
      <path d="M256,352 L328,250" stroke="#2c2428" strokeWidth="1.5" />
      <g className="bahia-ascensor">
        <rect
          x="-9"
          y="-12"
          width="18"
          height="13"
          rx="2"
          fill="#c94f3d"
          stroke="#2c2428"
          strokeWidth="2"
        />
        <rect x="-5" y="-9" width="4" height="4" fill="#ffe2a8" />
        <rect x="1" y="-9" width="4" height="4" fill="#ffe2a8" />
      </g>
      <rect y="352" width="400" height="70" fill={`url(#${mar})`} />
      <g className="bahia-olas" stroke="#cfe0e6" strokeWidth="2" strokeLinecap="round" opacity=".5">
        <path d="M30,370 h26 M150,384 h18 M260,372 h30 M330,394 h20 M80,400 h24" />
      </g>
      <g className="bahia-barco" fill="#2c2428">
        <path d="M0,0 L70,0 L62,12 L8,12 Z" />
        <rect x="14" y="-14" width="30" height="14" />
        <rect x="48" y="-22" width="6" height="22" />
      </g>
      <path
        d="M360,352 L360,300 L330,300 M360,300 L392,310 M360,312 L376,300"
        fill="none"
        stroke="#2c2428"
        strokeWidth="3"
      />
    </svg>
  );
}
