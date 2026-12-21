/**
 * La portada de quien ya juega, de arriba abajo: quien gana hoy, a quien le toca
 * pelear, las peleas de hoy que ver y lo que invita a volver manana.
 */
import { ListaVacia } from './Esqueleto.js';
import { type ReactNode, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from './api.js';
import { candadoActivo } from './enlacesPendientes.js';
import { useMe, usePendientes } from './hooks.js';
import type { BruteProfile, Destacada, Hoy, Me } from '@camorra/shared';
import { Cuenta } from './Cuenta.js';
import { FilaRanking } from './FilaRanking.js';
import { segun } from './genero.js';
import {
  otroDeHoy,
  peleonDeHoy,
  PODIO,
  razonDeHoy,
  textoDias,
  victoriasParaPodio,
  type FilaHoy,
  type Turno,
} from './portada.js';
import { TarjetaPeleon } from './TarjetaPeleon.js';
import { Boton } from './ui.js';

function TextoDestacada({ d }: { d: Destacada }) {
  const ganador = <strong>{d.ganador.name}</strong>;
  const perdedor = <strong>{d.perdedor.name}</strong>;
  if (d.tipo === 'racha') {
    return (
      <>
        {ganador} cortó la racha de {d.racha} victorias de {perdedor}
      </>
    );
  }
  return (
    <>
      {ganador}, de nivel {d.ganador.level}, tumbó a {perdedor}, de nivel {d.perdedor.level}
    </>
  );
}

export function Destacadas({ destacadas }: { destacadas: Destacada[] }) {
  if (destacadas.length === 0) return null;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-para-ver">
      <h2 id="hoy-para-ver">Para ver</h2>
      <ul className="hoy-destacadas">
        {destacadas.map((d) => (
          <li key={d.id}>
            <Link to={`/fight/${d.id}`} className="hoy-destacada">
              <span className="hoy-destacada-tipo">
                {d.tipo === 'racha' ? 'Racha cortada' : 'Batacazo'}
              </span>
              <span className="hoy-destacada-texto">
                <TextoDestacada d={d} />
              </span>
              <span className="hoy-destacada-ver" aria-hidden="true">
                Ver →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RankingDelDia({
  hoy,
  brutes,
  error,
  reintentar,
}: {
  hoy: Hoy | undefined;
  brutes: BruteProfile[];
  error: boolean;
  reintentar: () => void;
}) {
  const mios = new Set(brutes.map((b) => b.slug));
  const propio = hoy?.mios[0];
  // El mejor de los mios, si no cabe en la tabla: aparte y rotulado, como en /ranking.
  const fuera = propio !== undefined && !hoy?.ranking.some((f) => f.slug === propio.slug);
  const genero = brutes.find((b) => b.slug === propio?.slug)?.appearance.gender;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-ranking">
      {/* El enlace al ranking general, a la altura del titulo: es otra tabla, no un pie de esta. */}
      <div className="hoy-cabecera">
        <div>
          <h2 id="hoy-ranking">Los que más pegan hoy</h2>
          {(hoy === undefined ? !error : hoy.ranking.length > 0) && (
            <p className="apagado hoy-nota">Solo salen los que han ganado alguna.</p>
          )}
        </div>
        <Link to="/ranking" className="hoy-enlace">
          El ranking de siempre
        </Link>
      </div>
      {hoy === undefined ? (
        error ? (
          <div className="fila">
            <p>No se ha podido cargar la tabla de hoy.</p>
            <Boton onClick={reintentar}>Reintentar</Boton>
          </div>
        ) : (
          <>
            <p className="solo-lector" role="status">
              Cargando…
            </p>
            <ListaVacia filas={5} />
          </>
        )
      ) : hoy.ranking.length === 0 ? (
        <p className="apagado">Nadie ha ganado todavía hoy. Estrena el día.</p>
      ) : (
        <>
          <div className="rk-panel">
            {hoy.ranking.map((fila) => (
              <FilaRanking key={fila.slug} fila={fila} mia={mios.has(fila.slug)} />
            ))}
          </div>
          {fuera && (
            <div className="rk-panel hoy-propia">
              <FilaRanking fila={propio} mia etiqueta={segun(genero, 'Tu peleón', 'Tu peleona')} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * A quien le toca y, como mucho, otro que tambien tiene algo que hacer. La lista
 * entera esta en «Mis peleones»: aqui alargaba la portada sin decir nada nuevo.
 */
function APelear({
  turno,
  otro,
  mios,
  cuantos,
  crearOtro,
  quedaGratis,
}: {
  turno: Turno;
  otro: BruteProfile | null;
  mios: FilaHoy[];
  cuantos: number;
  /** El boton que abre el alta de otro peleon: se ofrece cuando a ninguno le quedan peleas. */
  crearOtro?: ReactNode;
  quedaGratis: boolean;
}) {
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-pelear">
      <div className="hoy-cabecera">
        <div>
          <h2 id="hoy-pelear">{turno.tipo === 'esperar' ? 'Mañana, más' : 'A pelear'}</h2>
          <p className="apagado hoy-nota">{razonDeHoy(turno, mios, cuantos, quedaGratis)}</p>
        </div>
        {cuantos > 1 && (
          <Link to="/mis-peleones" className="hoy-enlace">
            Ver mis {cuantos} peleones
          </Link>
        )}
      </div>
      <div className="lista-peleones hoy-peleones">
        <TarjetaPeleon brute={turno.brute} alAzar />
        {otro !== null && <TarjetaPeleon brute={otro} alAzar />}
      </div>
      {turno.tipo === 'esperar' && crearOtro !== undefined && (
        <div className="hoy-otro">
          <p>
            ¿Te quedaste con ganas? Cada peleón tiene sus propias peleas al día: hazte otro y sigue
            repartiendo.
          </p>
          {crearOtro}
        </div>
      )}
    </section>
  );
}

function PuestoDeHoy({ hoy, sinPeleas }: { hoy: Hoy; sinPeleas: boolean }) {
  const faltan = victoriasParaPodio(hoy);
  const mio = hoy.mios[0];
  if (faltan === null || mio === undefined) {
    return <p>Todavía no has peleado hoy. La tabla se llena hasta medianoche.</p>;
  }
  if (faltan === 0) {
    return (
      <p>
        <strong>{mio.name}</strong> está en el podio de hoy ({mio.rank}.º). Que no se lo quiten
        antes del cierre.
      </p>
    );
  }
  // Sin peleas no puede subir: se dice donde acaba el dia, no lo que le falta.
  if (sinPeleas) {
    return (
      <p>
        <strong>{mio.name}</strong> cierra el día {mio.rank}.º. Mañana, tabla nueva.
      </p>
    );
  }
  return (
    <p>
      <strong>{mio.name}</strong> va {mio.rank}.º hoy.{' '}
      {faltan === 1 ? 'Una victoria más' : `${faltan} victorias más`} y entra en el podio de los{' '}
      {PODIO} primeros.
    </p>
  );
}

/**
 * El rival del dia del peleon del boton: uno de su nivel o uno por delante, el
 * mismo todo el dia. La primera pelea contra el no gasta pelea del dia (se puede
 * aunque no queden) y perderla da 2 de experiencia; ganarle deja la marca en la tabla.
 */
function RivalDelDia({ turno }: { turno: Turno }) {
  const { brute } = turno;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const me = useMe();
  const pendientes = usePendientes();
  const rival = useQuery({
    queryKey: ['rival', brute.slug],
    queryFn: () => api.rivalDelDia(brute.slug),
  });
  const retar = useMutation({
    mutationFn: (rivalSlug: string) => api.startFight(brute.slug, rivalSlug),
    onSuccess: async (result) => {
      for (const queryKey of [
        ['brute', brute.slug],
        ['fights', brute.slug],
        ['rival', brute.slug],
        ['me'],
        ['hoy'],
      ])
        await queryClient.invalidateQueries({ queryKey });
      await navigate(`/fight/${result.fightId}`, {
        state: {
          resultado: {
            slug: brute.slug,
            won: result.won,
            xpGained: result.xpGained,
            xpExtra: result.xpExtra,
            leveledUp: result.leveledUp,
          },
        },
      });
    },
  });

  const r = rival.data?.rival;
  if (r === undefined || r === null) return null;
  const gratis = rival.data?.gratis === true;
  // La gratis entra aunque no queden peleas del dia; con una mejora pendiente, no.
  const puede =
    (turno.tipo === 'pelear' || (gratis && turno.tipo === 'esperar')) &&
    !candadoActivo(brute.slug, pendientes, me.data?.account);
  return (
    <div className="hoy-rival">
      <p>
        {rival.data?.vencido === true ? (
          <>
            <strong>{brute.name}</strong> ya le ganó hoy a su rival, <strong>{r.name}</strong>.
            Mañana, otro.
          </>
        ) : (
          <>
            Rival del día de <strong>{brute.name}</strong>:{' '}
            <Link to={`/b/${r.slug}`}>{r.name}</Link>, nivel {r.level}.{' '}
            {gratis ? (
              <>
                Gánale y lo verá toda la tabla. Esta pelea no gasta las del día y, si la pierdes, te
                llevas 2 de experiencia en vez de 1.
              </>
            ) : turno.tipo === 'esperar' ? (
              'Hoy ya no quedan peleas para retarle; mañana, otro.'
            ) : (
              'Gánale y lo verá toda la tabla.'
            )}
          </>
        )}
      </p>
      {rival.data?.vencido !== true && puede && (
        <Boton disabled={retar.isPending} onClick={() => retar.mutate(r.slug)}>
          {retar.isPending
            ? 'Peleando…'
            : gratis
              ? `Retar gratis a ${r.name}`
              : `Retar a ${r.name}`}
        </Boton>
      )}
      {retar.isError && (
        <p className="aviso" role="alert">
          {retar.error.message}
        </p>
      )}
    </div>
  );
}

function TuDia({
  hoy,
  sinPeleas,
  dias,
  turno,
}: {
  hoy: Hoy;
  sinPeleas: boolean;
  dias: Me['dias'];
  turno: Turno | null;
}) {
  const cerrada = new Date(hoy.cierraA).getTime() <= Date.now();
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-tu-dia">
      <h2 id="hoy-tu-dia">Tu día</h2>
      <div className="tarjeta hoy-tu-dia">
        <p className="hoy-cierre">
          {cerrada ? (
            'La tabla de hoy ya ha cerrado.'
          ) : (
            <>
              La tabla de hoy se cierra
              {sinPeleas ? ', y vuelven las peleas,' : ''} en{' '}
              <strong>
                <Cuenta hasta={hoy.cierraA} />
              </strong>
              .
            </>
          )}
        </p>
        <PuestoDeHoy hoy={hoy} sinPeleas={sinPeleas} />
        <p className="hoy-dias">{textoDias(dias)}</p>
        {turno !== null && <RivalDelDia turno={turno} />}
      </div>
    </section>
  );
}

/** Al cierre, la tabla de hoy pasa a ser la de ayer: se pide la nueva. */
function useRenovarAlCierre(cierraA: string | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (cierraA === undefined) return;
    // Un segundo de margen: el servidor ya esta en el dia nuevo.
    const espera = new Date(cierraA).getTime() - Date.now() + 1000;
    // setTimeout no acepta mas de ~24 dias; el cierre esta a menos de uno.
    if (espera <= 0 || espera > 2 * 24 * 60 * 60 * 1000) return;
    const id = setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['hoy'] }), espera);
    return () => clearTimeout(id);
  }, [cierraA, queryClient]);
}

export function PortadaDiaria({
  brutes,
  dias,
  hoy,
  error,
  reintentar,
  crearOtro,
}: {
  brutes: BruteProfile[];
  dias: Me['dias'];
  hoy: Hoy | undefined;
  error: boolean;
  reintentar: () => void;
  crearOtro?: ReactNode;
}) {
  useRenovarAlCierre(hoy?.cierraA);
  const turno = peleonDeHoy(brutes, hoy?.mios[0]?.slug);
  // La misma consulta que «Tu dia» (misma clave): sin peleas, la gratis del rival
  // es lo unico que queda y arriba hay que decirlo.
  const slug = turno?.brute.slug ?? '';
  const rival = useQuery({
    queryKey: ['rival', slug],
    queryFn: () => api.rivalDelDia(slug),
    enabled: turno !== null,
  });
  const quedaGratis = turno?.tipo === 'esperar' && rival.data?.rival != null && rival.data.gratis;
  const sinPeleas = turno?.tipo === 'esperar' && !quedaGratis;
  return (
    <>
      <RankingDelDia hoy={hoy} brutes={brutes} error={error} reintentar={reintentar} />
      {turno !== null && (
        <APelear
          turno={turno}
          otro={otroDeHoy(brutes, turno)}
          mios={hoy?.mios ?? []}
          cuantos={brutes.length}
          crearOtro={crearOtro}
          quedaGratis={quedaGratis}
        />
      )}
      {hoy !== undefined && <Destacadas destacadas={hoy.destacadas} />}
      {hoy !== undefined && <TuDia hoy={hoy} sinPeleas={sinPeleas} dias={dias} turno={turno} />}
    </>
  );
}
