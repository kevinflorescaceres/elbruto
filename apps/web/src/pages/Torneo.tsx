/** El torneo: el cuadro de hoy, quien tiene la copa y la inscripcion para manana. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { nombreDeRonda, TORNEO_HORA_FINAL } from '@camorra/engine';
import type { Torneo, TorneoCruce, TorneoLuchador } from '@camorra/shared';
import { api, ApiError } from '../api.js';
import { AvisarPeleas } from '../AvisarPeleas.js';
import { Cara } from '../Cara.js';
import { DibujoCopa } from '../Copa.js';
import { CrearAqui } from '../CrearPeleon.js';
import { Cuenta } from '../Cuenta.js';
import { ListaVacia } from '../Esqueleto.js';
import { segun } from '../genero.js';
import { Resultado } from '../historial.js';
import { useTorneo } from '../hooks.js';
import { soportePush } from '../push.js';
import {
  diaDelCampeon,
  horaDe,
  lineasMias,
  ofrecerAviso,
  rondaEnFrase,
  rondaInicial,
  textoCupo,
  textoInscritos,
  textoManana,
  textoSigue,
} from '../torneo.js';
import { Boton, Pagina, useVolverAPortada } from '../ui.js';

type Hoy = NonNullable<Torneo['hoy']>;

export function TorneoPage() {
  const volver = useVolverAPortada();
  const { data, isError, refetch } = useTorneo();
  return (
    <Pagina
      ancha
      volver={volver}
      cabecera={{
        titulo: 'Torneo',
        bajada: (
          <>
            Inscríbete hoy para pelear mañana.
            {/* Con su sitio antes de saberlo, como en la competencia. */}
            {(data !== undefined || !isError) && (
              <span className="cierre">{data === undefined ? '…' : <Ahora torneo={data} />}</span>
            )}
          </>
        ),
      }}
    >
      {data !== undefined ? (
        <Contenido torneo={data} />
      ) : isError ? (
        <div className="fila">
          <p>No se ha podido cargar el torneo.</p>
          <Boton onClick={() => void refetch()}>Reintentar</Boton>
        </div>
      ) : (
        <div className="esqueleto">
          <p className="solo-lector" role="status">
            Cargando…
          </p>
          <ListaVacia filas={8} />
        </div>
      )}
    </Pagina>
  );
}

/** Lo siguiente que pasa. */
function Ahora({ torneo: { hoy, manana } }: { torneo: Torneo }) {
  if (hoy !== null && hoy.proximaRonda !== null)
    return (
      <>
        Próxima ronda en{' '}
        <b>
          <Cuenta hasta={hoy.proximaRonda} />
        </b>
      </>
    );
  if (hoy !== null) return <>El de hoy ya terminó.</>;
  return (
    <>
      La inscripción cierra en{' '}
      <b>
        <Cuenta hasta={manana.cierraA} />
      </b>
    </>
  );
}

/** Lo que se decide al entrar y vale todo el dia: nada se mueve bajo el dedo al jugarse una ronda. */
const alEntrar = ({ hoy, manana }: Torneo) => ({
  dia: manana.dia,
  ronda: hoy === null ? 1 : rondaInicial(hoy),
  terminado: hoy !== null && hoy.proximaRonda === null,
});

function Contenido({ torneo }: { torneo: Torneo }) {
  const { hoy, manana } = torneo;
  const [entrada, setEntrada] = useState(() => alEntrar(torneo));
  // `manana` viene siempre, tambien sin torneo hoy: por ella se nota el cambio de dia.
  if (entrada.dia !== manana.dia) setEntrada(alEntrar(torneo));

  // La ronda de la direccion era del cuadro de ayer.
  const [, setParams] = useSearchParams();
  const visto = useRef(manana.dia);
  useEffect(() => {
    if (visto.current === manana.dia) return;
    visto.current = manana.dia;
    setParams(
      (antes) => {
        antes.delete('ronda');
        return antes;
      },
      { replace: true },
    );
  }, [manana.dia, setParams]);

  const campeon = <Vigente key="campeon" campeon={torneo.campeon} manana={manana.dia} />;
  const elDeManana = <Manana key="manana" torneo={torneo} />;
  if (hoy === null)
    return (
      <>
        <section className="torneo-hoy" aria-labelledby="torneo-hoy">
          <h2 id="torneo-hoy">El de hoy</h2>
          <p className="torneo-vacio">
            Hoy no hay torneo. Se juega cuando se juntan {manana.minimo} peleones.{' '}
            {textoSigue(torneo)}
          </p>
        </section>
        {campeon}
        {elDeManana}
      </>
    );
  const cuadro = <CuadroDeHoy key="cuadro" torneo={torneo} hoy={hoy} inicial={entrada.ronda} />;
  return (
    <>
      <Mios torneo={torneo} />
      {ofrecerAviso(torneo) === 'hoy' && <Aviso />}
      {entrada.terminado ? (
        [campeon, elDeManana, cuadro]
      ) : (
        <>
          <Acceso torneo={torneo} />
          {[cuadro, campeon, elDeManana]}
        </>
      )}
    </>
  );
}

/** La inscripcion queda bajo todo el cuadro: aqui, como va, y se baja hasta ella. */
function Acceso({ torneo }: { torneo: Torneo }) {
  const { texto, accion } = textoManana(torneo);
  return (
    <p className="torneo-acceso">
      <span>{texto}</span> <a href="#torneo-manana">{accion}</a>
    </p>
  );
}

/** Vacio si los avisos ya estan activos o aqui no se puede. */
function Aviso() {
  // Con su sitio antes de saberlo: al llegar el boton, el cuadro no baja.
  const [conSitio] = useState(
    () => soportePush() === 'ok' && Notification.permission === 'default',
  );
  return (
    <div className={conSitio ? 'torneo-aviso con-sitio' : 'torneo-aviso'}>
      <AvisarPeleas modo="boton" alActivar="Te avisaremos en cada ronda." />
    </div>
  );
}

/** Como va cada peleon mio: en un cuadro grande cuesta encontrarse. */
function Mios({ torneo }: { torneo: Torneo }) {
  const lineas = lineasMias(torneo);
  if (lineas.length === 0) return null;
  return (
    <ul className="torneo-lineas" role="list" aria-label="Los tuyos en el torneo de hoy">
      {lineas.map(({ peleon, texto, peleaId }) => (
        <li key={peleon.slug}>
          <Cara appearance={peleon.appearance} slug={peleon.slug} />
          <span>
            <b>{peleon.name}</b> {texto}
          </span>
          {peleaId !== null && (
            <Link to={`/torneo/pelea/${peleaId}`}>
              Ver la pelea<span className="solo-lector"> de {peleon.name}</span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

// --- Hoy ---

function CuadroDeHoy({ torneo, hoy, inicial }: { torneo: Torneo; hoy: Hoy; inicial: number }) {
  const [params] = useSearchParams();
  const rondas = Array.from({ length: hoy.rondas }, (_, i) => i + 1);
  const pedida = Number(params.get('ronda'));
  const activa = rondas.includes(pedida) ? pedida : inicial;
  const mios = new Set(torneo.mios.map((m) => m.slug));
  return (
    <section className="torneo-hoy" aria-labelledby="torneo-hoy">
      <h2 id="torneo-hoy">El de hoy</h2>
      <Rondas hoy={hoy} rondas={rondas} activa={activa} />
      {/* Con mas de cuatro rondas puede no caber: se enfoca para desplazarlo con las flechas. */}
      <div
        className="cuadro"
        role="group"
        aria-label="Cuadro del torneo de hoy"
        tabIndex={hoy.rondas > 4 ? 0 : undefined}
      >
        {rondas.map((ronda) => (
          <Ronda key={ronda} hoy={hoy} ronda={ronda} mios={mios} activa={ronda === activa} />
        ))}
      </div>
    </section>
  );
}

const jugada = (hoy: Hoy, ronda: number): boolean =>
  hoy.cruces.some((c) => c.ronda === ronda && c.id !== null);

const empieza = (hoy: Hoy, ronda: number): string =>
  hoy.cruces.find((c) => c.ronda === ronda)?.empieza ?? '';

/** Solo en pantallas angostas: una ronda a la vez. La vista va en la direccion, como en la competencia. */
function Rondas({ hoy, rondas, activa }: { hoy: Hoy; rondas: number[]; activa: number }) {
  const [, setParams] = useSearchParams();
  const caja = useRef<HTMLDivElement>(null);
  // Con seis rondas no caben todas: que se vea la elegida. Solo a lo ancho, sin mover la pagina.
  useEffect(() => {
    const boton = caja.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (caja.current === null || boton == null) return;
    caja.current.scrollLeft = boton.offsetLeft - (caja.current.clientWidth - boton.offsetWidth) / 2;
  }, [activa]);
  return (
    <div ref={caja} className="solapas de-rondas" role="group" aria-label="Qué ronda ver">
      {rondas.map((ronda) => (
        <button
          key={ronda}
          type="button"
          aria-pressed={ronda === activa}
          onClick={() => {
            if (ronda !== activa) setParams({ ronda: String(ronda) });
          }}
        >
          <span>{nombreDeRonda(ronda, hoy.rondas)}</span>
          <small>{jugada(hoy, ronda) ? 'Jugada' : horaDe(empieza(hoy, ronda))}</small>
        </button>
      ))}
    </div>
  );
}

function Ronda({
  hoy,
  ronda,
  mios,
  activa,
}: {
  hoy: Hoy;
  ronda: number;
  mios: ReadonlySet<string>;
  activa: boolean;
}) {
  const id = `ronda-${ronda}`;
  return (
    <section className="cuadro-ronda" data-activa={activa || undefined} aria-labelledby={id}>
      <h3 id={id}>
        {nombreDeRonda(ronda, hoy.rondas)}{' '}
        <small>{jugada(hoy, ronda) ? 'Jugada' : horaDe(empieza(hoy, ronda))}</small>
      </h3>
      <ol role="list">
        {hoy.cruces
          .filter((c) => c.ronda === ronda)
          .map((c) => (
            <li key={c.puesto}>
              <Cruce cruce={c} mios={mios} hoy={hoy} />
            </li>
          ))}
      </ol>
    </section>
  );
}

function Cruce({ cruce, mios, hoy }: { cruce: TorneoCruce; mios: ReadonlySet<string>; hoy: Hoy }) {
  const { a, b, id, directo, gana } = cruce;
  if (a === null && b === null) return <div className="cruce por-definir">Por definir</div>;
  const esMio = (quien: TorneoLuchador | null) => quien !== null && mios.has(quien.slug);
  const clase = esMio(a) || esMio(b) ? 'cruce mio' : 'cruce';
  const lados = (
    <>
      <Lado quien={a} mio={esMio(a)} gano={id === null ? null : gana === 'A'} />
      {directo ? (
        <span className="cruce-pie">
          Pasa directo a {rondaEnFrase(cruce.ronda + 1, hoy.rondas)}
          {!jugada(hoy, cruce.ronda + 1) && `, ${horaDe(empieza(hoy, cruce.ronda + 1))}`}
        </span>
      ) : (
        <>
          <span className="solo-lector"> contra </span>
          <Lado quien={b} mio={esMio(b)} gano={id === null ? null : gana === 'B'} />
        </>
      )}
    </>
  );
  if (id === null) return <div className={clase}>{lados}</div>;
  // La tarjeta entera es el enlace, como las filas del ranking.
  return (
    <Link to={`/torneo/pelea/${id}`} className={clase}>
      {lados}
      <span className="cruce-pie cruce-ver">Ver la pelea</span>
    </Link>
  );
}

function Lado({
  quien,
  mio,
  gano,
}: {
  /** Nulo: sale de una pelea que aun no se juega. */
  quien: TorneoLuchador | null;
  mio: boolean;
  /** Nulo: sin jugar. */
  gano: boolean | null;
}) {
  if (quien === null) return <span className="lado sin-saber">Por definir</span>;
  return (
    <span className={gano === false ? 'lado cae' : 'lado'}>
      <Cara appearance={quien.appearance} slug={quien.slug} alVerse />
      <span className="lado-quien">
        <b>{quien.name}</b>{' '}
        <span className="lado-datos">
          <small>Nivel {quien.level}</small>{' '}
          {mio && (
            <span className="sello-mio">{segun(quien.appearance.gender, 'Tuyo', 'Tuya')}</span>
          )}{' '}
          {gano === true && <Resultado gano />}
        </span>
      </span>
    </span>
  );
}

// --- El campeon ---

/** Pasada la medianoche el cuadro ya es otro: su final se busca aqui. */
function Vigente({ campeon, manana }: { campeon: Torneo['campeon']; manana: string }) {
  if (campeon === null) return null;
  return (
    <Link to={`/torneo/pelea/${campeon.peleaId}`} className="campeon campeon-torneo">
      <Cara appearance={campeon.appearance} slug={campeon.slug} />
      <span className="campeon-quien">
        <span className="campeon-rotulo">
          {segun(campeon.appearance.gender, 'Campeón', 'Campeona')}{' '}
          {diaDelCampeon(campeon.dia, manana)}
        </span>{' '}
        <b>{campeon.name}</b> <span className="campeon-final">Ver su final</span>
      </span>
      <span className="copa">
        <DibujoCopa />
      </span>
    </Link>
  );
}

// --- Manana ---

function Manana({ torneo }: { torneo: Torneo }) {
  const { manana, mios } = torneo;
  return (
    <section className="torneo-manana" aria-labelledby="torneo-manana">
      <h2 id="torneo-manana">El de mañana</h2>
      <p>
        Una ronda por hora. La final es a las {TORNEO_HORA_FINAL}:00, hora de Chile, y el campeón se
        lleva la copa.
      </p>
      <p>
        La inscripción cierra en{' '}
        <b>
          <Cuenta hasta={manana.cierraA} />
        </b>
        . Máximo {manana.porPersona} por persona.
      </p>
      {mios.length === 0 ? (
        <CrearAqui
          titulo="Para entrar, crea tu peleón"
          aviso="Sirve cualquier nivel, también uno recién creado."
        />
      ) : (
        <Inscribir torneo={torneo} />
      )}
      {ofrecerAviso(torneo) === 'manana' && <Aviso />}
      {/* Lo que cambia al inscribir va debajo de la lista: encima, la movia bajo el dedo. */}
      <p className="torneo-cupo">{textoCupo(manana)}</p>
      {manana.inscritos.length > 0 && (
        <p className="torneo-inscritos">{textoInscritos(manana.inscritos.map((i) => i.name))}</p>
      )}
    </section>
  );
}

function Inscribir({ torneo: { manana, mios } }: { torneo: Torneo }) {
  const queryClient = useQueryClient();
  const cambiar = useMutation({
    mutationFn: ({ slug, inscrito }: Torneo['mios'][number]) =>
      inscrito ? api.quitarTorneo(slug, manana.dia) : api.inscribirTorneo(slug, manana.dia),
    // Una lectura en camino traeria lo de antes y pisaria lo nuevo.
    onMutate: () => queryClient.cancelQueries({ queryKey: ['torneo'] }),
    onSuccess: (nuevo) => queryClient.setQueryData(['torneo'], nuevo),
    // Cambio el dia, o ya van dos desde otra pestana: lo que se ve no vale.
    onError: () => queryClient.invalidateQueries({ queryKey: ['torneo'] }),
  });
  const dentro = mios.filter((m) => m.inscrito).length;
  const lleno = dentro >= manana.porPersona;
  const hecho = cambiar.isSuccess ? cambiar.variables : undefined;

  const boton = (mio: Torneo['mios'][number]): ReactNode => {
    const guardando = cambiar.isPending && cambiar.variables.slug === mio.slug;
    const accion = mio.inscrito ? 'Quitar' : 'Inscribir';
    return (
      <Boton
        tipo={mio.inscrito ? 'secundario' : 'principal'}
        nombre={guardando ? `Guardando… ${mio.name}` : `${accion} a ${mio.name}`}
        disabled={!mio.inscrito && lleno}
        enEspera={cambiar.isPending}
        onClick={() => {
          if (!cambiar.isPending) cambiar.mutate(mio);
        }}
      >
        {guardando ? 'Guardando…' : accion}
      </Boton>
    );
  };
  return (
    <>
      <p className="solo-lector" role="status">
        {hecho !== undefined &&
          (hecho.inscrito
            ? `${hecho.name} ya no va al torneo de mañana`
            : `${hecho.name} va al torneo de mañana`)}
      </p>
      <ul className="torneo-mios" role="list">
        {mios.map((mio) => (
          <li key={mio.slug} className={mio.inscrito ? 'inscrito' : undefined}>
            <Cara appearance={mio.appearance} slug={mio.slug} />
            <span className="lado-quien">
              <b>{mio.name}</b>{' '}
              <small>
                Nivel {mio.level}{' '}
                {mio.inscrito && (
                  <b className="sello-inscrito">
                    {segun(mio.appearance.gender, 'Inscrito', 'Inscrita')}
                  </b>
                )}
              </small>
            </span>
            {boton(mio)}
          </li>
        ))}
      </ul>
      {cambiar.isError && (
        <p className="error" role="alert">
          {cambiar.error instanceof ApiError
            ? cambiar.error.message
            : 'No se ha podido guardar. Inténtalo otra vez.'}
        </p>
      )}
      {lleno && mios.length > dentro && (
        <p className="torneo-tope">Quita uno para inscribir a otro.</p>
      )}
    </>
  );
}
