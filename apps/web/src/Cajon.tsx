/** El podio de hoy: los tres primeros, de cuerpo entero sobre un cajon de madera en la plaza. */
import { useMemo } from 'react';
import { Link } from 'react-router';
import type { FilaTramo } from '@camorra/shared';
import { lookFrom } from './art/parts.js';
import { poseEn } from './art/pelea.js';
import plaza from './art/plaza.svg';
import { animacion, REST, type Frame } from './art/poses.js';
import { figuraDe } from './art/svg.js';
import { Cinta } from './Cinta.js';
import { segun } from './genero.js';
import { textoGanadas, textoPuntos } from './portada.js';

/** El primero y el segundo celebran, con el gesto ya hecho; el tercero espera. */
const POSES: readonly Frame[] = [
  poseEn(animacion('victory'), 0.5),
  poseEn(animacion('victoryBiceps'), 0.5),
  REST,
];

/** `puestos`, del primero al tercero (`podioDe`). Nulo: libre. */
export function Cajon({
  puestos,
  mios,
}: {
  puestos: readonly (FilaTramo | null)[];
  /** Los slugs de los mios. */
  mios: ReadonlySet<string>;
}) {
  return (
    <div className="cajon">
      <img src={plaza} alt="" width={1440} height={420} />
      {/* En orden de puesto; en pantalla el primero va en medio (CSS). */}
      <ol role="list" aria-label="Podio">
        {puestos.map((fila, i) => (
          <li key={fila?.slug ?? `libre-${i}`}>
            {fila === null ? (
              <Libre puesto={i + 1} />
            ) : (
              <Link to={`/b/${fila.slug}`}>
                <Figura fila={fila} pose={POSES[i] ?? REST} />
                <span className="escalon">
                  <span className="escalon-puesto">{i + 1}</span>
                  <b>{fila.name}</b>
                  <span>{textoPuntos(fila.puntos)}</span>
                  <small>{textoGanadas(fila.wins)}</small>
                  <small>Nivel {fila.level}</small>
                  {fila.bajoAlPrimero && (
                    <small className="escalon-bajo">
                      <span className="solo-lector">, </span>Bajó al primero
                    </small>
                  )}
                  {/* Tras el nombre: leida junto al puesto de hoy, se confunde con el. */}
                  <Cinta cinta={fila.cinta} compacta />
                  {mios.has(fila.slug) && (
                    <span className="sello-mio">
                      {segun(fila.appearance.gender, 'tuyo', 'tuya')}
                    </span>
                  )}
                </span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Libre({ puesto }: { puesto: number }) {
  return (
    <>
      <span className="cajon-libre">Puesto libre</span>
      <span className="escalon">
        <span className="escalon-puesto">{puesto}</span>
        <span>Basta 1 ganada</span>
      </span>
    </>
  );
}

function Figura({ fila: { appearance, slug }, pose }: { fila: FilaTramo; pose: Frame }) {
  const dibujo = useMemo(
    () => ({ __html: figuraDe(lookFrom(appearance, slug), pose) }),
    [appearance, slug, pose],
  );
  return (
    <svg
      className="cajon-figura"
      viewBox="-60 -140 120 148"
      aria-hidden="true"
      dangerouslySetInnerHTML={dibujo}
    />
  );
}
