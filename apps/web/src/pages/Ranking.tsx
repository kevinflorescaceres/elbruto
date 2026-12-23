import { useQuery } from '@tanstack/react-query';
import { TRAMOS } from '@camorra/engine';
import { Link, useSearchParams } from 'react-router';
import { Esqueleto } from '../Esqueleto.js';
import { api } from '../api.js';
import { useMe } from '../hooks.js';
import { SelloRacha } from '../SelloRacha.js';
import { FilaRanking, Marcador } from '../FilaRanking.js';
import { segun } from '../genero.js';
import { textoMiTramo, textoTramo, tramoInicial } from '../portada.js';
import { RankingDeHoy } from '../RankingDeHoy.js';
import { Boton, Pagina, useVolverAPortada } from '../ui.js';
import { ultimoVisto } from '../ultimoVisto.js';

const SIEMPRE = 'siempre';

/**
 * `?ver=`: un tramo de hoy o la de siempre; sin nada, el tramo que toque. El filtro es el
 * mismo en todas las vistas: si se desmontara al cambiar, el foco se perderia.
 */
export function RankingPage() {
  const [params] = useSearchParams();
  const ver = params.get('ver');
  const volver = useVolverAPortada();
  const siempre = ver === SIEMPRE;
  return (
    <Pagina
      volver={volver}
      cabecera={{ titulo: siempre ? 'Los más temidos' : 'Los que más pegan hoy' }}
    >
      <FiltroRanking />
      {siempre ? (
        <RankingDeSiempre />
      ) : (
        <RankingDeHoy ver={TRAMOS.find((t) => t.id === ver)?.id ?? null} />
      )}
    </Pagina>
  );
}

/** Las tablas de hoy y la de siempre. La vista va en la direccion: recargar o volver la conserva. */
function FiltroRanking() {
  const [params, setParams] = useSearchParams();
  const { data } = useQuery({ queryKey: ['rankings'], queryFn: api.rankings });
  const pedida = params.get('ver');
  const valida = pedida === SIEMPRE || TRAMOS.some((t) => t.id === pedida);
  const porDefecto = data === undefined ? null : tramoInicial(data, ultimoVisto());
  const activa = valida ? pedida : porDefecto;
  const boton = (id: string, texto: string, nota: string | null) => (
    <button
      key={id}
      type="button"
      className="boton"
      aria-pressed={activa === id}
      onClick={() => {
        if (activa !== id) setParams({ ver: id });
      }}
    >
      <span>{texto}</span>
      {nota !== null && <small>{nota}</small>}
    </button>
  );
  return (
    <div className="pestanas pestanas-ranking" role="group" aria-label="Qué ranking ver">
      {TRAMOS.map((t) =>
        boton(t.id, textoTramo(t), data === undefined ? null : textoMiTramo(data.mios, t.id)),
      )}
      {boton(SIEMPRE, 'De siempre', null)}
    </div>
  );
}

function RankingDeSiempre() {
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

  if (ranking.isPending) return <Esqueleto forma="ranking" />;

  if (ranking.error)
    return (
      <div className="fila">
        <p>No se ha podido cargar el ranking.</p>
        <Boton onClick={() => void ranking.refetch()}>Reintentar</Boton>
      </div>
    );

  const yo = propio.data;

  return (
    <>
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

      {/* Al pie: arriba empujaba el filtro al cambiar de vista. */}
      <p className="apagado">{cuantosHay(ranking.data.total, ranking.data.brutes.length)}</p>
    </>
  );
}

/** La lista trae los primeros (la API corta en 50): decir cuantos se ven si no son todos. */
function cuantosHay(total: number, vistos: number): string {
  const calle = `${total} peleones en la calle`;
  if (vistos >= total) return `${calle}. Los bots de la casa no cuentan.`;
  return `${calle}; aquí, los ${vistos} primeros. Los bots de la casa no cuentan.`;
}
