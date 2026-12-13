import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useMe } from '../hooks.js';
import { SelloRacha } from '../SelloRacha.js';
import { segun } from '../genero.js';
import { Boton, Pagina, record, useVolverAPortada } from '../ui.js';

interface Fila {
  rank: number;
  name: string;
  slug: string;
  level: number;
  wins: number;
  losses: number;
  racha?: number | null;
}

/** Nivel y récord apilados: es lo que permite pasar de cuatro columnas a tres. */
function Marcador({ fila }: { fila: Fila }) {
  return (
    <span className="rk-marcador">
      <span className="rk-nivel">Nivel {fila.level}</span>
      <span className="apagado">{record(fila.wins, fila.losses)}</span>
    </span>
  );
}

function FilaRanking({ fila, mia }: { fila: Fila; mia: boolean }) {
  // La fila entera es el enlace: a 390 px el objetivo tactil es la fila.
  return (
    <Link to={`/b/${fila.slug}`} className={mia ? 'rk-fila mia' : 'rk-fila'}>
      <span className="rk-puesto">
        {fila.rank <= 3 ? <span className="cartel">{fila.rank}</span> : fila.rank}
      </span>
      <span className="rk-nombre rk-con-sello">
        <span className="rk-nombre-texto">{fila.name}</span>
        <SelloRacha racha={fila.racha ?? null} />
      </span>
      <Marcador fila={fila} />
    </Link>
  );
}

export function RankingPage() {
  const ranking = useQuery({ queryKey: ['ranking'], queryFn: api.ranking });
  const me = useMe();
  const volver = useVolverAPortada();

  // El puesto propio no viene en la tabla: se pide la ficha del mejor peleon.
  const mejorPropio = [...(me.data?.brutes ?? [])].sort((a, b) => b.level - a.level)[0];
  const propio = useQuery({
    queryKey: ['brute', mejorPropio?.slug],
    queryFn: () => api.brute(mejorPropio?.slug ?? ''),
    enabled: mejorPropio !== undefined,
  });

  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);

  if (ranking.isPending)
    return (
      <Pagina>
        <p className="apagado">Cargando…</p>
      </Pagina>
    );

  if (ranking.error)
    return (
      <Pagina>
        <h1>No se ha podido cargar el ranking</h1>
        <div className="fila">
          <Boton tipo="principal" onClick={() => void ranking.refetch()}>
            Reintentar
          </Boton>
          <Link to={volver.a}>{volver.texto}</Link>
        </div>
      </Pagina>
    );

  const yo = propio.data;

  return (
    <Pagina
      volver={volver}
      cabecera={{
        titulo: 'Los más temidos',
        bajada: bajadaRanking(ranking.data.total, ranking.data.brutes.length),
      }}
    >
      {ranking.data.brutes.length === 0 ? (
        <p className="apagado">Todavía no hay nadie. Sé el primero.</p>
      ) : (
        <div className="rk-panel">
          <div className="rk-cabecera" aria-hidden="true">
            <span className="rk-puesto">#</span>
            <span className="rk-nombre">Peleón</span>
            <span className="rk-marcador">Nivel y récord</span>
          </div>
          {ranking.data.brutes.map((b) => (
            <FilaRanking key={b.slug} fila={b} mia={mios.has(b.slug)} />
          ))}
        </div>
      )}

      {yo !== undefined && yo.rank !== null && (
        <div className="rk-propia">
          <Link to={`/b/${yo.slug}`} className="rk-fila mia">
            <span className="rk-puesto">{yo.rank}</span>
            <span className="rk-nombre rk-con-sello">
              <span className="rk-nombre-texto">
                {yo.name}
                <span className="apagado rk-etiqueta">
                  {' · Tu '}
                  {segun(
                    me.data?.brutes.find((b) => b.slug === yo.slug)?.appearance.gender,
                    'peleón',
                    'peleona',
                  )}
                </span>
              </span>
              <SelloRacha racha={yo.racha} />
            </span>
            <Marcador fila={{ ...yo, rank: yo.rank }} />
          </Link>
        </div>
      )}
    </Pagina>
  );
}

/** La lista trae los primeros (la API corta en 50): decir cuantos se ven si no son todos. */
function bajadaRanking(total: number, vistos: number): string {
  const calle = `${total} peleones en la calle`;
  if (vistos >= total) return `${calle}. Los bots de la casa no cuentan.`;
  return `${calle}; aquí, los ${vistos} primeros. Los bots de la casa no cuentan.`;
}
