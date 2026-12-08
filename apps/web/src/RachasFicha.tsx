/**
 * Las rachas de la ficha, llevadas como en la pared de una taberna: a palotes, de
 * cinco en cinco con la raya cruzada. Lo ganado (victorias y gigantes seguidos) va
 * en una tablilla de madera con palotes de oro (The Cartel Rule), y lo que falta
 * para igualar la mejor marca, en sombra. Debajo, las cuentas pendientes con otros
 * peleones, en tinta. Nada para bots: el servidor no manda sus rachas.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { escalonRacha, RACHA_VISIBLE } from '@camorra/engine';

const METALES = ['bronce', 'plata', 'oro'] as const;
type Metal = (typeof METALES)[number];
import type { BruteProfile } from '@camorra/shared';
import { segun } from './genero.js';

/** Mas de esto y la pared se llena: se pintan estos y el numero dice el resto. */
const TOPE_PALOTES = 30;

/** Un pulso de mano para cada palote: que no salgan de regla. Fijo, no al azar. */
const PULSO = [-4, 3, -1, 5, -3, 2, -5, 1, 4, -2];

function Grupo({ desde, llenos, total }: { desde: number; llenos: number; total: number }) {
  const n = Math.min(5, total - desde);
  return (
    <svg
      className="palotes-grupo"
      // El ancho, el de los palotes que lleva: el alto lo pone el CSS.
      viewBox={`-4 0 ${n === 5 ? 30 : 6 * n + 2} 24`}
      aria-hidden
    >
      {Array.from({ length: n }, (_, j) => {
        const i = desde + j;
        const clase = i < llenos ? 'palote' : 'palote palote-falta';
        const estilo = { '--i': i } as React.CSSProperties;
        // El quinto cruza los cuatro de antes.
        if (j === 4)
          return (
            <path key={j} className={clase} style={estilo} pathLength={1} d="M -2 18 L 22 5" />
          );
        const x = j * 6;
        const g = PULSO[i % PULSO.length] ?? 0;
        return (
          <path
            key={j}
            className={clase}
            style={estilo}
            pathLength={1}
            d={`M ${x} 3 L ${x + g / 4} 21`}
          />
        );
      })}
    </svg>
  );
}

/** `llenos` palotes de tinta (u oro) y, hasta `hasta`, los que faltan en sombra. */
function Palotes({ llenos, hasta = llenos }: { llenos: number; hasta?: number }) {
  const total = Math.min(TOPE_PALOTES, Math.max(llenos, hasta));
  const grupos = [];
  for (let desde = 0; desde < total; desde += 5)
    grupos.push(<Grupo key={desde} desde={desde} llenos={Math.min(llenos, total)} total={total} />);
  return <span className="palotes">{grupos}</span>;
}

/** Marca la seccion como vista la primera vez que asoma: ahi se rayan los palotes. */
function useVisto<T extends Element>() {
  const ref = useRef<T>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null || visto) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) setVisto(true);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visto]);
  return { ref, visto };
}

function Fila({
  que,
  actual,
  mejor,
  metal,
}: {
  que: string;
  actual: number;
  mejor: number;
  /** El escalon de la racha en curso: tiñe los palotes y la cifra, y se nombra. */
  metal?: Metal;
}) {
  return (
    <li className="tablilla-fila" data-metal={metal}>
      <span className="tablilla-que">
        {que}
        {metal !== undefined && <span className="tablilla-metal"> · {metal}</span>}
      </span>
      <span className="tablilla-cifra">
        <strong>{actual}</strong>
        {mejor > actual && <span className="tablilla-mejor">mejor: {mejor}</span>}
      </span>
      <Palotes llenos={actual} hasta={mejor} />
    </li>
  );
}

/**
 * Una de las dos cuentas: a quien le gana seguido (placa de madera y oro: es lo
 * ganado) o quien le gana seguido a el (placa negra, como su nombre).
 */
function Cuenta({
  tipo,
  titulo,
  filas,
}: {
  tipo: 'domina' | 'bestia';
  titulo: string;
  filas: { name: string; slug: string; racha: number }[];
}) {
  if (filas.length === 0) return null;
  const gana = tipo === 'domina';
  return (
    <section className={`cuenta cuenta-${tipo}`} aria-label={titulo}>
      <h4 className="cuenta-placa">{titulo}</h4>
      <ul>
        {filas.map((f) => (
          <li key={f.slug}>
            <Link to={`/b/${f.slug}`}>{f.name}</Link>
            <span className="cuenta-veces">
              <span>
                <strong>{Math.abs(f.racha)}</strong> {gana ? 'ganadas' : 'perdidas'}
              </span>
              <Palotes llenos={Math.abs(f.racha)} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Las cuentas hablan a quien mira: al dueño, de tu; al visitante, del peleon, con
 * su genero («Lo tienen de hijo», «La tienen de hija»).
 */
export function RachasFicha({ b, mio }: { b: BruteProfile; mio: boolean }) {
  const g = b.appearance.gender;
  const hijos = mio ? 'Son tus hijos' : 'Son sus hijos';
  const padre = mio
    ? segun(g, 'Te tienen de hijo', 'Te tienen de hija')
    : segun(g, 'Lo tienen de hijo', 'La tienen de hija');
  const { ref, visto } = useVisto<HTMLElement>();
  const r = b.rachas;
  if (r === null) return null;
  const actual = b.racha ?? 0;
  const ganando = actual >= RACHA_VISIBLE;
  const perdiendo = actual <= -RACHA_VISIBLE;
  const victorias = ganando || r.mejorRacha >= RACHA_VISIBLE;
  const gigantes = r.matagigantes >= RACHA_VISIBLE || r.mejorMatagigantes >= RACHA_VISIBLE;
  const hayCuentas = r.domina.length > 0 || r.bestiaNegra.length > 0;
  if (!victorias && !gigantes && !perdiendo && !hayCuentas) return null;

  return (
    <section
      className="rachas-ficha"
      aria-labelledby="rachas-titulo"
      ref={ref}
      data-visto={visto || undefined}
    >
      <h2 className="coleccion-titulo" id="rachas-titulo">
        Rachas
      </h2>

      {(victorias || gigantes) && (
        <ul className="tablilla">
          {victorias && (
            <Fila
              que="Victorias seguidas"
              metal={ganando ? METALES[escalonRacha(actual) - 1] : undefined}
              actual={ganando ? actual : 0}
              mejor={Math.max(r.mejorRacha, ganando ? actual : 0)}
            />
          )}
          {gigantes && (
            <Fila
              que="Gigantes tumbados seguidos"
              actual={r.matagigantes}
              mejor={Math.max(r.mejorMatagigantes, r.matagigantes)}
            />
          )}
        </ul>
      )}

      {perdiendo && (
        <p className="rachas-mala">
          <span>
            Lleva <strong>{-actual}</strong> derrotas seguidas.
          </span>
          <Palotes llenos={-actual} />
        </p>
      )}

      {hayCuentas && (
        <>
          <h3 className="cuentas-titulo">Cuentas pendientes</h3>
          <div className="cuentas">
            <Cuenta tipo="domina" titulo={hijos} filas={r.domina} />
            <Cuenta tipo="bestia" titulo={padre} filas={r.bestiaNegra} />
          </div>
        </>
      )}
    </section>
  );
}
