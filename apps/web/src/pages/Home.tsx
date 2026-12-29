import { type RefObject, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import { getSkill } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { Esqueleto } from '../Esqueleto.js';
import { api, ApiError } from '../api.js';
import { Boton, BuscarPelea, Estadistica, EstadisticasEnCombate, Pagina, Tarjeta } from '../ui.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { useMe, usePendientes } from '../hooks.js';
import { segun } from '../genero.js';
import { CuentaAtras } from '../CuentaAtras.js';
import { EscenaCrear, FormularioCrear, useCrearPeleon } from '../CrearPeleon.js';
import { EnlaceRecuperacion } from '../EnlaceRecuperacion.js';
import { HeroPortada } from '../HeroPortada.js';
import { Llegada } from '../Llegada.js';
import { Modal } from '../Modal.js';
import { describeSkill } from '../skillText.js';
import { porGuardar, quitarPendiente } from '../enlacesPendientes.js';
import { ataquesDesde } from '../recibidas.js';
import { PortadaDiaria } from '../PortadaDiaria.js';
import { peleonDeHoy } from '../portada.js';
import { TarjetaPeleon } from '../TarjetaPeleon.js';
import {
  cuantosSeVen,
  filtrarPeleones,
  guardarOrden,
  leerOrden,
  MINIMO_PARA_ORDENAR,
  type Eleccion,
  type Orden,
  ORDENES,
  ordenarPeleones,
  sentido,
} from '../ordenPeleones.js';

/**
 * Lo primero que se ve al crear: el peleon en grande y el siguiente paso. Antes
 * aparecia pequeno al fondo de la lista y el formulario seguia arriba, vacio,
 * pidiendo otro.
 */
function RecienCreado({ brute, otro }: { brute: BruteProfile; otro: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  // Foco al titulo: quien usa lector de pantalla oye quien es. Y arriba del
  // todo, porque la tarjeta pasa a ser lo primero de la pagina y en el movil la
  // pantalla se quedaba donde estaba el formulario.
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [brute.slug]);

  // Empieza con una mania y sin arma (createBrute en el motor).
  const mania = brute.skills[0] === undefined ? undefined : getSkill(brute.skills[0]);

  return (
    <div className="recien">
      <Tarjeta>
        <h1 ref={titulo} tabIndex={-1} className="recien-titulo">
          Aquí está {brute.name}
        </h1>
        <div className="ficha-cuerpo">
          <div className="retrato">
            <Fighter
              appearance={brute.appearance}
              slug={brute.slug}
              weapon={armaVisible(brute.weapons)}
              height={170}
            />
          </div>
          <div className="ficha-datos">
            <div className="estadisticas">
              <Estadistica etiqueta="Vida" valor={brute.maxHp} />
              <EstadisticasEnCombate brute={brute} />
            </div>
            {mania !== undefined && (
              <p className="recien-inicial">
                Sale a la calle a puño limpio y con una maña: <strong>{mania.name}</strong>.{' '}
                <span className="apagado">{describeSkill(mania)}</span>
              </p>
            )}
            <div className="fila recien-acciones">
              <BuscarPelea slug={brute.slug} quedan={brute.fightsLeftToday} />
              <Boton onClick={otro}>Crear otro</Boton>
              <Link to={`/b/${brute.slug}`} className="apagado">
                Ver su ficha
              </Link>
            </div>
          </div>
        </div>
      </Tarjeta>
    </div>
  );
}

/**
 * Buscar y ordenar, en una linea por encima de la lista. Discreta a proposito:
 * lo que importa son las tarjetas, y esto solo esta para llegar antes a una.
 */
function ControlesPeleones({
  buscador,
  texto,
  setTexto,
  eleccion,
  setEleccion,
}: {
  buscador: RefObject<HTMLInputElement | null>;
  texto: string;
  setTexto: (texto: string) => void;
  eleccion: Eleccion;
  setEleccion: (eleccion: Eleccion) => void;
}) {
  const { orden, inversa } = eleccion;
  /*
   * En el movil (menos de 30rem) la busqueda espera recogida en una lupa, para
   * que el orden quepa en la misma fila. Con texto escrito se queda abierta: se
   * ve que esta filtrando. Con mas ancho la lupa no se ensena
   * y esto no cambia nada (lo decide el CSS).
   */
  const [abierta, setAbierta] = useState(false);
  const desplegada = abierta || texto !== '';
  const recienAbierta = useRef(false);
  useEffect(() => {
    if (!abierta || !recienAbierta.current) return;
    recienAbierta.current = false;
    buscador.current?.focus();
  }, [abierta, buscador]);

  return (
    <div className={desplegada ? 'peleones-controles busqueda-abierta' : 'peleones-controles'}>
      <button
        type="button"
        className="campo-discreto peleones-lupa"
        aria-label="Buscar peleón por nombre"
        onClick={() => {
          recienAbierta.current = true;
          setAbierta(true);
        }}
      >
        <svg className="icono-lupa" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="6.75" cy="6.75" r="4.75" />
          <path d="M10.25 10.25 14 14" />
        </svg>
      </button>
      <input
        ref={buscador}
        type="search"
        className="campo-discreto peleones-buscar"
        aria-label="Buscar peleón por nombre"
        placeholder="Buscar…"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        // Solo se recoge vacia: si no, «Ver todos» la cerraria justo cuando le
        // devuelve el foco.
        onBlur={(e) => {
          if (e.target.value === '') setAbierta(false);
        }}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      <div className="peleones-orden">
        {/* Las opciones ya dicen «Por nivel», «Por nombre»: la etiqueta, solo para el lector. */}
        <label>
          <span className="solo-lector">Ordenar por</span>
          <select
            className="campo-discreto selector"
            value={orden}
            // Otro orden empieza en su sentido natural: «Por nivel», de mayor a menor.
            onChange={(e) => setEleccion({ orden: e.target.value as Orden, inversa: false })}
          >
            {ORDENES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.texto}
              </option>
            ))}
          </select>
        </label>
        {/*
         * El sentido escrito en el escritorio; en el movil solo la flecha, y el
         * nombre accesible empieza por el texto visible.
         */}
        <button
          type="button"
          className="campo-discreto peleones-sentido"
          aria-label={`${sentido(eleccion)}. Invertir el orden`}
          onClick={() => setEleccion({ orden, inversa: !inversa })}
        >
          <svg
            className={inversa ? 'flecha-sentido invertida' : 'flecha-sentido'}
            viewBox="0 0 12 12"
            aria-hidden="true"
          >
            <path d="M6 1.5v9M2.5 7 6 10.5 9.5 7" />
          </svg>
          <span className="peleones-sentido-texto">{sentido(eleccion)}</span>
        </button>
      </div>
    </div>
  );
}

export function MisPeleones({
  brutes,
  principal,
  sinTitulo = false,
}: {
  brutes: BruteProfile[];
  principal: boolean;
  /** En /mis-peleones el titulo ya es el de la pagina. */
  sinTitulo?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const [eleccion, setEleccion] = useState<Eleccion>(() => leerOrden());
  const buscador = useRef<HTMLInputElement>(null);
  // Solo en su pagina y con lista larga: con pocos, estorba.
  const conControles = principal && brutes.length >= MINIMO_PARA_ORDENAR;
  const visibles = conControles
    ? ordenarPeleones(filtrarPeleones(brutes, texto), eleccion.orden, eleccion.inversa)
    : brutes;
  const buscando = conControles && texto.trim() !== '';
  // Con muchos, los primeros en el orden elegido y el resto por tandas: si no, la
  // lista no se acababa nunca. Buscando se ven todos los que coinciden.
  const [tanda, setTanda] = useState(0);
  const total = visibles.length;
  const mostrados = buscando ? visibles : visibles.slice(0, cuantosSeVen(total, tanda));
  const porVer = cuantosSeVen(total, tanda + 1) - mostrados.length;
  // Al pedir mas, el foco pasa al primero de los que aparecen: el boton baja o se va.
  const lista = useRef<HTMLDivElement>(null);
  const primeroNuevo = useRef(0);
  useEffect(() => {
    if (tanda === 0) return;
    lista.current?.children[primeroNuevo.current]
      ?.querySelector<HTMLElement>('.enlace-ficha')
      ?.focus();
  }, [tanda]);

  return (
    <section
      className={sinTitulo ? 'mis-peleones' : 'mis-peleones portada-seccion'}
      {...(sinTitulo
        ? { 'aria-label': 'Mis peleones' }
        : { 'aria-labelledby': 'mis-peleones-titulo' })}
    >
      {!sinTitulo && <h2 id="mis-peleones-titulo">Mis peleones</h2>}
      {conControles && (
        <ControlesPeleones
          buscador={buscador}
          texto={texto}
          setTexto={setTexto}
          eleccion={eleccion}
          setEleccion={(nueva) => {
            setEleccion(nueva);
            guardarOrden(nueva);
          }}
        />
      )}
      {/* Al filtrar, el lector de pantalla oye cuantos quedan. */}
      <p className="solo-lector" aria-live="polite">
        {buscando &&
          (visibles.length === 0
            ? 'Ningún peleón se llama así'
            : visibles.length === 1
              ? 'Un peleón'
              : `${visibles.length} peleones`)}
      </p>
      {visibles.length > 0 ? (
        <>
          <div className="lista-peleones" ref={lista}>
            {mostrados.map((brute) => (
              <TarjetaPeleon key={brute.slug} brute={brute} />
            ))}
          </div>
          {porVer > 0 && (
            <p className="peleones-mas">
              <Boton
                onClick={() => {
                  primeroNuevo.current = mostrados.length;
                  setTanda(tanda + 1);
                }}
              >
                Ver {porVer} más
              </Boton>
            </p>
          )}
        </>
      ) : (
        <p className="apagado peleones-vacio">
          Ninguno se llama así.{' '}
          {/* El boton desaparece al pulsarlo: el foco vuelve a la busqueda, no al vacio. */}
          <button
            type="button"
            className="boton-texto"
            onClick={() => {
              setTexto('');
              buscador.current?.focus();
            }}
          >
            Ver todos
          </button>
        </p>
      )}
    </section>
  );
}

/** El peleon que el combate deja en el estado al navegar aqui, si lo hay. */
function creadoEnOtraPantalla(estado: unknown): BruteProfile | null {
  if (typeof estado !== 'object' || estado === null || !('creado' in estado)) return null;
  return (estado as { creado: BruteProfile }).creado;
}

/**
 * Que pasa con el enlace de reclutamiento. El servidor ignora sin decir nada un
 * maestro que no existe, que es un bot o que es tuyo, asi que la promesa de "se
 * lleva una pelea mas" solo se hace cuando de verdad se cumple.
 */
type Recluta =
  | { tipo: 'ninguno' }
  | { tipo: 'cargando' }
  | { tipo: 'valido'; maestro: BruteProfile }
  | { tipo: 'aviso'; texto: string };

function recluta(
  masterSlug: string | undefined,
  maestro: { data?: BruteProfile; isPending: boolean; error: Error | null },
  propios: string[],
): Recluta {
  if (masterSlug === undefined) return { tipo: 'ninguno' };
  if (maestro.isPending) return { tipo: 'cargando' };
  if (maestro.data === undefined) {
    const noExiste = maestro.error instanceof ApiError && maestro.error.status === 404;
    return {
      tipo: 'aviso',
      texto: noExiste
        ? 'Ese enlace no lleva a nadie, pero puedes crear tu peleón igual.'
        : 'No se ha podido comprobar quién te recluta. Puedes crear tu peleón igual.',
    };
  }
  if (propios.includes(maestro.data.slug)) {
    return {
      tipo: 'aviso',
      texto: `Este es el enlace de ${maestro.data.name}: mándaselo a otros. Con tus propios peleones no cuenta.`,
    };
  }
  if (maestro.data.isBot) {
    return {
      tipo: 'aviso',
      texto: `${maestro.data.name} es ${segun(maestro.data.appearance.gender, 'un peleón', 'una peleona')} de la casa y no recluta, pero puedes crear el tuyo igual.`,
    };
  }
  return { tipo: 'valido', maestro: maestro.data };
}

export function Home() {
  // Si se llega por un enlace de invitacion, el maestro viene en la ruta.
  const { slug: masterSlug } = useParams();
  const maestro = useQuery({
    queryKey: ['brute', masterSlug],
    queryFn: () => api.brute(masterSlug ?? ''),
    enabled: masterSlug !== undefined,
  });

  const me = useMe();
  // Se leen al montar: si se fue a pelear sin guardarlo, al volver sigue ahi.
  const pendientes = usePendientes();
  // Recien creado desde otra pantalla (el combate): llega en el estado de la
  // navegacion, y se ensena igual que si se hubiera creado aqui.
  const location = useLocation();
  const [creado, setCreado] = useState<BruteProfile | null>(() =>
    creadoEnOtraPantalla(location.state),
  );
  // Quien ya juega crea otro en un modal; quien llega, en la pagina.
  const [creando, setCreando] = useState(false);
  // El creado en el modal se presenta cuando este se ha ido: antes, su titulo no toma el foco.
  const porPresentar = useRef<typeof creado>(null);
  const nuevo = useCrearPeleon(masterSlug, (brute) => {
    if (!creando) {
      setCreado(brute);
      return;
    }
    porPresentar.current = brute;
    setCreando(false);
  });

  const misPeleones = me.data?.brutes ?? [];
  const reclutamiento = recluta(
    masterSlug,
    maestro,
    misPeleones.map((b) => b.slug),
  );
  // Quien ya tiene peleones y no viene por un enlace de otro, viene a jugar.
  const veterano = misPeleones.length > 0 && reclutamiento.tipo === 'ninguno';
  // Lo de hoy: las tablas, el cierre, las cifras y las peleas que ver. Solo para quien ya juega.
  const hoy = useQuery({ queryKey: ['hoy'], queryFn: api.hoy, enabled: veterano });
  const rankings = useQuery({ queryKey: ['rankings'], queryFn: api.rankings, enabled: veterano });
  // Quien ataco a los mios. A la vez que `me`, sin esperar a saber que portada toca: la
  // seccion va la primera y al llegar tarde empujaria la pagina. Sin refrescar al volver
  // a la pestana: ya estan vistas y las de otro dia se irian a media lectura.
  const ataques = useQuery({
    queryKey: ['avisos', 'portada'],
    queryFn: () => api.avisoPeleasDeHoy(ataquesDesde()),
    enabled: masterSlug === undefined,
    refetchOnWindowFocus: false,
  });
  // Como les fue ayer a los mios: va encima, asi que tambien se pide a la vez que `me`.
  const competenciaAyer = useQuery({
    queryKey: ['avisos', 'competencia'],
    queryFn: api.avisoCompetencia,
    enabled: masterSlug === undefined,
    refetchOnWindowFocus: false,
  });

  const aviso =
    reclutamiento.tipo === 'cargando'
      ? 'Buscando a quien te recluta…'
      : reclutamiento.tipo === 'aviso'
        ? reclutamiento.texto
        : null;
  const crearOtro = <Boton onClick={() => setCreando(true)}>Crear otro</Boton>;

  const enlaces = porGuardar(pendientes, me.data).map((enlace) => (
    <EnlaceRecuperacion
      key={enlace.slug}
      enlace={enlace}
      onGuardado={() => quitarPendiente(enlace.slug)}
    />
  ));

  // Hasta saber si tiene peleones no se decide que portada toca: si no,
  // quien vuelve veria un instante la de bienvenida.
  if (me.isPending) {
    return (
      <Pagina esperando sinEnlaces sinAvisos>
        <Esqueleto forma="lista" />
      </Pagina>
    );
  }

  const modalCrear = (
    <Modal
      abierto={creando}
      alCerrar={() => {
        setCreando(false);
        if (porPresentar.current !== null) setCreado(porPresentar.current);
        porPresentar.current = null;
      }}
      titulo={segun(nuevo.gender ?? undefined, 'Otro peleón', 'Otra peleona')}
      foco="campo"
    >
      <EscenaCrear nuevo={nuevo} />
      <FormularioCrear nuevo={nuevo} />
    </Modal>
  );

  // Quien llega: el hero con la pelea y el formulario, y debajo de que va esto.
  if (creado === null && !veterano) {
    const maestroValido = reclutamiento.tipo === 'valido' ? reclutamiento.maestro : undefined;
    // Sin peleones ni cuenta no hay a donde ir aun: solo «Entrar», y los enlaces en el pie.
    const nuevoAqui = me.data?.brutes.length === 0 && me.data.account === null;
    return (
      <Pagina ancha llegada bienvenida={nuevoAqui}>
        <HeroPortada
          // Si te recluta alguien, el cartel habla de el: es por quien has venido.
          titulo={
            maestroValido === undefined
              ? 'Pon un nombre y tendrás un peleón.'
              : `Te recluta ${maestroValido.name}`
          }
          bajada={
            maestroValido === undefined
              ? 'Lo demás lo deciden él y la mala suerte.'
              : `Crea tu peleón y ${maestroValido.name} se lleva una pelea diaria más. Tú empiezas igual que todos: eso no te quita nada.`
          }
          aviso={aviso}
          nuevo={nuevo}
          maestro={maestroValido}
          cargando={reclutamiento.tipo === 'cargando'}
        />
        {/* Tiene enlaces por guardar o peleones, pero viene por el enlace de otro. */}
        {(enlaces.length > 0 || misPeleones.length > 0) && (
          <div className="llegada-bloque">
            {enlaces}
            {misPeleones.length > 0 && <MisPeleones brutes={misPeleones} principal={false} />}
          </div>
        )}
        <Llegada
          conRanking={maestroValido === undefined}
          alCrear={() => {
            const campo = document.querySelector<HTMLInputElement>('.hero-cartel input');
            campo?.scrollIntoView({ block: 'center' });
            campo?.focus({ preventScroll: true });
          }}
        />
      </Pagina>
    );
  }

  // Quien ya juega. Recien creado, la tarjeta del nuevo manda.
  const cabecera =
    creado !== null
      ? undefined
      : {
          titulo: 'Las peleas de hoy',
          // Sin la tabla no hay cierre que contar.
          ...(hoy.isError && hoy.data === undefined
            ? {}
            : { extra: <CuentaAtras hasta={hoy.data?.cierraA} /> }),
        };

  return (
    <Pagina cabecera={cabecera} avisoDentro={creado === null}>
      {/* Antes que la tarjeta del recien creado: al cerrarse devuelve el foco al boton
          que lo abrio, y despues la tarjeta se lo lleva a su titulo. */}
      {modalCrear}
      {creado !== null ? (
        <>
          <RecienCreado brute={creado} otro={() => setCreando(true)} />
          {enlaces}
        </>
      ) : (
        <>
          <PortadaDiaria
            brutes={misPeleones}
            dias={me.data?.dias ?? { seguidos: 0, mejor: 0, jugoHoy: false }}
            hoy={hoy.data}
            rankings={rankings.data}
            aviso={ataques.data}
            competenciaAyer={competenciaAyer.data}
            avisoListo={!ataques.isPending}
            error={rankings.isError}
            reintentar={() => void rankings.refetch()}
            crearOtro={crearOtro}
          />
          {/* Con varios, la lista y «Crear otro» estan en «Mis peleones». Sin peleas, ya lo
              ofrece «Mañana, más». */}
          {misPeleones.length === 1 && peleonDeHoy(misPeleones)?.tipo !== 'esperar' && (
            <section className="portada-seccion" aria-labelledby="otro-peleon-titulo">
              <div className="titulo-con-accion">
                <h2 id="otro-peleon-titulo">¿Otro peleón?</h2>
                {crearOtro}
              </div>
              <p className="apagado">Cada uno tiene sus propias peleas al día.</p>
            </section>
          )}
          {enlaces}
        </>
      )}
    </Pagina>
  );
}
