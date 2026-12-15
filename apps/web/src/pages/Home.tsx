import { AvisarPeleas } from '../AvisarPeleas.js';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router';
import { createBrute, getSkill } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import { api, ApiError } from '../api.js';
import {
  Boton,
  BuscarPelea,
  Estadistica,
  EstadisticasEnCombate,
  Letrero,
  Pagina,
  record,
  Tarjeta,
} from '../ui.js';
import { armaVisible, Fighter } from '../art/Fighter.js';
import { Cuenta } from '../Cuenta.js';
import { useMe, usePendientes } from '../hooks.js';
import { segun } from '../genero.js';
import { FormularioNombre, useCrearPeleon } from '../CrearPeleon.js';
import { EnlaceRecuperacion } from '../EnlaceRecuperacion.js';
import { Escenario } from '../Escenario.js';
import { Ventana } from '../Ventana.js';
import { describeSkill } from '../skillText.js';
import { quitarPendiente } from '../enlacesPendientes.js';
import { PortadaDiaria } from '../PortadaDiaria.js';
import {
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
import { Esqueleto } from '../Esqueleto.js';

/*
 * Dos peleones de muestra, sacados del motor igual que cualquier otro: la cara
 * sale del nombre. Elegidos porque los dos empiezan con arma y se distinguen
 * bien. No existen en la base; si alguien crea uno con ese nombre y ese sexo, sera este.
 * Una luchadora y un hombre: la portada ya dice que se puede elegir.
 */
const MUESTRA = [createBrute('Rosca la Brava', 'female'), createBrute('Matías Puñetas', 'male')];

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
 * Un peleon propio en la portada, con lo que puede hacer hoy. Quien vuelve cada
 * dia viene a esto: antes tenia que entrar en cada ficha para saber si le
 * quedaban peleas.
 */
function TarjetaPeleon({ brute }: { brute: BruteProfile }) {
  const quedan = brute.fightsLeftToday;
  return (
    <div className="tarjeta tarjeta-peleon">
      <Link to={`/b/${brute.slug}`} className="ficha-mini enlace-ficha">
        <Fighter
          appearance={brute.appearance}
          slug={brute.slug}
          weapon={armaVisible(brute.weapons)}
          height={92}
        />
        <div>
          <strong className="enlace-ficha-nombre">{brute.name}</strong>
          <div className="apagado">
            Nivel {brute.level}
            {/* En el movil no cabe en la fila: el record sigue en la ficha. */}
            <span className="peleon-largo"> · {record(brute.wins, brute.losses)}</span>
          </div>
        </div>
      </Link>
      {/* Dos enlaces hermanos, no uno dentro de otro: no se pueden anidar. En el
          movil, la accion y el texto van bajo el nombre, cada uno en su fila (styles.css). */}
      <div className="peleon-estado">
        {brute.pendingLevelUp ? (
          <>
            <span className="peleon-accion">
              <Link to={`/b/${brute.slug}/level-up`} className="boton principal">
                Elegir mejora
              </Link>
            </span>
            {/* En el movil lo dice el boton: sobra. */}
            <span className="peleon-quedan peleon-largo aviso">Mejora pendiente</span>
          </>
        ) : quedan > 0 ? (
          <>
            {/* Como en la ficha: el boton primero y lo que le queda, debajo y aparte. */}
            <span className="peleon-accion">
              <BuscarPelea slug={brute.slug} quedan={quedan} />
            </span>
            <span className="peleon-quedan">
              {/* Espacio duro: «Quedan» y la cifra no se separan. */}
              {quedan === 1 ? `Queda${NBSP}1` : `Quedan${NBSP}${quedan}`}
              <span className="peleon-oculta">{quedan === 1 ? ' pelea' : ' peleas'}</span> hoy
            </span>
          </>
        ) : (
          <>
            <span className="peleon-quedan apagado">
              <span className="peleon-largo">Por hoy se acabó. </span>Vuelven en{' '}
              <span className="peleon-cuenta">
                <Cuenta hasta={brute.nextResetAt} />.
              </span>
            </span>
            <span className="peleon-accion">
              <AvisarPeleas modo="boton" />
            </span>
          </>
        )}
      </div>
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

/** Espacio duro, escrito con su codigo: a la vista no se distingue de uno normal. */
const NBSP = String.fromCharCode(0xa0);

/** Cuantos peleones se ven en «Mis peleones» antes de «Ver los N». */
const PRIMEROS = 10;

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
  // Solo en la portada de quien ya juega y con lista larga: con pocos, estorba.
  const conControles = principal && brutes.length >= MINIMO_PARA_ORDENAR;
  const visibles = conControles
    ? ordenarPeleones(filtrarPeleones(brutes, texto), eleccion.orden, eleccion.inversa)
    : brutes;
  const buscando = conControles && texto.trim() !== '';
  // Con muchos, los primeros en el orden elegido y el resto a un toque: si no, la
  // lista no se acababa nunca. Buscando se ven todos los que coinciden.
  const [todos, setTodos] = useState(false);
  const cortada = !todos && !buscando && visibles.length > PRIMEROS;
  const mostrados = cortada ? visibles.slice(0, PRIMEROS) : visibles;
  // Al desplegar, el foco pasa al primero de los que aparecen: el boton se va.
  const lista = useRef<HTMLDivElement>(null);
  const recienDesplegada = useRef(false);
  useEffect(() => {
    if (!todos || !recienDesplegada.current) return;
    recienDesplegada.current = false;
    lista.current
      ?.querySelector<HTMLElement>(`:scope > :nth-child(${PRIMEROS + 1}) .enlace-ficha`)
      ?.focus();
  }, [todos]);

  return (
    // El id es el destino de «Ver todos mis peleones», en la tarjeta de «A pelear».
    <section
      id="mis-peleones"
      className={sinTitulo ? 'mis-peleones' : 'mis-peleones portada-seccion'}
      {...(sinTitulo
        ? { 'aria-label': 'Mis peleones' }
        : { 'aria-labelledby': 'mis-peleones-titulo' })}
    >
      {!sinTitulo && <Letrero id="mis-peleones-titulo">Mis peleones</Letrero>}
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
          {cortada && (
            <p className="peleones-mas">
              <Boton
                onClick={() => {
                  recienDesplegada.current = true;
                  setTodos(true);
                }}
              >
                Ver los {visibles.length}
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
  const { name, setName, gender, setGender, ayuda, create } = useCrearPeleon(masterSlug, (brute) =>
    setCreado(brute),
  );

  const misPeleones = me.data?.brutes ?? [];
  const reclutamiento = recluta(
    masterSlug,
    maestro,
    misPeleones.map((b) => b.slug),
  );
  // Si te recluta alguien, en el escenario esta el: dice mas que dos de muestra.
  const escena = reclutamiento.tipo === 'valido' ? [reclutamiento.maestro] : MUESTRA;
  // Quien ya tiene peleones y no viene por un enlace de otro, viene a jugar.
  const veterano = misPeleones.length > 0 && reclutamiento.tipo === 'ninguno';
  // Lo de hoy: la tabla del dia, el cierre y las peleas que ver. Solo para quien ya juega.
  const hoy = useQuery({ queryKey: ['hoy'], queryFn: api.hoy, enabled: veterano });

  const aviso =
    reclutamiento.tipo === 'cargando'
      ? 'Buscando a quien te recluta…'
      : reclutamiento.tipo === 'aviso'
        ? reclutamiento.texto
        : null;
  const formulario = (titulo: string) => (
    <FormularioNombre
      titulo={titulo}
      name={name}
      setName={setName}
      gender={gender}
      setGender={setGender}
      ayuda={ayuda}
      create={create}
      aviso={aviso}
    />
  );

  const enlaces = pendientes.map((enlace) => (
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
      <Pagina>
        <Esqueleto forma="portada" />
      </Pagina>
    );
  }

  // Quien llega por primera vez ve el cartel grande con la escena; quien ya
  // juega, el de sus peleones. Recien creado, la tarjeta del nuevo manda.
  const cabecera =
    creado !== null
      ? undefined
      : veterano
        ? {
            titulo: 'Hoy en la calle',
            // La cifra del dia, grande y en oro: es lo que dice que la calle esta viva.
            bajada: (
              <>
                {hoy.data === undefined || hoy.data.participantes === 0 ? (
                  'La tabla de hoy está en blanco. El primero que gane, manda.'
                ) : (
                  <>
                    Hoy {hoy.data.participantes === 1 ? 'ha' : 'han'} peleado{' '}
                    <strong className="cabecera-cifra">{hoy.data.participantes}</strong>{' '}
                    {hoy.data.participantes === 1 ? 'peleón' : 'peleones'}.
                  </>
                )}
                <span className="cabecera-nota">
                  Gana más que nadie antes de medianoche y quedas en la tabla.
                </span>
              </>
            ),
          }
        : {
            // Si te recluta alguien, la cabecera habla de el: es por quien has venido.
            titulo:
              reclutamiento.tipo === 'valido'
                ? `Te recluta ${reclutamiento.maestro.name}`
                : 'Pon un nombre y tendrás un peleón.',
            bajada: (
              <>
                {reclutamiento.tipo === 'valido'
                  ? `Crea tu peleón y ${reclutamiento.maestro.name} se lleva una pelea diaria más. Tú empiezas igual que todos: eso no te quita nada.`
                  : 'Lo demás lo deciden él y la mala suerte.'}
                <span className="cabecera-nota">
                  Cada día, unas cuantas peleas. Cada nivel, una mejora a elegir entre dos.
                </span>
              </>
            ),
            // Decorativa: el nombre ya va en el texto, o son de muestra.
            extra: (
              <Ventana className="portada-ventana">
                <Escenario
                  className="portada-escena"
                  figuras={escena.map((brute) => ({
                    appearance: brute.appearance,
                    slug: brute.slug,
                    weapon: armaVisible(brute.weapons),
                    nombre: brute.name,
                  }))}
                />
              </Ventana>
            ),
          };

  return (
    <Pagina cabecera={cabecera}>
      {creado !== null ? (
        <>
          <RecienCreado
            brute={creado}
            otro={() => {
              create.reset();
              setCreado(null);
            }}
          />
          {enlaces}
        </>
      ) : veterano ? (
        <>
          <PortadaDiaria
            brutes={misPeleones}
            dias={me.data?.dias ?? { seguidos: 0, mejor: 0, jugoHoy: false }}
            hoy={hoy.data}
            error={hoy.isError}
            reintentar={() => void hoy.refetch()}
          />
          {/* Con uno solo, el boton de arriba ya lo ensena: la lista lo repetiria. */}
          {misPeleones.length > 1 && <MisPeleones brutes={misPeleones} principal />}
          {enlaces}
          <div className="portada-seccion">
            {formulario(segun(gender ?? undefined, 'Otro peleón', 'Otra peleona'))}
          </div>
        </>
      ) : (
        <>
          <div className="portada-form">
            {formulario(segun(gender ?? undefined, 'Nuevo peleón', 'Nueva peleona'))}
          </div>
          {enlaces}
          {/* Tiene peleones pero viene por el enlace de otro: abajo, por si acaso. */}
          {misPeleones.length > 0 && <MisPeleones brutes={misPeleones} principal={false} />}
        </>
      )}

      {/* Los enlaces del pie (glosario, condiciones) van ya en el pie de cada pagina. */}
      <p className="apagado portada-pie">
        Juego inspirado en los combates automáticos por turnos. Todo el contenido es original.
      </p>
    </Pagina>
  );
}
