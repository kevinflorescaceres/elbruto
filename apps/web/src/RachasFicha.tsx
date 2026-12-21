/**
 * Las rachas de la ficha, en una pizarra como la pared de una taberna: la racha en
 * curso a palotes, cada uno del metal de su escalon (bronce, plata, oro: The Cartel
 * Rule), con sus marcas; y las cuentas pendientes con otros peleones, tambien a
 * palotes de cinco en cinco con la raya cruzada. Nada para bots: el servidor no manda
 * sus rachas.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { escalonRacha, RACHA_VISIBLE } from '@camorra/engine';

import type { BruteProfile } from '@camorra/shared';
import { segun } from './genero.js';
import { Palotes, type Metal } from './Palotes.js';

const METALES: readonly Metal[] = ['bronce', 'plata', 'oro'];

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

/** El metal que gana el palote n de una racha de victorias: bronce, plata, oro o nada. */
const metalDe = (n: number): Metal | undefined => METALES[escalonRacha(n) - 1];

/**
 * La racha en curso a palotes, en grande: cada palote del metal del escalon que
 * alcanza. Debajo, las marcas. Va en la pizarra, sin caja propia.
 */
function RachaAhora({
  actual,
  ganando,
  perdiendo,
  mejor,
  victorias,
  gigantes,
  mejorGigantes,
}: {
  actual: number;
  ganando: boolean;
  perdiendo: boolean;
  mejor: number;
  victorias: boolean;
  /** Gigantes tumbados seguidos; nulo si nunca llego a racha. */
  gigantes: number | null;
  mejorGigantes: number;
}) {
  const metal: Metal | undefined = ganando ? METALES[escalonRacha(actual) - 1] : undefined;
  const falta = mejor - actual;
  return (
    <div className="rachas-tramo" data-metal={metal}>
      {(ganando || perdiendo) && (
        <div className={ganando ? 'rachas-ahora' : 'rachas-ahora mala'}>
          <Palotes
            llenos={Math.abs(actual)}
            hasta={ganando ? mejor : Math.abs(actual)}
            metal={ganando ? metalDe : undefined}
          />
          <p className="rachas-que">
            <strong>{Math.abs(actual)}</strong>{' '}
            {ganando ? 'victorias seguidas' : 'derrotas seguidas'}
            {metal !== undefined && <span className="rachas-metal"> · {metal}</span>}
            {ganando && (
              <span className="rachas-falta">
                {falta > 0 ? `a ${falta} de su mejor marca` : 'su mejor marca'}
              </span>
            )}
          </p>
        </div>
      )}
      {(victorias || gigantes !== null) && (
        <dl className="rachas-marcas">
          {victorias && (
            <div>
              <dt>mejor racha</dt>
              <dd>{mejor}</dd>
            </div>
          )}
          {gigantes !== null && (
            <div>
              <dt>
                gigantes seguidos
                {mejorGigantes > gigantes && (
                  <span className="rachas-dato"> (mejor {mejorGigantes})</span>
                )}
              </dt>
              <dd>{gigantes}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

/**
 * Una de las dos cuentas, a tiza en la misma pizarra: a quien le gana seguido (en oro:
 * es lo ganado) o quien le gana seguido a el.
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
      <h4 className="cuenta-titulo">{titulo}</h4>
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
      <h2 className="rotulo" id="rachas-titulo">
        Rachas
      </h2>

      {/* La pared de la taberna: la racha y las cuentas, todo a palotes en una pizarra. */}
      <div className="pizarra rachas-pizarra">
        {(victorias || gigantes || perdiendo) && (
          <RachaAhora
            actual={actual}
            ganando={ganando}
            perdiendo={perdiendo}
            mejor={Math.max(r.mejorRacha, ganando ? actual : 0)}
            victorias={victorias}
            gigantes={gigantes ? r.matagigantes : null}
            mejorGigantes={Math.max(r.mejorMatagigantes, r.matagigantes)}
          />
        )}

        {hayCuentas && (
          <div className="rachas-tramo">
            <h3 className="cuentas-titulo">Cuentas pendientes</h3>
            <div className="cuentas">
              <Cuenta tipo="domina" titulo={hijos} filas={r.domina} />
              <Cuenta tipo="bestia" titulo={padre} filas={r.bestiaNegra} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
