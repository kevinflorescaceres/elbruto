/**
 * La portada de quien ya juega, de arriba abajo: quien te ataco, a quien le toca
 * pelear, quien gana hoy y el dia en numeros, con las peleas que ver.
 */
import { type ReactNode, useEffect, useRef } from 'react';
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
  otroDeHoy,
  peleonDeHoy,
  razonDeHoy,
  textoPodio,
  victoriasParaPodio,
  type Turno,
} from './portada.js';
import { RachaDias } from './RachaDias.js';
import { RivalDelDia, useRivalDelDia } from './RivalDelDia.js';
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

/**
 * A quien le toca y, como mucho, otro que tambien tiene algo que hacer. La lista
 * entera esta en «Mis peleones»: aqui alargaba la portada sin decir nada nuevo.
 */
function APelear({
  turno,
  otro,
  dias,
  cuantos,
  crearOtro,
  quedaGratis,
}: {
  turno: Turno;
  otro: BruteProfile | null;
  dias: Me['dias'];
  cuantos: number;
  /** El boton que abre el alta de otro peleon: se ofrece cuando a ninguno le quedan peleas. */
  crearOtro?: ReactNode;
  quedaGratis: boolean;
}) {
  const razon = razonDeHoy(turno, cuantos, quedaGratis);
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-pelear">
      <div className="hoy-cabecera">
        <h2 id="hoy-pelear">
          {quedaGratis
            ? 'Te queda una gratis'
            : turno.tipo === 'esperar'
              ? 'Mañana, más'
              : 'A pelear'}
        </h2>
        <RachaDias dias={dias} />
      </div>
      {razon !== null && <p className="apagado hoy-nota">{razon}</p>}
      {/* Si es lo unico que queda por pelear, va lo primero. */}
      {quedaGratis && <RivalDelDia turno={turno} />}
      <div className="lista-peleones hoy-peleones">
        <TarjetaPeleon brute={turno.brute} alAzar />
        {otro !== null && <TarjetaPeleon brute={otro} alAzar />}
      </div>
      {cuantos > 1 && (
        <Link to="/mis-peleones" className="hoy-enlace hoy-todos">
          Ver mis {cuantos} peleones
        </Link>
      )}
      {!quedaGratis && <RivalDelDia turno={turno} />}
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

/** Al cierre cambia el dia: se insiste hasta tener la tabla nueva, y con ella todo lo demas. */
function useRenovarAlCierre(cierraA: string | undefined) {
  const queryClient = useQueryClient();
  const anterior = useRef(cierraA);
  useEffect(() => {
    if (cierraA === undefined) return;
    if (anterior.current !== undefined && anterior.current !== cierraA) {
      // Las peleas que quedan, el rival del dia y los ataques tambien eran de ayer.
      for (const clave of ['me', 'rival', 'avisos'])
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
  error,
  reintentar,
  crearOtro,
}: {
  brutes: BruteProfile[];
  dias: Me['dias'];
  hoy: Hoy | undefined;
  /** Los ataques recibidos; sin ellos (cargando, sin red), no hay seccion. */
  aviso: AvisoPeleas | undefined;
  error: boolean;
  reintentar: () => void;
  crearOtro?: ReactNode;
}) {
  useRenovarAlCierre(hoy?.cierraA);
  const turno = peleonDeHoy(brutes, hoy?.mios[0]?.slug);
  // Sin peleas, la gratis del rival es lo unico que queda y arriba hay que decirlo.
  const rival = useRivalDelDia(turno?.brute.slug);
  const quedaGratis = turno?.tipo === 'esperar' && rival.data?.rival != null && rival.data.gratis;
  return (
    <>
      {aviso !== undefined && <MientrasNoEstabas aviso={aviso} brutes={brutes} />}
      {turno !== null && (
        <APelear
          turno={turno}
          otro={otroDeHoy(brutes, turno)}
          dias={dias}
          cuantos={brutes.length}
          crearOtro={crearOtro}
          quedaGratis={quedaGratis}
        />
      )}
      <RankingDelDia
        sinPeleas={turno?.tipo === 'esperar' && !quedaGratis}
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
