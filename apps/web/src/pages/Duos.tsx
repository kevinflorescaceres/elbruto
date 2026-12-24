/**
 * El 2v2: formar equipo con dos de tus peleones, elegir a quien retar y ver el
 * historial. No gasta peleas del dia ni da experiencia, y sus combates no salen
 * en la ficha de cada peleon: solo aqui.
 */
import { useEffect, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import type { DuoBrute, DuoRival, DuoSummary } from '@camorra/shared';
import { CabezaRetrato } from '../art/Fighter.js';
import { Esqueleto } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { unirNombres } from '../combate.js';
import { cuando } from '../historial.js';
import { Ayuda } from '../PistaToque.js';
import { Boton, Confirmar, Pagina, Tarjeta, TarjetaBoton } from '../ui.js';

type Equipo = readonly [string, string];

/** Las caras de una pareja o un grupo, a tres cuartos como en el marcador. */
function Caras({ peleones }: { peleones: readonly DuoBrute[] }) {
  return (
    <span className="duo-caras" aria-hidden="true">
      {peleones.map((p) => (
        <CabezaRetrato key={p.slug} appearance={p.appearance} slug={p.slug} size={40} />
      ))}
    </span>
  );
}

const nombres = (peleones: readonly { name: string }[]): string =>
  unirNombres(peleones.map((p) => p.name));

/** Por que un peleon tuyo no puede entrar todavia. */
function motivo(p: DuoBrute, nivelMinimo: number): string | null {
  if (p.pendingLevelUp) return 'Tiene una mejora por elegir';
  if (p.level < nivelMinimo) return `Le falta llegar a nivel ${nivelMinimo}`;
  return null;
}

export function DuosPage() {
  const me = useQuery({ queryKey: ['duoMe'], queryFn: api.duoMe, staleTime: 0 });
  const datos = me.data;

  return (
    <Pagina
      cabecera={{
        titulo: '2 contra 2',
        bajada:
          'Junta a dos de tus peleones y reta a la pareja de otro. No gasta peleas del día ni da experiencia: es por la honra.',
      }}
    >
      {me.isPending && <Esqueleto forma="lista" />}
      {me.error && <p className="error">No se ha podido cargar el 2v2.</p>}
      {datos !== undefined &&
        (datos.elegible ? (
          <Retar peleones={datos.peleones} nivelMinimo={datos.nivelMinimo} />
        ) : (
          <Requisito
            peleones={datos.peleones}
            faltan={datos.faltan}
            nivelMinimo={datos.nivelMinimo}
          />
        ))}
      <Historial />
    </Pagina>
  );
}

function Requisito({
  peleones,
  faltan,
  nivelMinimo,
}: {
  peleones: DuoBrute[];
  faltan: number;
  nivelMinimo: number;
}) {
  return (
    <Tarjeta>
      <h2>Aún no puedes entrar</h2>
      <p>
        Para el 2v2 hacen falta dos peleones de nivel {nivelMinimo} o más, sin mejoras por elegir.{' '}
        {faltan === 1 ? 'Te falta 1.' : `Te faltan ${faltan}.`}
      </p>
      {peleones.length > 0 && (
        <ul className="duo-requisito">
          {peleones.map((p) => (
            <li key={p.slug}>
              <Link to={`/b/${p.slug}`}>{p.name}</Link>{' '}
              <span className="apagado">
                nivel {p.level} · {motivo(p, nivelMinimo)?.toLowerCase() ?? 'listo'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {/* Subir de nivel lleva su tiempo; otro peleon se hace ahora mismo. */}
      <p>
        <Link to="/" className="boton principal">
          {peleones.length === 0 ? 'Hazte un peleón' : 'Hazte otro peleón'}
        </Link>
      </p>
    </Tarjeta>
  );
}

function Retar({ peleones, nivelMinimo }: { peleones: DuoBrute[]; nivelMinimo: number }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const elegibles = peleones.filter((p) => p.elegible);
  const fijo = elegibles.length === 2;
  // Con justo dos no hay nada que elegir; con mas, se empieza por los dos primeros.
  const [elegidos, setElegidos] = useState<string[]>(() =>
    elegibles.slice(0, 2).map((p) => p.slug),
  );
  const [rival, setRival] = useState<number | null>(null);
  const equipo: Equipo | null =
    elegidos.length === 2 ? [elegidos[0] ?? '', elegidos[1] ?? ''] : null;

  const rivales = useQuery({
    queryKey: ['duoRivals', equipo],
    queryFn: () => api.duoRivals(equipo as Equipo),
    enabled: equipo !== null,
    staleTime: 0,
    gcTime: 0,
  });
  // Otro equipo, otra tanda de rivales: lo elegido ya no vale.
  useEffect(() => setRival(null), [elegidos]);

  const pelear = useMutation({
    mutationFn: (r: DuoRival) => api.startDuo(equipo as Equipo, r.rival),
    onSuccess: async (resultado) => {
      await queryClient.invalidateQueries({ queryKey: ['duoHistory'] });
      await navigate(`/2v2/${resultado.id}`);
    },
  });

  // Quien salio del equipo al marcar un tercero: se dice, o el cambio pasaba inadvertido.
  const [salio, setSalio] = useState<string | null>(null);
  const alternar = (slug: string): void => {
    setSalio(null);
    if (elegidos.includes(slug)) {
      setElegidos(elegidos.filter((s) => s !== slug));
      return;
    }
    // Al marcar un tercero se suelta el primero: el equipo siempre es de dos.
    if (elegidos.length === 2) {
      setSalio(peleones.find((p) => p.slug === elegidos[0])?.name ?? null);
    }
    setElegidos([...elegidos, slug].slice(-2));
  };

  const elegido = rival === null ? undefined : rivales.data?.rivals[rival];

  return (
    <>
      <h2>Tu pareja</h2>
      {fijo ? (
        <p className="apagado">Tienes justo dos peleones listos: van los dos.</p>
      ) : (
        <p className="apagado" aria-live="polite">
          {elegidos.length < 2
            ? 'Elige a dos. Te falta marcar uno.'
            : salio !== null
              ? `${salio} se queda fuera. Marca a otro para cambiar: sale el que entró primero.`
              : 'Marca a otro para cambiar: sale el que entró primero.'}
        </p>
      )}
      <div className="rejilla duo-equipo">
        {peleones.map((p) => {
          const no = motivo(p, nivelMinimo);
          return (
            <TarjetaBoton
              key={p.slug}
              disabled={fijo || pelear.isPending}
              bloqueada={no !== null}
              seleccionada={elegidos.includes(p.slug)}
              onClick={() => alternar(p.slug)}
            >
              <div className="ficha-mini">
                <CabezaRetrato appearance={p.appearance} slug={p.slug} size={56} />
                <div className="rival-datos">
                  <strong className="rival-nombre">{p.name}</strong>
                  <span className="apagado">Nivel {p.level}</span>
                  {no !== null && <span className="duo-motivo">{no}</span>}
                </div>
              </div>
            </TarjetaBoton>
          );
        })}
      </div>

      {equipo !== null && (
        <>
          <div className="con-ayuda">
            <h2>A quién retas</h2>
            <Ayuda
              nombre="Qué parejas salen"
              texto="Parejas que suman más o menos vuestro nivel. Si el rival tiene más de dos peleones, pelean dos de ellos al azar."
            />
          </div>
          {rivales.isPending && <p className="apagado">Buscando…</p>}
          {rivales.error && (
            <p className="error">
              {rivales.error instanceof ApiError
                ? rivales.error.message
                : 'No se han podido buscar rivales'}
            </p>
          )}
          {rivales.data?.rivals.length === 0 && (
            <p className="apagado">Ahora mismo no hay nadie de vuestro nivel. Prueba más tarde.</p>
          )}
          <div className="rejilla">
            {rivales.data?.rivals.map((r, i) => (
              <TarjetaBoton
                key={i}
                disabled={pelear.isPending}
                seleccionada={rival === i}
                onClick={() => setRival(i)}
              >
                <div className="ficha-mini">
                  <Caras peleones={r.peleones} />
                  <div className="rival-datos">
                    <strong className="rival-nombre">{nombres(r.peleones)}</strong>
                    <span className="apagado">
                      {r.bots ? 'Pareja de la casa' : 'Otro jugador'} · nivel{' '}
                      {r.peleones.map((p) => p.level).join(', ')}
                    </span>
                  </div>
                </div>
              </TarjetaBoton>
            ))}
          </div>
          {/* Junto al boton fijo y anunciado: arriba, a seis tarjetas, no se veia. */}
          {pelear.error && (
            <p className="error" role="alert">
              {pelear.error instanceof ApiError ? pelear.error.message : 'No se ha podido pelear'}
            </p>
          )}
          {elegido !== undefined && (
            <Confirmar disabled={pelear.isPending} onClick={() => pelear.mutate(elegido)}>
              {pelear.isPending
                ? 'Peleando…'
                : elegido.peleones.length > 2
                  ? 'Retar a este jugador'
                  : `Pelear contra ${nombres(elegido.peleones)}`}
            </Confirmar>
          )}
        </>
      )}
    </>
  );
}

function FilaHistorial({ fight }: { fight: DuoSummary }) {
  return (
    <li>
      <Link to={`/2v2/${fight.id}`}>
        {/* "Ganó" es de uno: aqui pelea la pareja, como en la tarjeta del final. */}
        <span className={fight.won ? 'resultado gana' : 'resultado pierde'}>
          {fight.won ? 'Ganasteis' : 'Perdisteis'}
        </span>
        <span className="historial-rival">
          {nombres(fight.mios)} contra {nombres(fight.rivales)}
          {fight.retado && <span className="apagado"> (te retaron)</span>}
        </span>
        <time dateTime={fight.createdAt}>{cuando(fight.createdAt)}</time>
      </Link>
    </li>
  );
}

function Historial() {
  const historial = useInfiniteQuery({
    queryKey: ['duoHistory'],
    queryFn: ({ pageParam }) => api.duoHistory(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
    staleTime: 0,
  });
  const fights = historial.data?.pages.flatMap((p) => p.fights) ?? [];

  return (
    <>
      <h2>Historial</h2>
      {historial.isPending && <p className="apagado">Cargando…</p>}
      {historial.data !== undefined && fights.length === 0 && (
        <p className="apagado">Todavía no has jugado ningún 2v2.</p>
      )}
      {fights.length > 0 && (
        <ul className="historial">
          {fights.map((f) => (
            <FilaHistorial key={f.id} fight={f} />
          ))}
        </ul>
      )}
      {historial.hasNextPage && (
        <Boton
          onClick={() => void historial.fetchNextPage()}
          disabled={historial.isFetchingNextPage}
        >
          {historial.isFetchingNextPage ? 'Cargando…' : 'Ver más'}
        </Boton>
      )}
    </>
  );
}
