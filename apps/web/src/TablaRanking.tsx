/** Lo comun de los rankings: esperar, fallar, no tener a nadie, las filas y la tuya si no cabe. */
import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { Appearance } from '@camorra/engine';
import { Esqueleto } from './Esqueleto.js';
import { FilaRanking, type Dato, type Fila } from './FilaRanking.js';
import { segun } from './genero.js';
import { Jefe, type DatosJefe } from './Jefe.js';
import { useMe } from './hooks.js';
import { Boton } from './ui.js';

type FilaConCara = Fila & { rank: number; appearance: Appearance };

interface Datos<F extends FilaConCara> {
  brutes: F[];
  total: number;
  mio: F | null;
}

export function TablaRanking<F extends FilaConCara>({
  consulta: { data, isError, refetch },
  activa,
  explica,
  dato,
  vacio,
  cuantos,
  jefe,
}: {
  consulta: Pick<UseQueryResult<Datos<F>>, 'data' | 'isError' | 'refetch'>;
  /** Al lado, esperando a que se deslice: su barra al pie taparia la de la que se ve. */
  activa: boolean;
  explica: string;
  dato: Dato;
  vacio: string;
  /** Al pie, cuando no caben todos. */
  cuantos: (total: number, vistos: number) => string;
  /** El primero, con su retrato aparte. Sin esto, es una fila mas. */
  jefe?: (primero: F) => DatosJefe;
}) {
  const me = useMe();
  const mios = new Set(me.data?.brutes.map((b) => b.slug));
  let cuerpo: ReactNode;
  if (data === undefined)
    cuerpo = isError ? (
      <div className="fila">
        <p>No se ha podido cargar el ranking.</p>
        <Boton onClick={() => void refetch()}>Reintentar</Boton>
      </div>
    ) : (
      <Esqueleto forma="lista" />
    );
  else if (data.brutes.length === 0)
    cuerpo = (
      <div className="fila">
        <p>{vacio}</p>
      </div>
    );
  else {
    const { brutes, total, mio } = data;
    const primero = jefe === undefined ? undefined : brutes[0];
    const filas = primero === undefined ? brutes : brutes.slice(1);
    cuerpo = (
      <>
        {primero !== undefined && jefe !== undefined && (
          <Jefe fila={primero} mio={mios.has(primero.slug)} {...jefe(primero)} />
        )}
        {filas.length > 0 && (
          <div className="rk-panel">
            {filas.map((b) => (
              <FilaRanking
                key={b.slug}
                fila={b}
                mia={mios.has(b.slug)}
                cara={b.appearance}
                dato={dato}
              />
            ))}
          </div>
        )}
        {activa && mio !== null && mio.rank > brutes.length && (
          <div className="rk-propia">
            <FilaRanking
              fila={mio}
              mia
              cara={mio.appearance}
              etiqueta={segun(mio.appearance.gender, 'Tu peleón', 'Tu peleona')}
              dato={dato}
            />
          </div>
        )}
        {total > brutes.length && <p className="apagado">{cuantos(total, brutes.length)}</p>}
      </>
    );
  }
  return (
    <>
      <p className="rk-explica">{explica}</p>
      {cuerpo}
    </>
  );
}
