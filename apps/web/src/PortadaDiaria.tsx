/**
 * La portada de quien ya juega, de arriba abajo: quien te ataco, a quien le toca
 * pelear, quien gana hoy y el dia en numeros, con las peleas que ver.
 */
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { AvisoPeleas, BruteProfile, Destacada, Hoy, Me } from '@camorra/shared';
import { ListaVacia } from './Esqueleto.js';
import { FilaRanking } from './FilaRanking.js';
import { segun } from './genero.js';
import { HoyEnNumeros } from './HoyEnNumeros.js';
import { MientrasNoEstabas } from './MientrasNoEstabas.js';
import {
  esperaDeRenovar,
  peleonDeHoy,
  razonDeHoy,
  textoPodio,
  tituloPelear,
  turnoElegido,
  victoriasParaPodio,
  type Turno,
} from './portada.js';
import { RachaDias } from './RachaDias.js';
import { rivalesConRevancha } from './recibidas.js';
import { usePeleando } from './hooks.js';
import { EsperaRecomendadas, Recomendadas, useRecomendadas } from './Recomendadas.js';
import { SelectorPeleon } from './SelectorPeleon.js';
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
  sinPeleas,
  error,
  reintentar,
}: {
  hoy: Hoy | undefined;
  brutes: BruteProfile[];
  /** A ninguno le quedan: no se le piden victorias que ya no puede ganar. */
  sinPeleas: boolean;
  error: boolean;
  reintentar: () => void;
}) {
  const mios = new Set(brutes.map((b) => b.slug));
  const propio = hoy?.mios[0];
  // El mejor de los mios, si no cabe en la tabla: aparte y rotulado, como en /ranking.
  const fuera = propio !== undefined && !hoy?.ranking.some((f) => f.slug === propio.slug);
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-ranking">
      {/* El enlace al ranking general, a la altura del titulo: es otra tabla, no un pie de esta. */}
      <div className="hoy-cabecera">
        <h2 id="hoy-ranking">Los que más pegan hoy</h2>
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
            <ListaVacia filas={10} />
          </>
        )
      ) : hoy.ranking.length === 0 ? (
        <p className="apagado">Nadie ha ganado todavía hoy. Estrena el día.</p>
      ) : (
        <>
          <div className="rk-panel">
            {hoy.ranking.map((fila) => (
              <FilaRanking
                key={fila.slug}
                fila={fila}
                mia={mios.has(fila.slug)}
                cara={fila.appearance}
              />
            ))}
          </div>
          {fuera && (
            <div className="rk-panel hoy-propia">
              <FilaRanking
                fila={propio}
                mia
                cara={propio.appearance}
                etiqueta={
                  (sinPeleas ? null : textoPodio(victoriasParaPodio(hoy))) ??
                  segun(propio.appearance.gender, 'Tu peleón', 'Tu peleona')
                }
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** El ultimo peleon que se vio aqui: al volver de una pelea se sigue con el. */
let ultimoVisto: string | null = null;

/** Con quien se sale y contra quien: el selector, las recomendadas y la tarjeta del elegido. */
function APelear({
  turno,
  brutes,
  alElegir,
  recomendadas: { lista, cargando },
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
          <Recomendadas key={brute.slug} brute={brute} lista={lista} />
        ) : (
          // Sin peleas solo puede quedar la gratis.
          cargando && <EsperaRecomendadas filas={turno.tipo === 'pelear' ? 3 : 1} />
        )}
        <div className="hoy-peleon">
          <TarjetaPeleon key={brute.slug} brute={brute} alAzar />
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

/** Al cierre cambia el dia: se insiste hasta tener la tabla nueva, y con ella todo lo demas. */
function useRenovarAlCierre(cierraA: string | undefined) {
  const queryClient = useQueryClient();
  const anterior = useRef(cierraA);
  useEffect(() => {
    if (cierraA === undefined) return;
    if (anterior.current !== undefined && anterior.current !== cierraA) {
      // Las peleas que quedan, las recomendadas y los ataques tambien eran de ayer.
      for (const clave of ['me', 'recomendadas', 'avisos'])
        void queryClient.invalidateQueries({ queryKey: [clave] });
    }
    anterior.current = cierraA;
    let id: ReturnType<typeof setTimeout>;
    const programar = (intento: number) => {
      const espera = esperaDeRenovar(new Date(cierraA).getTime(), Date.now(), intento);
      // setTimeout no acepta mas de ~24 dias; el cierre esta a menos de uno.
      if (espera > 2 * 24 * 60 * 60 * 1000) return;
      id = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['hoy'] });
        programar(intento + 1);
      }, espera);
    };
    programar(0);
    return () => clearTimeout(id);
  }, [cierraA, queryClient]);
}

export function PortadaDiaria({
  brutes,
  dias,
  hoy,
  aviso,
  avisoListo,
  error,
  reintentar,
  crearOtro,
}: {
  brutes: BruteProfile[];
  dias: Me['dias'];
  hoy: Hoy | undefined;
  /** Los ataques recibidos; sin ellos (cargando, sin red), no hay seccion. */
  aviso: AvisoPeleas | undefined;
  /** Ya llegaron o ya fallaron: hasta entonces no se sabe que rivales recomendar. */
  avisoListo: boolean;
  error: boolean;
  reintentar: () => void;
  crearOtro?: ReactNode;
}) {
  useRenovarAlCierre(hoy?.cierraA);
  const [elegido, setElegido] = useState<string | null>(null);
  const [recordado] = useState(ultimoVisto);
  const turno = turnoElegido(brutes, elegido, recordado, hoy?.mios[0]?.slug);
  const slug = turno?.brute.slug ?? null;
  useEffect(() => {
    ultimoVisto = slug;
  }, [slug]);
  const recomendadas = useRecomendadas(
    turno?.brute,
    // Hasta tener la tabla (o saber que no llega) puede cambiar a quien le toca.
    avisoListo && (hoy !== undefined || error)
      ? rivalesConRevancha(aviso?.peleas ?? [], brutes, slug ?? '')
      : null,
  );
  const nadiePuede = peleonDeHoy(brutes)?.tipo === 'esperar';
  // Sin peleas, la gratis es lo unico que queda y arriba hay que decirlo.
  const quedaGratis =
    turno?.tipo === 'esperar' && recomendadas.lista.some((r) => r.motivo === 'gratis');
  return (
    <>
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
      <RankingDelDia
        sinPeleas={nadiePuede && !quedaGratis}
        hoy={hoy}
        brutes={brutes}
        error={error}
        reintentar={reintentar}
      />
      {hoy !== undefined && <HoyEnNumeros hoy={hoy} />}
      {hoy !== undefined && <Destacadas destacadas={hoy.destacadas} />}
    </>
  );
}
