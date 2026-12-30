/** Lo comun de los rankings: esperar, fallar, no tener a nadie, las filas y la tuya si no cabe. */
import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { Appearance } from '@camorra/engine';
import { Esqueleto } from './Esqueleto.js';
import { FilaRanking, type Dato, type Fila } from './FilaRanking.js';
import { segun } from './genero.js';
import { useMe } from './hooks.js';
import { Boton } from './ui.js';

type FilaConCara = Fila & { rank: number; appearance: Appearance };

interface Datos {
  brutes: FilaConCara[];
  total: number;
  mio: FilaConCara | null;
}

export function TablaRanking({
  consulta: { data, isError, refetch },
  activa,
  explica,
  dato,
  vacio,
  cuantos,
}: {
  consulta: Pick<UseQueryResult<Datos>, 'data' | 'isError' | 'refetch'>;
  /** Al lado, esperando a que se deslice: su barra al pie taparia la de la que se ve. */
  activa: boolean;
  explica: string;
  dato: Dato;
  vacio: string;
  /** Al pie, cuando no caben todos. */
  cuantos: (total: number, vistos: number) => string;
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
    cuerpo = (
      <>
        <div className="rk-panel">
          {brutes.map((b) => (
            <FilaRanking
              key={b.slug}
              fila={b}
              mia={mios.has(b.slug)}
              cara={b.appearance}
              dato={dato}
            />
          ))}
        </div>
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
