/** El ranking de siempre: acumula y no cierra. Lo de hoy va en `RankingHoy.tsx`. */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { RACHA_VISIBLE } from '@camorra/engine';
import type { Ranking } from '@camorra/shared';
import { Cara } from '../Cara.js';
import { Esqueleto } from '../Esqueleto.js';
import { api } from '../api.js';
import { porNivel } from '../competencia.js';
import { Deslizable } from '../Deslizable.js';
import { useMe } from '../hooks.js';
import { TablaRanking } from '../TablaRanking.js';
import { SeccionesRanking } from '../SeccionesRanking.js';
import { SelloRacha } from '../SelloRacha.js';
import { FilaRanking } from '../FilaRanking.js';
import { segun } from '../genero.js';
import { Boton, Pagina } from '../ui.js';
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
          { id: 'temidos', nombre: 'Los más temidos', panel: (a) => <Tabla activa={a} /> },
          { id: 'invictos', nombre: 'Nadie los baja', panel: (a) => <Invictos activa={a} /> },
        ]}
      />
    </Pagina>
  );
}

/** Mientras lo atacan y gana, sube; al perder una defensa vuelve a cero. */
function Invictos({ activa }: { activa: boolean }) {
  const consulta = useQuery({ queryKey: ['ranking', 'defensas'], queryFn: api.defensas });
  return (
    <TablaRanking
      consulta={consulta}
      activa={activa}
      explica="Los que llevan más defensas ganadas seguidas."
      dato="defensa"
      vacio={`Nadie lleva ${RACHA_VISIBLE} defensas ganadas seguidas.`}
      cuantos={(total, vistos) =>
        `${total} peleones llevan ${RACHA_VISIBLE} o más; aquí, los ${vistos} primeros.`
      }
    />
  );
}

function Tabla({ activa }: { activa: boolean }) {
  const ranking = useQuery({ queryKey: ['ranking'], queryFn: api.ranking });
  const me = useMe();

  // El puesto propio no viene en la tabla: se pide la ficha del mejor peleon.
  const mejorPropio = [...(me.data?.brutes ?? [])].sort((a, b) => b.level - a.level)[0];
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
      <p className="rk-explica">Primero el nivel, después las victorias.</p>
      {jefe === undefined ? (
        <div className="fila">
          <p>Todavía no hay nadie. Sé el primero.</p>
          <Link to="/" className="boton principal">
            Crea tu peleón
          </Link>
        </div>
      ) : (
        <Jefe fila={jefe} mio={mios.has(jefe.slug)} />
      )}
      {porNivel(resto).map(({ nivel, filas }) => (
        <section key={nivel} className="rk-grupo" aria-labelledby={`nivel-${nivel}`}>
          <h2 id={`nivel-${nivel}`}>Nivel {nivel}</h2>
          <div className="rk-panel">
            {filas.map((b) => (
              <FilaRanking
                key={b.slug}
                fila={b}
                mia={mios.has(b.slug)}
                cara={b.appearance}
                dato="historico"
              />
            ))}
          </div>
        </section>
      ))}

      {activa && yo !== undefined && yo.rank !== null && (
        <div className="rk-propia">
          <FilaRanking
            fila={yo}
            mia
            cara={yo.appearance}
            etiqueta={segun(yo.appearance.gender, 'Tu peleón', 'Tu peleona')}
          />
        </div>
      )}

      {jefe !== undefined && (
        <p className="apagado">{cuantosHay(ranking.data.total, ranking.data.brutes.length)}</p>
      )}
    </>
  );
}

/** El primero, con su retrato en marco. */
function Jefe({ fila, mio }: { fila: Ranking['brutes'][number]; mio: boolean }) {
  const cifras = [
    ['nivel', fila.level],
    ['ganadas', fila.wins],
    ['perdidas', fila.losses],
  ] as const;
  return (
    <Link to={`/b/${fila.slug}`} className="jefe">
      <Cara appearance={fila.appearance} slug={fila.slug} />
      <div>
        <span className="jefe-puesto">
          <span className="cartel">1.º de la calle</span>
          <SelloRacha racha={fila.racha} />
          {mio && (
            <span className="sello-mio">
              {segun(fila.appearance.gender, 'Tu peleón', 'Tu peleona')}
            </span>
          )}
        </span>
        <h2>{fila.name}</h2>
        <dl>
          {cifras.map(([texto, valor]) => (
            <div key={texto}>
              <dt>{texto}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Link>
  );
}

/** La lista trae los primeros (la API corta en 50): decir cuantos se ven si no son todos. */
function cuantosHay(total: number, vistos: number): string {
  const calle = `${total} peleones en la calle`;
  if (vistos >= total) return `${calle}. Los bots de la casa no cuentan.`;
  return `${calle}; aquí, los ${vistos} primeros. Los bots de la casa no cuentan.`;
}
