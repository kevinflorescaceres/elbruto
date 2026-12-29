/** La tabla del dia de un tramo de nivel: la de la portada. En /competencia, `Cajon.tsx`. */
import { useId, type ReactNode } from 'react';
import type { Rankings } from '@camorra/shared';
import { AyudaRanking } from './AyudaRanking.js';
import { GanadorAnterior } from './Cinta.js';
import { CuentaCierre } from './Cuenta.js';
import { FilaRanking } from './FilaRanking.js';
import { etiquetaPropia, textoTramo } from './portada.js';

export type Tramo = Rankings['tramos'][number];

export function TablaTramo({
  tramo,
  mios,
  filas,
  elegido,
  cierraA,
  children,
}: {
  tramo: Tramo;
  mios: Rankings['mios'];
  /** Cuantas se ensenan. */
  filas: number;
  /** De quien es la fila de abajo si no cabe en la tabla; sin el, el mejor de los mios. */
  elegido?: string | undefined;
  cierraA: string;
  /** Al lado del cierre: el enlace a la competencia. */
  children?: ReactNode;
}) {
  const id = useId();
  const visibles = tramo.filas.slice(0, filas);
  const deAqui = mios.filter((m) => m.tramo === tramo.id);
  const suyos = new Set(deAqui.map((m) => m.slug));
  const propio =
    elegido === undefined
      ? visibles.some((f) => suyos.has(f.slug))
        ? undefined
        : deAqui[0]
      : deAqui.find((m) => m.slug === elegido);
  const fuera = propio !== undefined && !visibles.some((f) => f.slug === propio.slug);
  return (
    <section className="hoy-bloque tabla-tramo" aria-labelledby={id}>
      <div className="hoy-cabecera">
        <div className="cabecera-titulo-fila">
          <h2 id={id}>
            Competencia de hoy <span className="tabla-tramo-niveles">{textoTramo(tramo)}</span>
          </h2>
          <AyudaRanking />
        </div>
        <p className="tabla-tramo-lado">
          <span className="apagado">
            Cierra en <CuentaCierre hasta={cierraA} />
          </span>
          {children}
        </p>
      </div>
      <div className="puestos">
        {visibles.length === 0 ? (
          <p className="apagado">Nadie ha ganado todavía hoy. Estrena el día.</p>
        ) : (
          <div className="rk-panel">
            {visibles.map((fila) => (
              <FilaRanking
                key={fila.slug}
                fila={fila}
                mia={suyos.has(fila.slug)}
                cara={fila.appearance}
                dato="dia"
              />
            ))}
          </div>
        )}
      </div>
      {fuera && (
        <div className="rk-panel hoy-propia">
          <FilaRanking
            fila={propio}
            mia
            cara={propio.appearance}
            etiqueta={etiquetaPropia(propio)}
            dato="dia"
          />
        </div>
      )}
      <GanadorAnterior quien={tramo.ganoAyer} />
    </section>
  );
}
