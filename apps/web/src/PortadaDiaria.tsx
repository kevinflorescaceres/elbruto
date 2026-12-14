/**
 * La portada de quien ya juega, de arriba abajo: quien gana hoy, el boton para
 * ir a pelear, las peleas de hoy que ver y lo que invita a volver manana.
 * Debajo, en Home, siguen sus peleones.
 */
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from './api.js';
import { candadoActivo } from './enlacesPendientes.js';
import { useMe, usePendientes } from './hooks.js';
import type { BruteProfile, Destacada, Hoy, Me } from '@camorra/shared';
import { AvisarPeleas } from './AvisarPeleas.js';
import { armaVisible, Fighter } from './art/Fighter.js';
import { Cuenta } from './Cuenta.js';
import { FilaRanking } from './FilaRanking.js';
import { segun } from './genero.js';
import {
  peleonDeHoy,
  PODIO,
  razonDeHoy,
  textoDias,
  victoriasParaPodio,
  type FilaHoy,
  type Turno,
} from './portada.js';
import { Boton, BuscarPelea, Letrero, record } from './ui.js';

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

function Destacadas({ destacadas }: { destacadas: Destacada[] }) {
  if (destacadas.length === 0) return null;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-para-ver">
      <Letrero id="hoy-para-ver">Para ver</Letrero>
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
          <Letrero id="hoy-ranking">Los que más pegan hoy</Letrero>
          {hoy !== undefined && hoy.ranking.length > 0 && (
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
          <p className="apagado">Cargando…</p>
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
 * Una sola fila: retrato pequeno, nombre, como va y cuantas peleas le quedan, y el
 * boton al lado. Mas baja que las tarjetas de «Mis peleones»: aqui solo importa ir a pelear.
 */
function BotonDeHoy({ turno, mios, cuantos }: { turno: Turno; mios: FilaHoy[]; cuantos: number }) {
  const { brute } = turno;
  const quedan = brute.fightsLeftToday;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-pelear">
      {/* Con varios, el boton lleva a uno: los demas estan abajo, en «Mis peleones». */}
      <div className="hoy-cabecera">
        <div>
          <Letrero id="hoy-pelear">{turno.tipo === 'esperar' ? 'Mañana, más' : 'A pelear'}</Letrero>
          <p className="apagado hoy-nota">{razonDeHoy(turno, mios, cuantos)}</p>
        </div>
        {cuantos > 1 && (
          <a href="#mis-peleones" className="hoy-enlace">
            Ver todos mis peleones
          </a>
        )}
      </div>
      <div className="tarjeta hoy-turno">
        <Link to={`/b/${brute.slug}`} className="ficha-mini enlace-ficha hoy-turno-ficha">
          <Fighter
            appearance={brute.appearance}
            slug={brute.slug}
            weapon={armaVisible(brute.weapons)}
            height={64}
          />
          <div>
            <strong className="enlace-ficha-nombre">{brute.name}</strong>
            <div className="apagado">
              Nivel {brute.level} · {record(brute.wins, brute.losses)}
            </div>
            <div className={turno.tipo === 'mejora' ? 'aviso' : undefined}>
              {turno.tipo === 'mejora'
                ? 'Mejora pendiente'
                : turno.tipo === 'esperar'
                  ? 'Por hoy se acabó: no le quedan peleas.'
                  : quedan === 1
                    ? 'Queda 1 pelea hoy'
                    : `Quedan ${quedan} peleas hoy`}
            </div>
          </div>
        </Link>
        {turno.tipo === 'mejora' ? (
          <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
            Elegir mejora
          </Link>
        ) : turno.tipo === 'esperar' ? (
          <AvisarPeleas modo="boton" />
        ) : (
          <BuscarPelea slug={brute.slug} quedan={quedan} />
        )}
      </div>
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
 * El rival del dia del peleon del boton: uno de su nivel, el mismo todo el dia.
 * Retarle es la misma pelea que en la arena; ganarle deja la marca en la tabla.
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
      for (const queryKey of [['brute', brute.slug], ['fights', brute.slug], ['me'], ['hoy']])
        await queryClient.invalidateQueries({ queryKey });
      await navigate(`/fight/${result.fightId}`, {
        state: {
          resultado: {
            slug: brute.slug,
            won: result.won,
            xpGained: result.xpGained,
            leveledUp: result.leveledUp,
          },
        },
      });
    },
  });

  const r = rival.data?.rival;
  if (r === undefined || r === null) return null;
  const puede = turno.tipo === 'pelear' && !candadoActivo(brute.slug, pendientes, me.data?.account);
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
            <Link to={`/b/${r.slug}`}>{r.name}</Link>, nivel {r.level}. Gánale y lo verá toda la
            tabla.
          </>
        )}
      </p>
      {rival.data?.vencido !== true && puede && (
        <Boton disabled={retar.isPending} onClick={() => retar.mutate(r.slug)}>
          {retar.isPending ? 'Peleando…' : `Retar a ${r.name}`}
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
  const mio = hoy.mios[0];
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-tu-dia">
      <Letrero id="hoy-tu-dia">Tu día</Letrero>
      {/* Lo que se mira de un vistazo, en la pizarra (estilo tiza, como las cifras de la
          ficha): el puesto en oro, los dias seguidos y lo que queda de tabla. Las frases
          de debajo dicen que hacer con ello. */}
      <dl className="tiza-cifras hoy-tiza">
        {/* Sin puesto, dicho en palabras: una raya en oro se leia como adorno. */}
        <div className={mio === undefined ? 'tiza-vida hoy-tiza-hora' : 'tiza-vida'}>
          <dt>Puesto hoy</dt>
          <dd>{mio === undefined ? 'sin puesto' : `${mio.rank}.º`}</dd>
        </div>
        <div>
          <dt>Días seguidos</dt>
          <dd>{dias.seguidos}</dd>
        </div>
        <div className="hoy-tiza-hora">
          <dt>{sinPeleas ? 'Vuelven las peleas' : 'Cierra la tabla'}</dt>
          <dd>{cerrada ? 'cerrada' : <Cuenta hasta={hoy.cierraA} />}</dd>
        </div>
      </dl>
      <div className="tarjeta hoy-tu-dia">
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
}: {
  brutes: BruteProfile[];
  dias: Me['dias'];
  hoy: Hoy | undefined;
  error: boolean;
  reintentar: () => void;
}) {
  useRenovarAlCierre(hoy?.cierraA);
  const turno = peleonDeHoy(brutes, hoy?.mios[0]?.slug);
  const sinPeleas = turno?.tipo === 'esperar';
  return (
    <>
      <RankingDelDia hoy={hoy} brutes={brutes} error={error} reintentar={reintentar} />
      {turno !== null && (
        <BotonDeHoy turno={turno} mios={hoy?.mios ?? []} cuantos={brutes.length} />
      )}
      {hoy !== undefined && <Destacadas destacadas={hoy.destacadas} />}
      {hoy !== undefined && <TuDia hoy={hoy} sinPeleas={sinPeleas} dias={dias} turno={turno} />}
    </>
  );
}
