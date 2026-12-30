/** El ranking de siempre: acumula y no cierra. Lo de hoy va en `RankingHoy.tsx`. */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { DIAS_SIN_PELEAR, PELEAS_PARA_TEMIDO, RACHA_VISIBLE } from '@camorra/engine';
import { Esqueleto } from '../Esqueleto.js';
import { api } from '../api.js';
import { Deslizable } from '../Deslizable.js';
import { Escalera } from '../Escalera.js';
import { Jefe } from '../Jefe.js';
import { useMe } from '../hooks.js';
import { TablaRanking } from '../TablaRanking.js';
import { SeccionesRanking } from '../SeccionesRanking.js';
import { FilaRanking } from '../FilaRanking.js';
import { segun } from '../genero.js';
import { textoPorcentaje } from '../portada.js';
import { Boton, Pagina } from '../ui.js';
import { EmblemaEscalera, EmblemaEscudo, EmblemaFacones, EmblemaLaurel } from '../iconosRanking.js';
import { INICIO } from '../inicio.js';

export function RankingPage() {
  return (
    <Pagina
      volver={INICIO}
      cabecera={{
        titulo: 'Ranking histórico',
        bajada: 'No empieza de cero cada día.',
        secciones: <SeccionesRanking />,
      }}
    >
      <Deslizable
        etiqueta="Qué ranking histórico ver"
        vistas={[
          {
            id: 'ganadas',
            nombre: 'Más ganadas',
            corto: 'Ganadas',
            emblema: <EmblemaLaurel />,
            panel: (a) => <Ganadas activa={a} />,
          },
          {
            id: 'temidos',
            nombre: 'Los más temidos',
            corto: 'Temidos',
            emblema: <EmblemaFacones />,
            panel: (a) => <Temidos activa={a} />,
          },
          {
            id: 'invictos',
            nombre: 'Nadie los baja',
            corto: 'Defensas',
            emblema: <EmblemaEscudo />,
            panel: (a) => <Invictos activa={a} />,
          },
          {
            id: 'altos',
            nombre: 'Los más altos',
            corto: 'Altos',
            emblema: <EmblemaEscalera />,
            panel: (a) => <Escalera activa={a} />,
          },
        ]}
      />
    </Pagina>
  );
}

/** Por porcentaje: sin el minimo mandaria quien gano sus dos primeras. */
function Temidos({ activa }: { activa: boolean }) {
  const consulta = useQuery({ queryKey: ['ranking', 'temidos'], queryFn: api.temidos });
  return (
    <TablaRanking
      consulta={consulta}
      activa={activa}
      explica={`Los de mejor porcentaje de victorias. Entran con ${PELEAS_PARA_TEMIDO} peleas y si atacaron en los últimos ${DIAS_SIN_PELEAR} días.`}
      dato="temido"
      jefe={(b) => ({
        marco: 'filos',
        cartel: segun(b.appearance.gender, 'El más temido', 'La más temida'),
        cifras: [
          ['de victorias', textoPorcentaje(b.wins, b.losses)],
          ['nivel', b.level],
        ],
      })}
      vacio={`Nadie de los que siguen peleando llega a ${PELEAS_PARA_TEMIDO} peleas.`}
      cuantos={(total, vistos) =>
        `${total} peleones llegan a ${PELEAS_PARA_TEMIDO} peleas; aquí, los ${vistos} primeros.`
      }
    />
  );
}

/** Mientras lo atacan y gana, sube; al perder una defensa vuelve a cero. */
function Invictos({ activa }: { activa: boolean }) {
  const consulta = useQuery({ queryKey: ['ranking', 'defensas'], queryFn: api.defensas });
  return (
    <TablaRanking
      consulta={consulta}
      activa={activa}
      explica={`Los que llevan más defensas ganadas seguidas. Si pasan ${DIAS_SIN_PELEAR} días sin que los ataquen, salen.`}
      dato="defensa"
      jefe={(b) => ({
        marco: 'escudo',
        cartel: '1.º en defensa',
        cifras: [
          ['defensas seguidas', b.defensas],
          ['nivel', b.level],
        ],
      })}
      vacio={`Nadie lleva ${RACHA_VISIBLE} defensas ganadas seguidas.`}
      cuantos={(total, vistos) =>
        `${total} peleones llevan ${RACHA_VISIBLE} o más; aquí, los ${vistos} primeros.`
      }
    />
  );
}

function Ganadas({ activa }: { activa: boolean }) {
  const ranking = useQuery({ queryKey: ['ranking'], queryFn: api.ranking });
  const me = useMe();

  // El puesto propio no viene en la tabla: se pide la ficha del mejor peleon.
  const mejorPropio = [...(me.data?.brutes ?? [])].sort(
    (a, b) => b.wins - a.wins || b.level - a.level,
  )[0];
  const propio = useQuery({
    queryKey: ['brute', mejorPropio?.slug],
    queryFn: () => api.brute(mejorPropio?.slug ?? ''),
    enabled: mejorPropio !== undefined,
  });

  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);

  if (ranking.isPending) return <Esqueleto forma="lista" />;

  if (ranking.error)
    return (
      <div className="fila">
        <p>No se ha podido cargar el ranking.</p>
        <Boton onClick={() => void ranking.refetch()}>Reintentar</Boton>
      </div>
    );

  const yo = propio.data;
  const [jefe, ...resto] = ranking.data.brutes;

  return (
    <>
      <p className="rk-explica">Los que más han ganado, atacando o defendiéndose.</p>
      {jefe === undefined ? (
        <div className="fila">
          <p>Todavía no hay nadie. Sé el primero.</p>
          <Link to="/" className="boton principal">
            Crea tu peleón
          </Link>
        </div>
      ) : (
        <Jefe
          fila={jefe}
          mio={mios.has(jefe.slug)}
          marco="laurel"
          cartel="1.º de la calle"
          cifras={[
            ['ganadas', jefe.wins],
            ['perdidas', jefe.losses],
            ['nivel', jefe.level],
          ]}
        />
      )}
      {resto.length > 0 && (
        <div className="rk-panel">
          {resto.map((b) => (
            <FilaRanking
              key={b.slug}
              fila={b}
              mia={mios.has(b.slug)}
              cara={b.appearance}
              dato="hoy"
            />
          ))}
        </div>
      )}

      {activa && yo !== undefined && yo.rank !== null && (
        <div className="rk-propia">
          <FilaRanking
            fila={yo}
            mia
            cara={yo.appearance}
            etiqueta={segun(yo.appearance.gender, 'Tu peleón', 'Tu peleona')}
            dato="hoy"
          />
        </div>
      )}

      {jefe !== undefined && (
        <p className="apagado">{cuantosHay(ranking.data.total, ranking.data.brutes.length)}</p>
      )}
    </>
  );
}

/** La lista trae los primeros (la API corta en 50): decir cuantos se ven si no son todos. */
function cuantosHay(total: number, vistos: number): string {
  const calle = `${total} peleones en la calle`;
  if (vistos >= total) return `${calle}. Los bots de la casa no cuentan.`;
  return `${calle}; aquí, los ${vistos} primeros. Los bots de la casa no cuentan.`;
}
