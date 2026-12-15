/**
 * Componentes base (`apps/web/DESIGN.md`, Components). Existen para que las pantallas
 * dejen de resolver cada hueco con un `style={{}}` suelto: todo lo visual sale
 * de los tokens y de aqui.
 */
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { aguanteEnCombate } from '@camorra/engine';
import { useCuenta, useMe, usePendientes } from './hooks.js';
import { candadoActivo } from './enlacesPendientes.js';
import { Opinar } from './Opinar.js';
import { IconoMenu } from './iconos.js';
import { estrenarVista, hayNovedad, leerVista } from './novedades.js';
import { NovedadesModal } from './NovedadesModal.js';
import { AvisoPeleasModal, avisoPeleasTerminado } from './AvisoPeleasModal.js';
import { resincronizarPush } from './push.js';

/** Hay novedad sin leer. En /novedades no: verla la apaga, y no debe parpadear. En la primera visita, tampoco. */
function useNovedadSinLeer(): boolean {
  const { pathname } = useLocation();
  // La primera visita deja la marca: asi el proximo cambio si le llega como novedad.
  useEffect(() => estrenarVista(), []);
  return pathname !== '/novedades' && hayNovedad(leerVista());
}

/** El punto de novedades: en oro, pegado a lo que lo lleva, con su texto para el lector. */
function PuntoNovedad() {
  return (
    <>
      <span className="punto-novedad" aria-hidden="true" />
      <span className="solo-lector"> (sin leer)</span>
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

/** Lo que se abre y se cierra en la barra: con Esc, al tocar fuera y al cambiar de pagina. */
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
    const alTocar = (e: PointerEvent) => {
      if (!(e.target instanceof Node) || caja.current?.contains(e.target) !== true)
        setAbierto(false);
    };
    document.addEventListener('keydown', alTeclado);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclado);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  return { abierto, alternar: () => setAbierto((a) => !a), boton, caja };
}

/**
 * Lo de menos prioridad, al final. En escritorio cuelga de «Más»; en el movil el
 * boton no sale (lo decide el CSS) y los enlaces van al fondo del menu, a la vista.
 */
function Mas({ novedad }: { novedad: boolean }) {
  const { abierto, alternar, boton, caja } = useDesplegable<HTMLLIElement>();
  const idLista = useId();
  const { pathname } = useLocation();
  const aqui = /^\/(2v2|glosario|novedades)(\/|$)/.test(pathname);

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
      <ul id={idLista} className={abierto ? 'mas-enlaces abierto' : 'mas-enlaces'}>
        <li>
          <NavLink to="/2v2">2v2</NavLink>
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
      </ul>
    </li>
  );
}

/**
 * La navegacion. En escritorio va en linea; en el movil se pliega tras «Menú»
 * en un cartel que cuelga de la barra, porque con Torneos y Ranked no cabe junto a
 * la marca.
 *
 * Torneos y Ranked entran aqui, entre lo tuyo y Ranking, cuando existan.
 */
function Navegacion({ novedad }: { novedad: boolean }) {
  const { abierto, alternar, boton, caja } = useDesplegable<HTMLElement>();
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
      <ul id={idLista} className={abierto ? 'barra-enlaces abierto' : 'barra-enlaces'}>
        <li>
          <EnlaceTuyo />
        </li>
        <li>
          <EnlaceMisPeleones />
        </li>
        <li>
          {/* NavLink marca la pagina actual con aria-current="page". */}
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
  /** Una frase debajo, en papel. */
  bajada?: ReactNode;
  /** Lo que va al lado o debajo del titulo: el escenario de la portada, cifras... */
  extra?: ReactNode;
  /** Cartel bajo y titulo menor: donde lo importante va debajo (el combate). */
  compacta?: boolean;
}

/**
 * Donde estaba el foco cuando una pagina de espera dio paso a la de verdad. Son dos
 * arboles distintos: sin esto el foco caia a <body> y el teclado volvia al principio.
 */
let focoTrasEspera: string | null = null;

function apuntarFoco(): void {
  const activo = document.activeElement;
  if (activo === null || activo === document.body) return;
  // Los desplegables de la barra estan en las dos: vuelven por su clase, que es unica.
  const desplegable = ['boton-mas', 'boton-menu'].find((c) => activo.classList.contains(c));
  if (desplegable !== undefined) {
    focoTrasEspera = `.${desplegable}`;
    return;
  }
  focoTrasEspera =
    activo instanceof HTMLAnchorElement && activo.getAttribute('href') !== null
      ? `a[href="${CSS.escape(activo.getAttribute('href') ?? '')}"]`
      : '#contenido';
}

function devolverFoco(): void {
  if (focoTrasEspera === null) return;
  const selector = focoTrasEspera;
  focoTrasEspera = null;
  if (document.activeElement !== null && document.activeElement !== document.body) return;
  const destino =
    document.querySelector<HTMLElement>(selector) ?? document.getElementById('contenido');
  destino?.focus();
}

/** La cabecera mientras se espera: su sitio y su forma, sin texto (Esqueleto.tsx). */
function CabeceraVacia({ forma, ancha }: { forma: 'letrero' | 'compacta'; ancha: boolean }) {
  return (
    <section
      className={[
        'cabecera',
        'cabecera-vacia',
        forma === 'compacta' ? 'compacta' : '',
        ancha ? 'ancha' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-hidden
    >
      <div className="cabecera-dentro">
        <div className="cabecera-texto">
          {forma === 'letrero' ? (
            <div className="letrero letrero-pagina esq-letrero-colgado">{'\u00a0'}</div>
          ) : (
            <>
              <div className="esq-linea esq-volver" />
              <div className="esq-linea esq-titulo" />
            </>
          )}
          <div className="esq-linea esq-bajada" />
        </div>
      </div>
    </section>
  );
}

/** «← X», o la ruta si la pagina cuelga de dos niveles. La ficha ancha lo pinta en su columna. */
export function EnlaceVolver({
  volver,
  ruta,
}: {
  volver?: { a: string; texto: string } | undefined;
  ruta?: { a: string; texto: string }[] | undefined;
}) {
  if (ruta !== undefined)
    return (
      <nav aria-label="Ruta">
        <ol className="volver ruta">
          {ruta.map((paso) => (
            <li key={paso.a}>
              <Link to={paso.a}>{paso.texto}</Link>
            </li>
          ))}
        </ol>
      </nav>
    );
  if (volver === undefined) return null;
  return (
    <p className="volver">
      <Link to={volver.a}>← {volver.texto}</Link>
    </p>
  );
}

/** Barra superior de madera y contenedor. Envuelve cada pantalla. */
export function Pagina({
  children,
  volver,
  ruta,
  cabecera,
  pegada,
  sinAvisos,
  ancha,
  esperando,
  tituloPestana,
}: {
  children: ReactNode;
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
  /** Mas ancho que el texto corrido: la ficha, con su escenario al lado de los datos. */
  ancha?: boolean;
  /**
   * Pagina de espera: pinta el hueco de la cabecera que vendra (con letrero, o la
   * compacta de la ficha y el combate) y, al irse, deja el foco a la siguiente.
   */
  esperando?: 'letrero' | 'compacta';
  /** El titulo de la pestana cuando la pagina pinta su propia cabecera (la ficha en escritorio). */
  tituloPestana?: string;
}) {
  const espera = esperando !== undefined;
  useLayoutEffect(() => (espera ? apuntarFoco : undefined), [espera]);
  useEffect(devolverFoco, []);
  // La pestana dice donde estas: con todas en "Camorra", el historial no
  // distinguia un combate de otro.
  const titulo = tituloPestana ?? (typeof cabecera?.titulo === 'string' ? cabecera.titulo : null);
  useEffect(() => {
    document.title = titulo === null ? 'Camorra' : `${titulo} · Camorra`;
  }, [titulo]);
  // Una vez por carga: liga el aviso push de este navegador al guardian de ahora.
  useEffect(() => {
    void resincronizarPush();
  }, []);
  const enlaceVolver = <EnlaceVolver volver={volver} ruta={ruta} />;
  // Cerrar el modal marca la novedad como vista: se repinta para apagar el punto.
  const [, repintar] = useReducer((n: number) => n + 1, 0);
  const novedad = useNovedadSinLeer();
  // En fila: primero las peleas recibidas y, cuando ese aviso termina, las novedades.
  const [avisoListo, setAvisoListo] = useState(avisoPeleasTerminado);
  const alTerminarAviso = useCallback(() => setAvisoListo(true), []);
  return (
    <>
      {sinAvisos !== true && !avisoListo && <AvisoPeleasModal alTerminar={alTerminarAviso} />}
      {sinAvisos !== true && avisoListo && <NovedadesModal alCerrar={repintar} />}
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
        <Opinar className="opinar-barra" />
      </header>
      {/* El salto lleva al titulo: el cartel va fuera de <main> porque cruza la pagina. */}
      <div id="contenido" tabIndex={-1}>
        {cabecera === undefined && esperando !== undefined && (
          <CabeceraVacia forma={esperando} ancha={ancha === true} />
        )}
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
                {cabecera.compacta === true ? (
                  <h1>{cabecera.titulo}</h1>
                ) : (
                  <Letrero nivel={1}>{cabecera.titulo}</Letrero>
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
            [pegada === true ? 'pegada' : '', ancha === true ? 'ancha' : '']
              .filter(Boolean)
              .join(' ') || undefined
          }
        >
          {cabecera === undefined && enlaceVolver}
          {children}
        </main>
      </div>
      <footer className="pie">
        <NavLink to="/glosario">Glosario de armas, mañas y bichos</NavLink>
        <NavLink to="/opciones">Opciones</NavLink>
        <NavLink to="/legal">Condiciones y privacidad</NavLink>
      </footer>
    </>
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
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tipo?: 'principal' | 'secundario';
  type?: 'button' | 'submit';
}

export function Boton({
  children,
  onClick,
  disabled,
  tipo = 'secundario',
  type = 'button',
}: BotonProps) {
  return (
    <button
      type={type}
      className={tipo === 'principal' ? 'boton principal' : 'boton'}
      onClick={onClick}
      disabled={disabled}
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
 * subida de nivel); `largo`, en la ficha. Las cuentas son las de `simulate.ts`
 * y `maxHpFor`: si cambian alli, hay que cambiarlas aqui.
 */
export const QUE_HACE: Record<(typeof ESTADISTICAS)[number][1], { corto: string; largo: string }> =
  {
    endurance: {
      corto: 'más vida',
      largo: 'Más vida: cada punto suma 5. Los bichos se pagan en Aguante.',
    },
    strength: {
      corto: 'más daño y paras más golpes',
      largo:
        'Más daño en cada golpe. Las armas pesadas sacan más de cada punto; las ligeras, menos. Y si tienes más Fuerza que quien te ataca, a veces paras su golpe en seco.',
    },
    agility: {
      corto: 'esquivas, aciertas y contraatacas más',
      largo:
        'Esquivas más y aciertas más, contra los Reflejos del rival: cada punto que le sacas es un 2,5% más de esquivar sus golpes y un 2,5% menos de que esquive los tuyos. Y cuando esquivas, a veces le devuelves el golpe: más cuantos más Reflejos le sacas. Con las arrojadizas, además, pegas más.',
    },
    speed: {
      corto: 'actúas y encadenas más',
      largo:
        'Actúas más a menudo: esperas menos entre una acción y la siguiente. Y encadenas más golpes seguidos (un 3% por punto).',
    },
  };

/** La leyenda de las cifras, plegada: quien ya lo sabe no tiene por que leerla. */
export function QueHaceCadaCifra() {
  return (
    <details className="que-hace">
      <summary>¿Qué hace cada cifra?</summary>
      <dl>
        {ESTADISTICAS.map(([etiqueta, campo]) => (
          <div key={campo}>
            <dt>{etiqueta}</dt>
            <dd>{QUE_HACE[campo].largo}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** Etiqueta encima y cifra grande debajo. */
export function Estadistica({ etiqueta, valor }: { etiqueta: string; valor: number | string }) {
  return (
    <div className="estadistica">
      <span className="apagado">{etiqueta}</span>
      <strong>{valor}</strong>
    </div>
  );
}

/** Las cifras de la ficha, con el Aguante que cuenta en combate (la Vida ya lo hacia). */
export function EstadisticasEnCombate({
  brute,
}: {
  brute: Record<Campo, number> & { pets: readonly string[] };
}) {
  return ESTADISTICAS.map(([etiqueta, campo]) => (
    <Estadistica key={campo} etiqueta={etiqueta} valor={cifraEnCombate(brute, campo)} />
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
}: {
  children: ReactNode;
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
      disabled={disabled}
      aria-disabled={bloqueada || undefined}
      aria-pressed={seleccionada}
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

/** Marca algo como visto la primera vez que asoma en pantalla (una sola vez). */
export function useVisto<T extends Element>(umbral = 0.3) {
  const ref = useRef<T>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null || visto) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisto(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) setVisto(true);
      },
      { threshold: umbral },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visto, umbral]);
  return { ref, visto };
}

/**
 * Letrero de lata colgado de dos cadenas (DESIGN.md, Letrero colgado): el titulo de la
 * pagina y los de seccion sobre el muro. Se columpia una vez, al asomar. Solo para
 * letreros (The Colgado Rule): un titulo dentro de una tarjeta o un modal no cuelga.
 */
export function Letrero({
  nivel = 2,
  id,
  children,
  cuenta,
}: {
  nivel?: 1 | 2;
  id?: string;
  children: ReactNode;
  /** Una cuenta corta dentro del letrero, en rotulo («4 de 15»). Una frase va fuera. */
  cuenta?: ReactNode;
}) {
  const { ref, visto } = useVisto<HTMLHeadingElement>(0.6);
  const Titulo = nivel === 1 ? 'h1' : 'h2';
  return (
    <Titulo
      ref={ref}
      id={id}
      className={`letrero letrero-${nivel === 1 ? 'pagina' : 'seccion'}`}
      data-visto={visto || undefined}
    >
      {children}
      {cuenta !== undefined && <span className="letrero-cuenta">{cuenta}</span>}
    </Titulo>
  );
}

/**
 * Medidor (DESIGN.md, Medidor): nombre en rotulo, cifra a la derecha y barra en pildora
 * con filete. La experiencia en oro (la vida de la ficha va en cifra, en la pizarra).
 */
export function Medidor({
  nombre,
  valor,
  maximo,
  detalle,
  tipo,
}: {
  nombre: string;
  valor: number;
  maximo: number;
  /** Lo que sigue a la cifra, en pequeno («de 500 para el nivel 8»). */
  detalle?: string;
  tipo: 'vida' | 'xp';
}) {
  const parte = maximo > 0 ? Math.max(0, Math.min(1, valor / maximo)) : 0;
  return (
    <div className={`medidor medidor-${tipo}`}>
      <div className="medidor-fila">
        <span className="medidor-nombre">{nombre}</span>
        <span className="medidor-valor">
          {valor}
          {detalle !== undefined && <small> {detalle}</small>}
        </span>
      </div>
      {/* La barra repite lo que ya dice la fila: el lector la salta. */}
      <div className="medidor-barra" aria-hidden="true">
        <div style={{ width: `${parte * 100}%` }} />
      </div>
    </div>
  );
}

/**
 * "Buscar pelea", con sus dos candados: sin peleas hoy, apagado; y con el enlace
 * de recuperacion sin guardar (y sin cuenta), apagado y diciendo por que. Perder el peleon es
 * lo unico que no tiene arreglo, asi que se guarda antes de la primera pelea.
 */
export function BuscarPelea({ slug, quedan }: { slug: string; quedan: number }) {
  const pendientes = usePendientes();
  const me = useMe();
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
    <Link to={`/b/${slug}/arena`} className="boton principal">
      Buscar pelea
    </Link>
  );
}

/**
 * Tus cifras, en una linea, donde se decide algo que depende de ellas: la arena y
 * la subida de nivel. Antes habia que acordarse de la ficha.
 */
export function TusCifras({
  brute,
}: {
  brute: { name: string; level: number; maxHp: number; pets: readonly string[] } & Record<
    Campo,
    number
  >;
}) {
  // El nivel, junto al nombre: en la arena es con lo que se compara a cada rival.
  return (
    <p className="tus-cifras">
      <strong>{brute.name}</strong>
      <span>Nivel {brute.level}</span>
      <span>Vida {brute.maxHp}</span>
      {ESTADISTICAS.map(([etiqueta, campo]) => (
        <span key={campo}>
          {etiqueta} {cifraEnCombate(brute, campo)}
        </span>
      ))}
    </p>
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
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="confirmar">
      <Boton tipo="principal" onClick={onClick} disabled={disabled}>
        {children}
      </Boton>
    </div>
  );
}
