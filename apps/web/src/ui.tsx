/**
 * Componentes base (ARTE-Y-TOKENS.md §2.4). Existen para que las pantallas
 * dejen de resolver cada hueco con un `style={{}}` suelto: todo lo visual sale
 * de los tokens y de aqui.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Link, NavLink, useLocation, type Location } from 'react-router';
import { aguanteEnCombate } from '@camorra/engine';
import { useCuenta, useMe, usePendientes } from './hooks.js';
import { candadoActivo } from './enlacesPendientes.js';
import { Opinar } from './Opinar.js';
import { IconoMenu } from './iconos.js';
import { estrenarVista, hayNovedad, leerVista } from './novedadesVista.js';
import { NovedadesAlEntrar } from './NovedadesAlEntrar.js';
import { hayLuces, marcarSaludo } from './navidad.js';
import { AvisoPeleasModal, avisoPeleasTerminado } from './AvisoPeleasModal.js';
import { PistaToque } from './PistaToque.js';
import { resincronizarPush } from './push.js';
import { useMovil } from './useCarrusel.js';

/** Hay novedad sin leer. En /novedades no: verla la apaga, y no debe parpadear. En la primera visita, tampoco. */
function useNovedadSinLeer(): boolean {
  const { pathname } = useLocation();
  // La primera visita deja la marca: asi el proximo cambio si le llega como novedad.
  useEffect(() => {
    // Y el saludo de Navidad por visto: es para quien ya jugaba.
    if (leerVista() === null) marcarSaludo();
    estrenarVista();
  }, []);
  return pathname !== '/novedades' && hayNovedad(leerVista());
}

/** El punto de novedades: en oro, pegado a lo que lo lleva, con su texto para el lector. */
export function PuntoNovedad({ texto = 'sin leer' }: { texto?: string }) {
  return (
    <>
      <span className="punto-novedad" aria-hidden="true" />
      <span className="solo-lector"> ({texto})</span>
    </>
  );
}

/**
 * El atajo a lo tuyo, primero de la navegacion: el bucle diario empieza en la
 * ficha, y antes solo se llegaba por la marca, que no lo decia. Al que no tiene
 * peleon le invita a hacerse uno; mientras /me carga no se pinta nada.
 */
function EnlaceTuyo() {
  const me = useMe();
  const brutes = me.data?.brutes;
  if (brutes === undefined) return null;
  const [unico] = brutes;
  if (brutes.length === 1 && unico !== undefined)
    return (
      <NavLink to={`/b/${unico.slug}`}>
        <span className="barra-nombre">{unico.name}</span>
      </NavLink>
    );
  return (
    <NavLink to="/" end>
      {brutes.length === 0 ? 'Haz el tuyo' : 'La calle'}
    </NavLink>
  );
}

/** La lista de los tuyos y tus reclutados. Sin peleones no hay nada que ver alli. */
function EnlaceMisPeleones() {
  const me = useMe();
  if (me.data === undefined || me.data.brutes.length === 0) return null;
  return <NavLink to="/mis-peleones">Mis peleones</NavLink>;
}

/** «Entrar» sin cuenta y «Cuenta» con ella. Nada mientras /me carga. */
function EnlaceCuenta() {
  const { cuenta, sabido } = useCuenta();
  if (!sabido) return null;
  return <NavLink to="/cuenta">{cuenta === null ? 'Entrar' : 'Cuenta'}</NavLink>;
}

/**
 * La vuelta a la portada, con un solo nombre: «La calle» si tienes peleones (la
 * portada abre con lo de hoy) y «Portada» si no. Antes el visitante leia «Mis peleones»
 * sin tener ninguno, y la misma vuelta se llamaba de tres formas.
 */
export function useVolverAPortada(): { a: string; texto: string } {
  const me = useMe();
  const tiene = (me.data?.brutes.length ?? 0) > 0;
  return { a: '/', texto: tiene ? 'La calle' : 'Portada' };
}

/** Las opciones se abren encima de esta pagina, sin cambiarla (main.tsx). */
function EnlaceOpciones() {
  const aqui = useLocation();
  return (
    <Link to="/opciones" state={{ fondo: aqui } satisfies ConFondo}>
      Opciones
    </Link>
  );
}

/** Lo que se abre y se cierra en la barra: con Esc, al tocar o llevar el foco fuera y al cambiar de pagina. */
function useDesplegable<T extends HTMLElement>() {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const caja = useRef<T>(null);
  const { pathname } = useLocation();

  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const alTeclado = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };
    const alSalir = (e: Event) => {
      if (!(e.target instanceof Node) || caja.current?.contains(e.target) !== true)
        setAbierto(false);
    };
    document.addEventListener('keydown', alTeclado);
    document.addEventListener('pointerdown', alSalir);
    document.addEventListener('focusin', alSalir);
    return () => {
      document.removeEventListener('keydown', alTeclado);
      document.removeEventListener('pointerdown', alSalir);
      document.removeEventListener('focusin', alSalir);
    };
  }, [abierto]);

  /**
   * Al elegir un enlace se cierra. El foco va al boton por si lo que se abre va encima
   * (/opciones) y la pagina sigue.
   */
  const alElegir = (e: MouseEvent): void => {
    if (!abierto || !(e.target instanceof Element) || e.target.closest('a') === null) return;
    setAbierto(false);
    boton.current?.focus();
  };

  return { abierto, alternar: () => setAbierto((a) => !a), alElegir, boton, caja };
}

/**
 * Lo de menos prioridad, al final. En escritorio cuelga de «Más»; en el movil el
 * boton no sale (lo decide el CSS) y los enlaces van al fondo del menu, a la vista.
 */
function Mas({ novedad }: { novedad: boolean }) {
  const { abierto, alternar, alElegir, boton, caja } = useDesplegable<HTMLLIElement>();
  const idLista = useId();
  const { pathname } = useLocation();
  const aqui = /^\/(2v2|como-se-juega|glosario|novedades)(\/|$)/.test(pathname);

  return (
    <li ref={caja} className="barra-mas">
      <button
        ref={boton}
        type="button"
        className={aqui ? 'boton-mas actual' : 'boton-mas'}
        aria-expanded={abierto}
        aria-controls={idLista}
        onClick={alternar}
      >
        Más
        <svg className="flecha-mas" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
        {novedad && !abierto && <PuntoNovedad />}
      </button>
      <ul
        id={idLista}
        className={abierto ? 'mas-enlaces abierto' : 'mas-enlaces'}
        onClick={alElegir}
      >
        <li>
          <NavLink to="/2v2">2v2</NavLink>
        </li>
        <li>
          <NavLink to="/como-se-juega">Cómo se juega</NavLink>
        </li>
        <li>
          <NavLink to="/glosario">Glosario</NavLink>
        </li>
        <li>
          <NavLink to="/novedades">
            Novedades
            {novedad && <PuntoNovedad />}
          </NavLink>
        </li>
        <li>
          <EnlaceOpciones />
        </li>
      </ul>
    </li>
  );
}

/**
 * La navegacion. En escritorio va en linea; en el movil se pliega tras «Menú»
 * en un cartel que cuelga de la barra, porque con Torneos y Ranked no cabe junto a
 * la marca.
 *
 * Torneos y Ranked entran aqui, junto a Competencia, cuando existan.
 */
function Navegacion({ novedad }: { novedad: boolean }) {
  const { abierto, alternar, alElegir, boton, caja } = useDesplegable<HTMLElement>();
  const idLista = useId();

  return (
    <nav ref={caja} className="barra-nav" aria-label="Principal">
      <button
        ref={boton}
        type="button"
        className="boton-menu"
        aria-expanded={abierto}
        aria-controls={idLista}
        onClick={alternar}
      >
        <IconoMenu />
        <span className="solo-lector">Menú</span>
        {novedad && !abierto && <PuntoNovedad />}
      </button>
      <ul
        id={idLista}
        className={abierto ? 'barra-enlaces abierto' : 'barra-enlaces'}
        onClick={alElegir}
      >
        <li>
          <EnlaceTuyo />
        </li>
        <li>
          <EnlaceMisPeleones />
        </li>
        <li>
          {/* NavLink marca la pagina actual con aria-current="page". */}
          <NavLink to="/competencia">Competencia</NavLink>
        </li>
        <li>
          <NavLink to="/ranking">Ranking</NavLink>
        </li>
        <li>
          <EnlaceCuenta />
        </li>
        <Mas novedad={novedad} />
      </ul>
    </nav>
  );
}

/**
 * El cartel de la pantalla: una franja de madera a todo lo ancho, con el titulo
 * en oro a tamano de cartel. Es el recurso mas fuerte que ya tenia el juego (la
 * barra superior, los rotulos del combate) puesto donde se abre cada pantalla;
 * antes los titulos iban sueltos sobre el papel y todo pesaba lo mismo.
 */
export interface Cabecera {
  titulo: ReactNode;
  /** Junto al titulo pero fuera del h1: un boton de ayuda. */
  junto?: ReactNode;
  /** Una frase debajo, en papel. */
  bajada?: ReactNode;
  /** Lo que va al lado o debajo del titulo: el escenario de la portada, cifras... */
  extra?: ReactNode;
  /** Cartel bajo y titulo menor: donde lo importante va debajo (el combate). */
  compacta?: boolean;
}

/**
 * Donde estaba el foco cuando una pagina de espera dio paso a la de verdad. Si son dos
 * arboles distintos, sin esto caia a <body> y el teclado volvia al principio.
 */
let focoTrasEspera: string | null = null;

function apuntarFoco(): void {
  const activo = document.activeElement;
  if (activo === null || activo === document.body) return;
  const href = activo instanceof HTMLAnchorElement ? activo.getAttribute('href') : null;
  focoTrasEspera = href === null ? '#contenido' : `a[href="${CSS.escape(href)}"]`;
}

function devolverFoco(): void {
  const selector = focoTrasEspera;
  focoTrasEspera = null;
  if (selector === null || document.activeElement !== document.body) return;
  const destino =
    document.querySelector<HTMLElement>(selector) ?? document.getElementById('contenido');
  destino?.focus();
}

/**
 * El titulo de lo que se abre encima de la pagina sin cambiarla (la arena, main.tsx), o
 * `null`. Con algo encima, la pestana dice eso y los avisos al entrar esperan.
 */
export const Tapada = createContext<string | null>(null);

/**
 * Si casi no se ve la pagina: en el movil la arena solo deja asomar los bordes. Sus escenas se paran, que el navegador las da por visibles. En escritorio se ven detras, y siguen.
 */
export function useTapadaEntera(): boolean {
  const movil = useMovil();
  return useContext(Tapada) !== null && movil;
}

/** El `state` del enlace que abre algo encima: la pagina que se queda debajo. */
export interface ConFondo {
  fondo: Location;
}

/** Barra superior de madera y contenedor. Envuelve cada pantalla. */
export function Pagina({
  children,
  volver,
  ruta,
  cabecera,
  pegada,
  sinAvisos,
  sinOpinar,
  avisoDentro,
  ancha,
  llegada,
  esperando,
  pestana,
  pie,
  portada,
}: {
  children: ReactNode;
  /** Algo discreto de esta pagina que va al final, bajo una raya (denunciar). */
  pie?: ReactNode;
  /** Solo la portada lleva el pie con los enlaces de consulta; el resto llega a ellos por «Más». */
  portada?: boolean;
  /** El titulo de la pestana cuando la pagina pinta su propio h1, sin cabecera. */
  pestana?: string;
  volver?: { a: string; texto: string };
  /**
   * En vez de `volver`, donde esta la pagina, de lo general a lo particular y sin ella
   * misma. Sin flecha: con dos niveles, una flecha promete volver por donde se vino.
   */
  ruta?: { a: string; texto: string }[] | undefined;
  cabecera?: Cabecera;
  /** Sin aire entre el cartel y lo primero: el marcador del combate se le une. */
  pegada?: boolean;
  /** Sin los avisos al entrar (peleas recibidas y novedades): el combate y la propia /novedades. */
  sinAvisos?: boolean;
  /** Sin «Opina» por ahora: el combate, que lo saca al cerrar su final. */
  sinOpinar?: boolean;
  /** La pagina ensena ella las peleas recibidas (la portada): sin su modal, y las novedades no esperan. */
  avisoDentro?: boolean;
  /** Mas ancho que el texto corrido: la ficha, con su escenario al lado de los datos. */
  ancha?: boolean;
  /** La portada de quien llega: <main> a sangre, cada bloque pone su ancho. */
  llegada?: boolean;
  /** Pagina de espera (Esqueleto.tsx): al irse, deja el foco a la siguiente. */
  esperando?: boolean;
}) {
  useLayoutEffect(() => (esperando === true ? apuntarFoco : undefined), [esperando]);
  useEffect(devolverFoco, []);
  // La pestana dice donde estas: con todas en "Camorra", el historial no
  // distinguia un combate de otro.
  const tapada = useContext(Tapada);
  const titulo =
    tapada ?? (typeof cabecera?.titulo === 'string' ? cabecera.titulo : (pestana ?? null));
  const conAvisos = sinAvisos !== true && tapada === null;
  useEffect(() => {
    document.title = titulo === null ? 'Camorra' : `${titulo} · Camorra`;
  }, [titulo]);
  // Una vez por carga: liga el aviso push de este navegador al guardian de ahora.
  useEffect(() => {
    void resincronizarPush();
  }, []);
  const enlaceVolver =
    ruta !== undefined ? (
      <nav aria-label="Ruta">
        <ol className="volver ruta">
          {ruta.map((paso) => (
            <li key={paso.a}>
              <Link to={paso.a}>{paso.texto}</Link>
            </li>
          ))}
        </ol>
      </nav>
    ) : (
      volver !== undefined && (
        <p className="volver">
          <Link to={volver.a}>← {volver.texto}</Link>
        </p>
      )
    );
  // Cerrar el modal marca la novedad como vista: se repinta para apagar el punto.
  const [, repintar] = useReducer((n: number) => n + 1, 0);
  const novedad = useNovedadSinLeer();
  // En fila: primero las peleas recibidas y, cuando ese aviso termina, las novedades.
  const [avisoListo, setAvisoListo] = useState(avisoPeleasTerminado);
  const alTerminarAviso = useCallback(() => setAvisoListo(true), []);
  // Un enlace del aviso que abre algo encima (/opciones) no cambia de pagina: al destaparse,
  // la fila sigue.
  useEffect(() => {
    if (tapada === null && avisoPeleasTerminado()) setAvisoListo(true);
  }, [tapada]);
  return (
    <>
      {/* Sigue montado al terminar, para que el modal se vaya animado; sin aviso no pinta nada. */}
      {conAvisos && avisoDentro !== true && <AvisoPeleasModal alTerminar={alTerminarAviso} />}
      {conAvisos && (avisoListo || avisoDentro === true) && (
        <NovedadesAlEntrar alCerrar={repintar} />
      )}
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="barra-superior">
        <span className="marca-con-sello">
          <Link to="/" className="marca">
            Camorra
          </Link>
          <span className="sello-beta">Beta</span>
        </span>
        <Navegacion novedad={novedad} />
        <Opinar className="opinar-barra" escondido={sinOpinar === true} />
        {hayLuces() && <span className="luces" aria-hidden="true" />}
      </header>
      {/* El salto lleva al titulo: el cartel va fuera de <main> porque cruza la pagina. */}
      <div id="contenido" tabIndex={-1}>
        {cabecera !== undefined && (
          <section
            className={[
              'cabecera',
              cabecera.extra === undefined ? '' : 'con-extra',
              cabecera.compacta === true ? 'compacta' : '',
              ancha === true ? 'ancha' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div className="cabecera-dentro">
              <div className="cabecera-texto">
                {enlaceVolver}
                {cabecera.junto === undefined ? (
                  <h1>{cabecera.titulo}</h1>
                ) : (
                  <div className="cabecera-titulo-fila">
                    <h1>{cabecera.titulo}</h1>
                    {cabecera.junto}
                  </div>
                )}
                {cabecera.bajada !== undefined && (
                  <p className="cabecera-bajada">{cabecera.bajada}</p>
                )}
              </div>
              {cabecera.extra !== undefined && (
                <div className="cabecera-extra">{cabecera.extra}</div>
              )}
            </div>
          </section>
        )}
        <main
          className={
            [
              pegada === true ? 'pegada' : '',
              ancha === true ? 'ancha' : '',
              llegada === true ? 'llegada' : '',
            ]
              .filter(Boolean)
              .join(' ') || undefined
          }
        >
          {cabecera === undefined && enlaceVolver}
          {children}
        </main>
      </div>
      {pie !== undefined && pie !== false && <div className="pie-suelto">{pie}</div>}
      {portada === true && <PiePortada />}
    </>
  );
}

/**
 * El pie de la portada: la madera de la barra de arriba cierra la pagina, con la marca,
 * lo que se consulta en columnas y la letra chica. En las demas paginas no sale: lo
 * mismo esta en la barra y en «Más».
 */
function PiePortada() {
  return (
    <footer className="pie">
      <div className="pie-dentro">
        <div className="pie-marca">
          <span className="marca-con-sello">
            <span className="marca">Camorra</span>
            <span className="sello-beta">Beta</span>
          </span>
          <p>Cada día, unas cuantas peleas. Cada nivel, una mejora a elegir entre dos.</p>
        </div>
        <nav className="pie-columnas" aria-label="Pie">
          <div>
            <h2>Jugar</h2>
            <ul>
              <li>
                <NavLink to="/competencia">Competencia</NavLink>
              </li>
              <li>
                <NavLink to="/ranking">Ranking</NavLink>
              </li>
              <li>
                <NavLink to="/2v2">2v2</NavLink>
              </li>
              <li>
                <NavLink to="/como-se-juega">Cómo se juega</NavLink>
              </li>
              <li>
                <NavLink to="/glosario">Glosario</NavLink>
              </li>
            </ul>
          </div>
          <div>
            <h2>Al día</h2>
            <ul>
              <li>
                <NavLink to="/novedades">Novedades</NavLink>
              </li>
              <li>
                <EnlaceOpciones />
              </li>
            </ul>
          </div>
          <div>
            <h2>La casa</h2>
            <ul>
              <li>
                <NavLink to="/legal">Condiciones y privacidad</NavLink>
              </li>
              <li>
                <a href="mailto:camorra@florescaceres.cl">Escríbenos</a>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <p className="pie-letra-chica">
        © {new Date().getFullYear()} Camorra · Juego en beta: las reglas aún cambian.
      </p>
    </footer>
  );
}

export function Tarjeta({
  children,
  hundida,
  className,
}: {
  children: ReactNode;
  hundida?: boolean;
  className?: string;
}) {
  const clases = ['tarjeta', hundida === true ? 'hundida' : '', className ?? ''].filter(Boolean);
  return <div className={clases.join(' ')}>{children}</div>;
}

interface BotonProps {
  /** -1 en lo que se recorre con flechas, como el carrusel de la arena. */
  tabIndex?: number | undefined;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tipo?: 'principal' | 'secundario';
  type?: 'button' | 'submit';
  /** La burbuja al pasar el raton: por que esta apagado, por ejemplo. */
  title?: string | undefined;
  /** El nombre accesible, si el texto solo no dice de quien es. Empieza por el texto visible. */
  nombre?: string | undefined;
}

export function Boton({
  children,
  onClick,
  disabled,
  tipo = 'secundario',
  type = 'button',
  tabIndex,
  title,
  nombre,
}: BotonProps) {
  return (
    <button
      type={type}
      title={title}
      aria-label={nombre}
      className={tipo === 'principal' ? 'boton principal' : 'boton'}
      onClick={onClick}
      disabled={disabled}
      tabIndex={tabIndex}
    >
      {children}
    </button>
  );
}

/** "1 victoria · 3 derrotas": la abreviatura "1V 3D" no la entendia nadie. */
export function record(wins: number, losses: number): string {
  const v = wins === 1 ? '1 victoria' : `${wins} victorias`;
  const d = losses === 1 ? '1 derrota' : `${losses} derrotas`;
  return `${v} · ${d}`;
}

/** "1 arma", "0 mañas": la cuenta con su nombre, concordando. */
export function cuenta(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Las cuatro estadisticas con su nombre visible, en el orden de la ficha. */
export const ESTADISTICAS = [
  ['Aguante', 'endurance'],
  ['Fuerza', 'strength'],
  ['Reflejos', 'agility'],
  ['Ritmo', 'speed'],
] as const;

type Campo = (typeof ESTADISTICAS)[number][1];

/**
 * La cifra que cuenta en combate: el Aguante, con los bichos ya pagados (igual
 * que la Vida). Las demas, tal cual.
 */
export function cifraEnCombate(
  brute: Record<Campo, number> & { pets: readonly string[] },
  campo: Campo,
): number {
  return campo === 'endurance' ? aguanteEnCombate(brute.endurance, brute.pets) : brute[campo];
}

/**
 * Que hace cada estadistica. `corto` va junto a la cifra donde se decide (la
 * subida de nivel); `largo`, al tocarla en la ficha: cabe en una pista, asi que breve. Las cuentas son las de `simulate.ts`
 * y `maxHpFor`: si cambian alli, hay que cambiarlas aqui.
 */
export const QUE_HACE: Record<(typeof ESTADISTICAS)[number][1], { corto: string; largo: string }> =
  {
    endurance: {
      corto: 'más vida',
      largo:
        'Más vida: cada punto suma 5 al principio, y un poco más mientras más nivel tienes. Los bichos se pagan en Aguante.',
    },
    strength: {
      corto: 'más daño y paras más golpes',
      largo:
        'Más daño en cada golpe. Las armas pesadas sacan más de cada punto; las ligeras, menos. Y si tienes más Fuerza que quien te ataca, a veces paras su golpe en seco.',
    },
    agility: {
      corto: 'esquivas, aciertas y contraatacas más',
      largo:
        'Esquivas más y aciertas más: un 2,5% por cada punto que le sacas al rival. Al esquivar, a veces le devuelves el golpe. Con las arrojadizas, además, pegas más.',
    },
    speed: {
      corto: 'actúas y encadenas más',
      largo:
        'Actúas más a menudo: esperas menos entre una acción y la siguiente. Y encadenas más golpes seguidos, contra el Ritmo del rival: cada punto que le sacas es un 3% más, y cada punto que te saca, un 3% menos.',
    },
  };

/** Etiqueta encima y cifra grande debajo. Con `explica`, tocarla dice que hace. */
export function Estadistica({
  etiqueta,
  valor,
  explica,
}: {
  etiqueta: string;
  valor: number | string;
  explica?: string | undefined;
}) {
  const cifra = (
    <>
      <span className="apagado">{etiqueta}</span> <strong>{valor}</strong>
    </>
  );
  return (
    <div className="estadistica">
      {explica === undefined ? (
        cifra
      ) : (
        <PistaToque texto={explica} describe>
          {cifra}
        </PistaToque>
      )}
    </div>
  );
}

/** Las cifras de la ficha, con el Aguante que cuenta en combate (la Vida ya lo hacia). */
export function EstadisticasEnCombate({
  brute,
  explicadas = false,
}: {
  brute: Record<Campo, number> & { pets: readonly string[] };
  explicadas?: boolean;
}) {
  return ESTADISTICAS.map(([etiqueta, campo]) => (
    <Estadistica
      key={campo}
      etiqueta={etiqueta}
      valor={cifraEnCombate(brute, campo)}
      explica={explicadas ? QUE_HACE[campo].largo : undefined}
    />
  ));
}

/**
 * Una tarjeta entera que se pulsa: rival de la arena, peleon propio, mejora.
 * Las tres pantallas la tenian como `<button className="tarjeta">` con el
 * mismo estilo en linea para desalinear el texto.
 */
export function TarjetaBoton({
  children,
  disabled,
  onClick,
  alPasar,
  seleccionada,
  bloqueada,
  tabIndex,
  etiquetadaPor,
}: {
  children?: ReactNode;
  /** El id de lo que la nombra, si su contenido va fuera (la tarjeta grande de la arena). */
  etiquetadaPor?: string;
  /** -1 en lo que se recorre con flechas, como el carrusel de la arena. */
  tabIndex?: number | undefined;
  disabled?: boolean;
  /**
   * No se puede elegir, pero sigue en el orden del Tab para leer por que
   * (`aria-disabled`): con `disabled` el motivo no se alcanzaba con teclado.
   */
  bloqueada?: boolean;
  onClick: () => void;
  /** Elegida pero sin confirmar (arena, subida de nivel). */
  seleccionada?: boolean;
  /** Avisa cuando el puntero o el foco entran (true) y salen (false). */
  alPasar?: (dentro: boolean) => void;
}) {
  return (
    <button
      className="tarjeta tarjeta-boton"
      tabIndex={tabIndex}
      disabled={disabled}
      aria-disabled={bloqueada || undefined}
      aria-pressed={seleccionada}
      aria-labelledby={etiquetadaPor}
      onClick={bloqueada ? undefined : onClick}
      onPointerEnter={() => alPasar?.(true)}
      onPointerLeave={() => alPasar?.(false)}
      onFocus={() => alPasar?.(true)}
      onBlur={() => alPasar?.(false)}
    >
      {children}
    </button>
  );
}

/** Barra de progreso: experiencia o vida. */
export function Barra({
  de,
  entre,
  etiqueta,
  sinCabecera,
}: {
  de: number;
  entre: number;
  etiqueta?: string;
  /** La etiqueta solo para el lector: el rotulo visible lo pone quien la usa. */
  sinCabecera?: boolean;
}) {
  const parte = entre > 0 ? Math.max(0, Math.min(1, de / entre)) : 0;
  return (
    <div>
      {etiqueta !== undefined && sinCabecera !== true && (
        <div className="barra-cabecera apagado">
          <span>{etiqueta}</span>
          <span className="barra-cifras">
            {de} / {entre}
          </span>
        </div>
      )}
      <div className="barra" role="img" aria-label={`${etiqueta ?? 'Progreso'}: ${de} de ${entre}`}>
        <div style={{ width: `${parte * 100}%` }} />
      </div>
    </div>
  );
}

/**
 * "Buscar pelea", con sus dos candados: sin peleas hoy, apagado; y con el enlace
 * de recuperacion sin guardar (y sin cuenta), apagado y diciendo por que. Perder el peleon es
 * lo unico que no tiene arreglo, asi que se guarda antes de la primera pelea.
 * `secundario`: a su lado hay una pelea gratis, que es la principal.
 */
export function BuscarPelea({
  slug,
  quedan,
  secundario = false,
}: {
  slug: string;
  quedan: number;
  secundario?: boolean;
}) {
  const pendientes = usePendientes();
  const me = useMe();
  const aqui = useLocation();
  if (candadoActivo(slug, pendientes, me.data?.account)) {
    return (
      <span className="buscar-bloqueado">
        <Boton tipo="principal" disabled>
          Buscar pelea
        </Boton>
        <span className="aviso">Antes, guarda su enlace.</span>
      </span>
    );
  }
  if (quedan <= 0) {
    return (
      <Boton tipo="principal" disabled>
        Buscar pelea
      </Boton>
    );
  }
  return (
    <Link
      to={`/b/${slug}/arena`}
      // La arena se abre encima de esta pagina, sin cambiarla (main.tsx).
      state={{ fondo: aqui } satisfies ConFondo}
      className={secundario ? 'boton' : 'boton principal'}
    >
      Buscar pelea
    </Link>
  );
}

/**
 * Tus cifras, en una linea, donde se decide algo que depende de ellas: la arena y
 * la subida de nivel. Antes habia que acordarse de la ficha. Con `cara`, tambien el
 * nivel: en la subida sobran los dos, los ensena el escenario de arriba. La cara viene de
 * fuera para no meter el arte en este modulo, que cargan todas las paginas.
 */
export function TusCifras({
  brute,
  cara,
}: {
  brute: {
    name: string;
    level: number;
    maxHp: number;
    pets: readonly string[];
  } & Record<Campo, number>;
  cara?: ReactNode;
}) {
  return (
    <div className="tus-cifras">
      {cara}
      <div className="tus-cifras-datos">
        <p className="tus-cifras-quien">
          <strong>{brute.name}</strong>
          {cara !== undefined && <span>Nivel {brute.level}</span>}
        </p>
        <p className="tus-cifras-numeros">
          <span>
            Vida <b>{brute.maxHp}</b>
          </span>
          {ESTADISTICAS.map(([etiqueta, campo]) => (
            <span key={campo}>
              {etiqueta} <b>{cifraEnCombate(brute, campo)}</b>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/**
 * Elegir y confirmar son dos gestos: en el movil, tocar una tarjeta al hacer
 * scroll ya lanzaba una pelea sin vuelta atras. Va pegado al pie mientras hay algo
 * elegido.
 */
export function Confirmar({
  children,
  onClick,
  disabled,
  falta,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Que falta para poder confirmar (en el boton apagado no se leia), o que pasa si confirma. */
  falta?: string | undefined;
}) {
  return (
    <div className="confirmar">
      <p role="status">{falta}</p>
      <Boton tipo="principal" onClick={onClick} disabled={disabled}>
        {children}
      </Boton>
    </div>
  );
}
