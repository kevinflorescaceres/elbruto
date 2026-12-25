/**
 * El ranking de hoy: quien ha ganado mas, contando todas sus peleas del dia. No da premios ni
 * tiene reglas: eso es la competencia (`Competencia.tsx`).
 */
import { useQuery } from '@tanstack/react-query';
import type { RankingHoy } from '@camorra/shared';
import { api } from '../api.js';
import { Esqueleto } from '../Esqueleto.js';
import { FilaRanking } from '../FilaRanking.js';
import { segun } from '../genero.js';
import { useMe, useRenovarAlCierre } from '../hooks.js';
import { INICIO } from '../inicio.js';
import { SeccionesRanking } from '../SeccionesRanking.js';
import { Boton, Pagina } from '../ui.js';

export function RankingHoyPage() {
  const { data, isError, refetch } = useQuery({
    queryKey: ['ranking-hoy'],
    queryFn: api.rankingHoy,
  });
  useRenovarAlCierre(data?.cierraA);
  return (
    <Pagina
      volver={INICIO}
      cabecera={{
        titulo: 'Ranking de hoy',
        bajada: 'Los que más han ganado hoy, atacando o defendiéndose.',
        secciones: <SeccionesRanking />,
      }}
    >
      {data !== undefined ? (
        <Tabla {...data} />
      ) : isError ? (
        <div className="fila">
          <p>No se ha podido cargar el ranking de hoy.</p>
          <Boton onClick={() => void refetch()}>Reintentar</Boton>
        </div>
      ) : (
        <Esqueleto forma="lista" />
      )}
    </Pagina>
  );
}

function Tabla({ brutes, total, mio }: RankingHoy) {
  const me = useMe();
  const mios = new Set(me.data?.brutes.map((b) => b.slug));
  if (brutes.length === 0)
    return (
      <div className="fila">
        <p>Hoy todavía no gana nadie. La tabla empieza de cero cada medianoche.</p>
      </div>
    );
  return (
    <>
      <div className="rk-panel">
        {brutes.map((b) => (
          <FilaRanking
            key={b.slug}
            fila={b}
            mia={mios.has(b.slug)}
            cara={b.appearance}
            dato="hoy"
          />
        ))}
      </div>
      {mio !== null && mio.rank > brutes.length && (
        <div className="rk-propia">
          <FilaRanking
            fila={mio}
            mia
            cara={mio.appearance}
            etiqueta={segun(mio.appearance.gender, 'Tu peleón', 'Tu peleona')}
            dato="hoy"
          />
        </div>
      )}
      {total > brutes.length && (
        <p className="apagado">
          Hoy han ganado {total} peleones; aquí, los {brutes.length} primeros.
        </p>
      )}
    </>
  );
}
