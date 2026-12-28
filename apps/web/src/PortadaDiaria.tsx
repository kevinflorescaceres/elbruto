/**
 * La portada de quien ya juega, de arriba abajo: quien te ataco, a quien le toca
 * pelear, quien gana hoy y el dia en numeros, con las peleas que ver.
 */
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import type {
  AvisoCompetencia,
  AvisoPeleas,
  BruteProfile,
  Destacada,
  Hoy,
  Me,
  Rankings,
} from '@camorra/shared';
import { ListaVacia } from './Esqueleto.js';
import { HoyEnNumeros } from './HoyEnNumeros.js';
import { CompetenciaDeAyer } from './CompetenciaDeAyer.js';
import { MientrasNoEstabas } from './MientrasNoEstabas.js';
import {
  peleonDeHoy,
  razonDeHoy,
  tituloPelear,
  tramoInicial,
  turnoElegido,
  type Turno,
} from './portada.js';
import { RachaDias } from './RachaDias.js';
import { rivalesConRevancha } from './recibidas.js';
import { usePeleando, useRenovarAlCierre } from './hooks.js';
import { EsperaRecomendadas, Recomendadas, useRecomendadas } from './Recomendadas.js';
import { SelectorPeleon } from './SelectorPeleon.js';
import { TablaTramo } from './TablaTramo.js';
import { TarjetaPeleon } from './TarjetaPeleon.js';
import { Boton } from './ui.js';
import { peleonPedido, recordarVisto, ultimoVisto } from './ultimoVisto.js';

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

/** Las filas de la tabla en la portada; en /competencia caben mas. */
const FILAS = 5;

/** La tabla de hoy del tramo del peleon elegido: cambia con el. */
function RankingDelDia({
  rankings,
  elegido,
  error,
  reintentar,
}: {
  rankings: Rankings | undefined;
  elegido: string | null;
  error: boolean;
  reintentar: () => void;
}) {
  if (rankings === undefined)
    return (
      <section className="hoy-bloque" aria-labelledby="hoy-ranking">
        <div className="hoy-cabecera">
          <h2 id="hoy-ranking">
            Competencia de hoy
            {/* El hueco de los niveles, para que la tabla no salte al llegar. */}
            <span className="tabla-tramo-niveles" aria-hidden="true">
              &nbsp;
            </span>
          </h2>
        </div>
        {error ? (
          <div className="fila">
            <p>No se ha podido cargar la competencia de hoy.</p>
            <Boton onClick={reintentar}>Reintentar</Boton>
          </div>
        ) : (
          <>
            <p className="solo-lector" role="status">
              Cargando…
            </p>
            <ListaVacia filas={FILAS} />
          </>
        )}
      </section>
    );
  const id = tramoInicial(rankings, elegido);
  const tramo = rankings.tramos.find((t) => t.id === id);
  if (tramo === undefined) return null;
  return (
    <TablaTramo
      tramo={tramo}
      mios={rankings.mios}
      filas={FILAS}
      elegido={elegido ?? undefined}
      cierraA={rankings.cierraA}
    >
      <Link to="/competencia" className="hoy-enlace">
        Ver la competencia
      </Link>
    </TablaTramo>
  );
}

/** Con quien se sale y contra quien: el selector, las recomendadas y la tarjeta del elegido. */
function APelear({
  turno,
  brutes,
  alElegir,
  recomendadas: { lista, vencidos, cargando },
  dias,
  crearOtro,
  quedaGratis,
  nadiePuede,
}: {
  turno: Turno;
  brutes: BruteProfile[];
  alElegir: (slug: string) => void;
  recomendadas: ReturnType<typeof useRecomendadas>;
  dias: Me['dias'];
  /** El boton que abre el alta de otro peleon: se ofrece cuando a ninguno le quedan peleas. */
  crearOtro?: ReactNode;
  quedaGratis: boolean;
  nadiePuede: boolean;
}) {
  const { brute } = turno;
  const peleando = usePeleando();
  // Si a otro le quedan peleas, «mañana» sobra: su tarjeta ya dice cuando vuelve este.
  const razon =
    turno.tipo === 'esperar' && !nadiePuede ? null : razonDeHoy(turno, brutes.length, quedaGratis);
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-pelear">
      <div className="hoy-cabecera">
        <h2 id="hoy-pelear" tabIndex={-1}>
          {tituloPelear(quedaGratis, nadiePuede)}
        </h2>
        <RachaDias dias={dias} />
      </div>
      {razon !== null && <p className="apagado hoy-nota">{razon}</p>}
      {brutes.length > 1 && (
        <SelectorPeleon
          brutes={brutes}
          elegido={brute.slug}
          alElegir={alElegir}
          bloqueado={peleando}
        />
      )}
      <div className={lista.length > 0 || cargando ? 'pelear-cuerpo con-retos' : 'pelear-cuerpo'}>
        {lista.length > 0 ? (
          <Recomendadas key={brute.slug} brute={brute} lista={lista} vencidos={vencidos} />
        ) : (
          // Sin peleas solo puede quedar la gratis.
          cargando && <EsperaRecomendadas filas={turno.tipo === 'pelear' ? 3 : 1} />
        )}
        <div className="hoy-peleon">
          <TarjetaPeleon key={brute.slug} brute={brute} />
        </div>
      </div>
      {nadiePuede && crearOtro !== undefined && (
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

export function PortadaDiaria({
  brutes,
  dias,
  hoy,
  rankings,
  aviso,
  competenciaAyer,
  avisoListo,
  error,
  reintentar,
  crearOtro,
}: {
  brutes: BruteProfile[];
  dias: Me['dias'];
  hoy: Hoy | undefined;
  /** Las tablas de hoy. `error` y `reintentar` son los suyos. */
  rankings: Rankings | undefined;
  /** Los ataques recibidos; sin ellos (cargando, sin red), no hay seccion. */
  aviso: AvisoPeleas | undefined;
  /** Como quedaron ayer los mios. Igual: sin ello, no hay seccion. */
  competenciaAyer: AvisoCompetencia | undefined;
  /** Ya llegaron o ya fallaron: hasta entonces no se sabe que rivales recomendar. */
  avisoListo: boolean;
  error: boolean;
  reintentar: () => void;
  crearOtro?: ReactNode;
}) {
  useRenovarAlCierre(rankings?.cierraA);
  const { state: estado } = useLocation() as { state: unknown };
  const [elegido, setElegido] = useState(() => peleonPedido(estado));
  const [recordado] = useState(ultimoVisto);
  const turno = turnoElegido(
    brutes,
    elegido,
    recordado,
    rankings?.mios.find((m) => m.wins + m.losses > 0)?.slug,
  );
  const slug = turno?.brute.slug ?? null;
  useEffect(() => {
    recordarVisto(slug);
  }, [slug]);
  const recomendadas = useRecomendadas(
    turno?.brute,
    // Hasta tener la tabla (o saber que no llega) puede cambiar a quien le toca.
    avisoListo && (rankings !== undefined || error)
      ? rivalesConRevancha(aviso?.peleas ?? [], brutes, slug ?? '')
      : null,
  );
  const nadiePuede = peleonDeHoy(brutes)?.tipo === 'esperar';
  // Sin peleas, la gratis es lo unico que queda y arriba hay que decirlo.
  const quedaGratis =
    turno?.tipo === 'esperar' && recomendadas.lista.some((r) => r.motivo === 'gratis');
  return (
    <>
      {competenciaAyer !== undefined && <CompetenciaDeAyer aviso={competenciaAyer} />}
      {aviso !== undefined && <MientrasNoEstabas aviso={aviso} brutes={brutes} />}
      {turno !== null && (
        <APelear
          turno={turno}
          brutes={brutes}
          alElegir={setElegido}
          recomendadas={recomendadas}
          dias={dias}
          crearOtro={crearOtro}
          quedaGratis={quedaGratis}
          nadiePuede={nadiePuede}
        />
      )}
      <RankingDelDia rankings={rankings} elegido={slug} error={error} reintentar={reintentar} />
      {hoy !== undefined && <HoyEnNumeros hoy={hoy} />}
      {hoy !== undefined && <Destacadas destacadas={hoy.destacadas} />}
    </>
  );
}
