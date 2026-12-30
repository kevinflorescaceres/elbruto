/**
 * El final del combate: el modal que cae al acabar y lo que comparte con el 2v2.
 */
import { AvisarPeleas } from './AvisarPeleas.js';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { PUNTOS_PRECIO } from '@camorra/engine';
import {
  precioSchema,
  type BruteProfile,
  type FightReplay,
  type LogroNuevo,
  type Precio,
  type Recomendada,
} from '@camorra/shared';
import { useBrute, useMe } from './hooks.js';
import { Cara } from './Cara.js';
import { peleonDeHoy, retosDelFinal, textoQuedan } from './portada.js';
import { EsperaRecomendadas, Recomendadas, useRecomendadas } from './Recomendadas.js';
import { Revancha, useCabeRevancha } from './Revancha.js';
import { BuscarPelea } from './ui.js';
import { CompartirEnlace } from './CompartirEnlace.js';
import { Cuenta } from './Cuenta.js';
import { resumenDelCombate } from './fightLines.js';
import { CrearAqui } from './CrearPeleon.js';
import { fraseDeLogros } from './logros.js';
import { lineasDeRachas } from './rachas.js';
import { Modal, useCerrarModal } from './Modal.js';
import { progresoXp, type ProgresoXp } from './progresoXp.js';
import { SelloRacha } from './SelloRacha.js';
import { IconoDesplegar, IconoOtraVez } from './iconos.js';

/** Lo que devuelve el servidor al pelear y la arena pasa al navegar aqui. */
export interface ResultadoReciente {
  slug: string;
  won: boolean;
  xpGained: number;
  /** La parte de `xpGained` que da el rival del dia. Falta en el historial de antes de existir. */
  xpExtra?: number;
  leveledUp: boolean;
  /** Los logros ganados con esta pelea. Falta en el historial de antes de existir. */
  logros?: LogroNuevo[];
  /** El precio que tenia el rival. Falta en el historial de antes de existir. */
  precio?: Precio | null;
  /** Lo que sumo en la competencia. Falta en el historial de antes de existir. */
  puntos?: number;
}

export function resultadoDe(estado: unknown): ResultadoReciente | null {
  if (typeof estado !== 'object' || estado === null || !('resultado' in estado)) return null;
  const r = (estado as { resultado: unknown }).resultado;
  if (typeof r !== 'object' || r === null) return null;
  const o = r as Record<string, unknown>;
  return typeof o.slug === 'string' &&
    typeof o.won === 'boolean' &&
    typeof o.xpGained === 'number' &&
    (o.xpExtra === undefined || typeof o.xpExtra === 'number') &&
    typeof o.leveledUp === 'boolean' &&
    (o.logros === undefined || Array.isArray(o.logros)) &&
    (o.precio == null || precioSchema.safeParse(o.precio).success) &&
    (o.puntos === undefined || typeof o.puntos === 'number')
    ? (o as unknown as ResultadoReciente)
    : null;
}

/**
 * El peleon mio en este combate: el que acaba de pelear, o si no, cualquiera de
 * los dos que sea mio. `undefined` si miro un combate ajeno.
 */
export function useSlugMio(replay: FightReplay, reciente: ResultadoReciente | null) {
  const me = useMe();
  const mios = new Set(me.data?.brutes.map((b) => b.slug) ?? []);
  return (
    reciente?.slug ?? [replay.snapshotA.slug, replay.snapshotB.slug].find((slug) => mios.has(slug))
  );
}

/** Lo que se comparte: la ruta del combate, no lo que haya en la barra. */
export const enlaceDelCombate = (origen: string, id: string): string => `${origen}/fight/${id}`;

/** Lo que se puede hacer con el combate que se acaba de ver. Enlaces: no compiten con lo que toca. */
export function EnlacesFin({
  url,
  titulo,
  alVerOtraVez,
}: {
  url: string;
  titulo: string;
  /** Sin el no hay enlace: no hubo escena que repetir. */
  alVerOtraVez?: (() => void) | undefined;
}) {
  const cerrar = useCerrarModal();
  return (
    <div className="fin-enlaces">
      {/* Cuando se ha ido: antes, el foco no puede pasar a «Pausa». */}
      {alVerOtraVez !== undefined && (
        <button type="button" className="boton-texto" onClick={() => cerrar(alVerOtraVez)}>
          <IconoOtraVez />
          Ver otra vez
        </button>
      )}
      <CompartirEnlace
        url={url}
        titulo={titulo}
        texto={`${titulo}. ¿Quién ganó?`}
        dondeCopiar="de la barra de direcciones"
        enlace
      />
    </div>
  );
}

/**
 * De quien habla el titulo, en un disco colgado del canto como el emblema del sitio
 * (`.cartel-emblema`): riendose si gano, con los ojos en cruz si perdio. Ganar y perder
 * se distinguen sin leer.
 */
export function MedallaFin({ peleones, gano }: { peleones: Retratado[]; gano: boolean }) {
  return (
    <span className={gano ? 'fin-medalla gano' : 'fin-medalla'} aria-hidden="true">
      {peleones.map((b) => (
        <Cara
          key={b.slug}
          appearance={b.appearance}
          slug={b.slug}
          expresion={gano ? 'alegria' : 'derrotado'}
        />
      ))}
    </span>
  );
}

type Retratado = Pick<BruteProfile, 'slug' | 'appearance'>;

/** Aire minimo entre el modal y el borde de la ventana (`--e-4`). */
const MARGEN = 16;

/** Con el telefono tumbado el modal va en dos columnas y centrado (styles.css). */
const TUMBADO = '(max-height: 30rem) and (min-width: 36rem)';

/** Lo minimo del cuerpo que tiene que verse con el telefono tumbado: la barra de experiencia. */
const CUERPO_MINIMO = 60;

/**
 * Si cabecera, cuerpo y pie caben a la vez. La medalla asoma por encima del modal, asi que este no
 * puede recortar ni desplazarse, y lo que no cupiera quedaria fuera de alcance. Tumbado, el cuerpo
 * si puede desplazarse, mientras se vea lo principal.
 */
function cabeEntero(modal: HTMLElement, tumbado: boolean): boolean {
  const alto = modal.clientHeight + 1;
  const parte = (cual: string) => modal.querySelector<HTMLElement>(cual);
  const cuerpo = parte('.modal-cuerpo');
  const pie = parte('.modal-pie')?.offsetHeight ?? 0;
  const pide = cuerpo?.scrollHeight ?? 0;
  if (!tumbado) return (parte('.modal-cabecera')?.offsetHeight ?? 0) + pide + pie <= alto;
  const visto = cuerpo?.clientHeight ?? 0;
  return (
    (parte('.modal-titulos')?.scrollHeight ?? 0) <= alto &&
    visto + pie <= alto &&
    visto >= Math.min(pide, CUERPO_MINIMO)
  );
}

/**
 * Cuelga el modal del cartel del lienzo: su titulo queda a la altura de la letra del cartel, y
 * solo sube lo justo si no cabe debajo. Deja tambien la caja del cartel, de la que nace la
 * cabecera en el estreno.
 */
function colgarDelCartel() {
  const modal = document.querySelector<HTMLElement>('.fin-modal[open]');
  const cabecera = modal?.querySelector<HTMLElement>('.modal-cabecera');
  const titulo = cabecera?.querySelector<HTMLElement>('.modal-titulo');
  const cartel = document.querySelector<HTMLElement>('.cartel-combate.es-cierre');
  if (modal == null || cabecera == null || titulo == null) return;
  const tumbado = window.matchMedia(TUMBADO).matches;
  const leido = modal.scrollTop;
  modal.removeAttribute('data-justo');
  modal.toggleAttribute('data-justo', !cabeEntero(modal, tumbado));
  modal.scrollTop = leido;
  // Sin escena no hay cartel del que colgar: centrado.
  if (tumbado || cartel === null) {
    modal.style.marginBlock = 'auto';
    return;
  }
  // `offset*` y no la caja en pantalla: la animacion ya lo tiene movido.
  const centro = cabecera.offsetTop + titulo.offsetTop + titulo.offsetHeight / 2;
  const caja = cartel.getBoundingClientRect();
  // Con la pagina desplazada el cartel puede quedar por encima: entonces, desde el borde.
  const top = Math.max(0, caja.top);
  const tope = window.innerHeight - MARGEN - modal.offsetHeight;
  // Lo que asoma la medalla por encima del canto (cero si va dentro).
  const medalla = modal.querySelector<HTMLElement>('.fin-medalla');
  const asoma = medalla === null ? 0 : Math.max(0, -medalla.offsetTop);
  const arriba = Math.max(MARGEN / 2 + asoma, Math.min(top + caja.height / 2 - centro, tope));
  const alto = cabecera.offsetHeight + modal.clientTop;
  modal.style.marginBlock = `${arriba}px auto`;
  modal.style.setProperty('--alto-cabecera', `${cabecera.offsetHeight}px`);
  modal.style.setProperty(
    '--caja-cartel',
    `translate(${caja.left - modal.offsetLeft}px, ${top - arriba}px) ` +
      `scale(${caja.width / modal.offsetWidth}, ${caja.height / alto})`,
  );
}

/**
 * Lo que se queda a la vista el ganador con su cartel antes de abrir el modal, que lo tapa: 800 ms
 * quieto y 200 de fundido (`.se-borra`, styles.css). El resto de la secuencia es del CSS
 * (`.fin-estreno`). Con «Ir al final» no hay espera ni secuencia: quien salta tiene prisa.
 */
const ESPERA_LETRA = 1000;

/**
 * Como se llego al final: viendolo, con «Ir al final» o sin escena que ver (`SinEscena`). En ese
 * caso el combate es el texto, y el modal no se abre solo: taparia lo que hay que leer.
 */
export type Final = 'visto' | 'saltado' | 'leido';

/**
 * El estado del final, igual en el 1v1 y el 2v2: el modal se abre cada vez que el
 * combate acaba (o se salta al final) y, una vez visto, la barra del reproductor
 * deja «Resultado» para reabrirlo. `otraVez` lo rellena el reproductor.
 */
export function useFinCombate() {
  const [final, setFinal] = useState<Final | null>(null);
  const [yaTermino, setYaTermino] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [cerrado, setCerrado] = useState(false);
  // Lo abrio el combate y no «Resultado»: la cabecera sale del cartel del lienzo y se despliega.
  const [estreno, setEstreno] = useState(false);
  const otraVez = useRef<(() => void) | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const botonVerResultado = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (final === null) return;
    if (final === 'leido') {
      setYaTermino(true);
      return;
    }
    const abrir = () => {
      setYaTermino(true);
      setEstreno(final === 'visto');
      setAbierto(true);
    };
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quieto || final === 'saltado') {
      abrir();
      return;
    }
    const reloj = window.setTimeout(abrir, ESPERA_LETRA);
    espera.current = reloj;
    return () => window.clearTimeout(reloj);
  }, [final]);
  // Tras el efecto de `Modal`, que es hijo: el dialogo ya esta abierto y aun no se ha pintado.
  useEffect(() => {
    if (!abierto) return;
    colgarDelCartel();
    const modal = document.querySelector<HTMLElement>('.fin-modal[open]');
    /*
     * Con el teclado se llega a los botones antes de que el estreno los ensene: se acaba en el
     * acto. Es una marca y no `:has(:focus-visible)`: al irse el foco, volveria a empezar.
     * Solo con el teclado: un toque tambien enfoca, y cortar ahi la entrada mueve el boton antes
     * de soltarlo y el toque se pierde.
     */
    const mostrar = (e: FocusEvent): void => {
      if (!(e.target instanceof Element) || !e.target.matches(':focus-visible')) return;
      if (e.target.matches('.modal-titulo')) return;
      // Con el estreno ya acabado, marcarlo adelantaria la subida de nivel, que sigue despues.
      if (modal?.getAnimations().length === 0) return;
      modal?.setAttribute('data-mostrado', '');
    };
    modal?.addEventListener('focusin', mostrar);
    // Si cambia la ventana o el alto del modal (llegan datos), que siga cabiendo.
    const vigia = new ResizeObserver(colgarDelCartel);
    // Sus partes tambien: con el modal ya en su alto maximo, solo cambian ellas.
    if (modal !== null) for (const pieza of [modal, ...modal.children]) vigia.observe(pieza);
    window.addEventListener('resize', colgarDelCartel);
    return () => {
      vigia.disconnect();
      window.removeEventListener('resize', colgarDelCartel);
      modal?.removeEventListener('focusin', mostrar);
      modal?.removeAttribute('data-mostrado');
    };
  }, [abierto]);
  const verOtraVez = useCallback(() => {
    otraVez.current?.();
    // El combate vuelve a empezar: el foco, a «Pausa» en la barra del reproductor.
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('.reproductor button:not(:disabled)')?.focus();
    });
  }, []);
  return {
    alTerminar: setFinal,
    yaTermino,
    /** El final ya se vio y se cerro (en texto, no se abre solo). No vuelve atras al repetir. */
    yaSeCerro: cerrado || final === 'leido',
    abierto,
    estreno,
    /** Para el reproductor: «Resultado» en su barra, una vez acabado. */
    resultado: useMemo(
      () =>
        yaTermino
          ? {
              abrir: () => {
                // Pulsado durante la espera: se abre ya, y no otra vez al cumplirse.
                window.clearTimeout(espera.current);
                setEstreno(false);
                setAbierto(true);
              },
              boton: botonVerResultado,
              abierto,
            }
          : undefined,
      [yaTermino, abierto],
    ),
    cerrar: useCallback(() => {
      setAbierto(false);
      setCerrado(true);
      // El dialogo devuelve el foco a lo que lo abrio, pero si lo abrio el final del
      // combate (o «Ir al final», que ya no esta) se queda en el body: va a «Resultado».
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) botonVerResultado.current?.focus();
      });
    }, []),
    otraVez,
    /** Sin escena no hay nada que repetir. */
    verOtraVez: final === 'leido' ? undefined : verOtraVez,
  };
}

/**
 * El final del combate, en un modal que cae al acabar (DESIGN.md, Modal). Lo que
 * cuenta va en texto (el lienzo no se lee en voz alta): quien gano, la cronica, lo
 * ganado y la accion que toca. Al cerrarlo, «Resultado» en la barra lo reabre.
 */
export function FinCombate({
  replay,
  reciente,
  abierto,
  estreno,
  alCerrar,
  alVerOtraVez,
}: {
  replay: FightReplay;
  reciente: ResultadoReciente | null;
  abierto: boolean;
  estreno: boolean;
  alCerrar: () => void;
  alVerOtraVez?: (() => void) | undefined;
}) {
  const me = useMe();
  const ganador = replay.winner === 'A' ? replay.snapshotA : replay.snapshotB;
  const perdedor = replay.winner === 'A' ? replay.snapshotB : replay.snapshotA;
  const slugMio = useSlugMio(replay, reciente);
  const rival = slugMio === replay.snapshotB.slug ? replay.snapshotA : replay.snapshotB;
  const mio = useBrute(slugMio ?? '', slugMio !== undefined);
  const b = slugMio === undefined ? undefined : mio.data;
  // Con uno en el combate no se ofrece crear el primero, aunque `me` aun no lo traiga.
  const sinPeleon = slugMio === undefined && me.data !== undefined && me.data.brutes.length === 0;
  const gano = slugMio === undefined ? undefined : ganador.slug === slugMio;
  // El replay no trae los turnos aparte: los dice el evento con que acaba el log.
  const fin = replay.log.at(-1);
  const turnos = fin?.type === 'end' ? fin.turns : null;
  // Quien mira sin peleon en el combate lee "Gana X": la frase no repite el nombre.
  const resumen = useMemo(
    () => resumenDelCombate(replay, { sinGanadorDelante: gano === undefined }),
    [replay, gano],
  );
  const cronica =
    resumen?.texto ??
    (turnos === null ? null : `Tras ${turnos} ${turnos === 1 ? 'turno' : 'turnos'}.`);
  const rachas = useMemo(() => lineasDeRachas(replay, slugMio), [replay, slugMio]);

  const propia = rachas.find((l) => l.propia !== undefined)?.propia ?? null;
  const otrasRachas = rachas.filter((l) => l.propia === undefined);
  const logros = fraseDeLogros(reciente?.logros ?? []);
  const progreso = reciente !== null && b !== undefined ? progresoXp(b, reciente) : null;

  // El mio recien peleado: solo entonces se recomienda con quien seguir. El resultado queda en
  // el historial del navegador y sobrevive a cerrar sesion: tiene que seguir siendo mio.
  const recien =
    reciente !== null && me.data?.brutes.some((x) => x.slug === slugMio) === true ? b : undefined;
  const cabeRevancha = useCabeRevancha(b, rival);
  // La pide quien pierde, tambien en una pelea de otro rato.
  const conRevancha = gano === false && cabeRevancha;
  const pideRevancha = recien !== undefined && conRevancha;
  // Fuera de la lista: asi entre los demas puede salir la revancha contra otro.
  const { lista, vencidos, cargando } = useRecomendadas(recien, pideRevancha ? [rival.slug] : []);
  const quedan = b?.fightsLeftToday ?? 0;
  const retos = retosDelFinal(lista, quedan, pideRevancha ? rival.slug : undefined);
  const gratis = lista.find((r) => r.motivo === 'gratis');
  // Quien mira una pelea ajena y ya juega sigue con el suyo que pueda.
  const turno = slugMio === undefined ? peleonDeHoy(me.data?.brutes ?? []) : null;

  /*
   * Lo que toca, con un solo principal: la revancha, «Buscar pelea» o, sin peleas, la gratis.
   * `nota` es el titulo de lo que toca, cuando no se entiende solo.
   */
  let accion: ReactNode = null;
  let nota: ReactNode = null;
  let agotado: ReactNode = null;
  let otros: ReactNode = null;
  if (b !== undefined) {
    if (b.pendingLevelUp) {
      accion = <ElegirMejora slug={b.slug} />;
    } else if (quedan > 0) {
      accion = (
        <>
          {conRevancha && (
            <Revancha
              mio={b}
              rival={rival}
              recien={pideRevancha}
              gratis={pideRevancha && gratis?.rival.slug === rival.slug}
            />
          )}
          <BuscarPelea slug={b.slug} quedan={quedan} secundario={pideRevancha} />
        </>
      );
      if (pideRevancha && vencidos.includes(rival.slug))
        nota = 'Hoy ya le ganaste: la revancha no suma en la competencia';
      otros = <OtrosRivales key={b.slug} brute={b} lista={retos} vencidos={vencidos} />;
    } else {
      // Sin peleas, lo que queda por hacer esta en los otros peleones.
      accion = <IrAMisPeleones principal={retos.length === 0 && !cargando} />;
      if (retos.length > 0) nota = textoQuedan(0, true);
      // Hasta saber si queda la gratis no se da el dia por acabado.
      else if (!cargando)
        agotado = (
          <>
            Por hoy se acabó. Tus peleas vuelven en <Cuenta hasta={b.nextResetAt} />.
          </>
        );
    }
  } else if (turno !== null) {
    const { tipo, brute } = turno;
    if (tipo === 'mejora') {
      accion = <ElegirMejora slug={brute.slug} />;
      nota = `${brute.name} tiene una mejora por elegir`;
    } else if (tipo === 'pelear') {
      accion = <BuscarPelea slug={brute.slug} quedan={brute.fightsLeftToday} />;
      nota = `A ${brute.name} ${brute.fightsLeftToday === 1 ? 'le queda 1 pelea' : `le quedan ${brute.fightsLeftToday} peleas`} hoy`;
    } else accion = <IrAMisPeleones principal={false} />;
  }

  const enlaces = (
    <EnlacesFin
      url={enlaceDelCombate(window.location.origin, replay.id)}
      titulo={`${replay.snapshotA.name} contra ${replay.snapshotB.name}`}
      alVerOtraVez={alVerOtraVez}
    />
  );

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      className={claseFin(gano, estreno, sinPeleon)}
      /*
       * Al dueño se le habla a el: "Ganaste" o "Perdiste". Quien mira sin peleon en
       * el combate lee quien gano.
       */
      titulo={gano === undefined ? `Gana ${ganador.name}` : veredictoDe(gano)}
      /*
       * Lo que decidio el combate, en una frase: es lo unico que ve quien salta al
       * final, y como bajada el lector de pantalla la lee al abrir. Sin frase
       * (combates de puños muy cortos), los turnos.
       */
      {...(cronica !== null && { bajada: <span className="fin-cronica">{cronica}</span> })}
      junto={
        <>
          <MedallaFin peleones={[gano === false ? perdedor : ganador]} gano={gano !== false} />
          <SelloRacha racha={propia} />
        </>
      }
      // Sin peleon, la accion es crear uno: un pie fijo taparia su boton.
      {...(!sinPeleon && {
        pie: (
          <>
            {nota !== null && <p className="fin-nota">{nota}</p>}
            {quedan === 0 && cargando && <EsperaRecomendadas filas={1} />}
            {quedan === 0 && recien !== undefined && retos.length > 0 && (
              <Recomendadas key={recien.slug} brute={recien} lista={retos} vencidos={vencidos} />
            )}
            {accion !== null && <div className="fin-accion">{accion}</div>}
            {otros}
            {enlaces}
          </>
        ),
      })}
    >
      {/* Lo ganado es lo que manda: la barra de experiencia y, si toca, el nivel nuevo. */}
      {progreso !== null && <MedidorFin progreso={progreso} extra={reciente?.xpExtra ?? 0} />}
      {reciente?.puntos !== undefined && reciente.puntos > 0 && (
        <PuntosFin
          puntos={reciente.puntos}
          precio={reciente.won ? (reciente.precio ?? null) : null}
        />
      )}
      {reciente?.puntos === 0 && nota === null && (
        <p className="fin-linea">Esta pelea no sumó puntos en la competencia</p>
      )}
      {logros !== null && (
        <p className="fin-linea">
          {logros}{' '}
          <Link to="/mis-logros" className="enlace-toque">
            Ver mis logros
          </Link>
        </p>
      )}
      {otrasRachas.map((l) => (
        <p key={l.texto} className="fin-linea">
          {l.texto}
        </p>
      ))}

      {agotado !== null && (
        <div className="fin-agotado">
          <p className="fin-linea">{agotado}</p>
          <AvisarPeleas modo="boton" />
        </div>
      )}

      {/*
       * Quien llega por el enlace y no tiene peleon: su accion es crear el suyo,
       * aqui, en el sitio donde el dueño tiene "Buscar pelea".
       */}
      {sinPeleon && (
        <div className="fin-ytu">
          <CrearAqui
            titulo="¿Y tú?"
            aviso="Pon un nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte."
          />
          {enlaces}
        </div>
      )}
    </Modal>
  );
}

/**
 * Bajo los botones: cuantas peleas quedan y, plegados, a quien mas retar. Plegados porque lo que
 * toca es lo de arriba: a la vista, competian con ello.
 */
function OtrosRivales({
  brute,
  lista,
  vencidos,
}: {
  brute: BruteProfile;
  lista: Recomendada[];
  vencidos: string[];
}) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    // Antes de desplazar: con la lista, el modal puede pasar a `data-justo`.
    colgarDelCartel();
    const lista = caja.current;
    if (lista === null) return;
    void lista.scrollIntoView({ block: 'nearest' });
    // El modal se acaba de mover bajo el dedo: un doble toque no puede caer en la lista.
    lista.style.pointerEvents = 'none';
    const reloj = window.setTimeout(() => (lista.style.pointerEvents = ''), 500);
    return () => {
      window.clearTimeout(reloj);
      lista.style.pointerEvents = '';
    };
  }, [abierto]);
  const hayGratis = lista.some((r) => r.motivo === 'gratis');
  return (
    <>
      <div className="fin-cuenta">
        {/* A la izquierda, lejos de la columna de «Retar»: al abrir, el modal sube. */}
        {lista.length > 0 && (
          <button
            type="button"
            className="boton-texto"
            aria-expanded={abierto}
            aria-controls={id}
            onClick={() => setAbierto(!abierto)}
          >
            Otros rivales
            <IconoDesplegar />
          </button>
        )}
        <p>{textoQuedan(brute.fightsLeftToday, hayGratis)}</p>
      </div>
      <div ref={caja} id={id} className="fin-otros" hidden={!abierto || lista.length === 0}>
        <Recomendadas brute={brute} lista={lista} vencidos={vencidos} segundas />
      </div>
    </>
  );
}

const ElegirMejora = ({ slug }: { slug: string }) => (
  <Link to={`/b/${slug}/level-up`} className="boton principal">
    Elegir mejora
  </Link>
);

const IrAMisPeleones = ({ principal }: { principal: boolean }) => (
  <Link to="/mis-peleones" className={principal ? 'boton principal' : 'boton'}>
    Ir a mis peleones
  </Link>
);

/** Lo que sumo la pelea en la competencia, aparte de la experiencia. */
function PuntosFin({ puntos, precio }: { puntos: number; precio: Precio | null }) {
  return (
    <p className="fin-puntos">
      <strong>+{puntos} en la competencia</strong>{' '}
      {precio !== null && (
        <span className="fin-puntos-extra">
          <PodioFin soloPrimero={precio === 'primero'} />+{PUNTOS_PRECIO} por el{' '}
          {precio === 'primero' ? 'primero' : 'podio'}
        </span>
      )}
    </p>
  );
}

/** El cajon de la competencia en chico: en oro, el escalon de quien perdio. */
function PodioFin({ soloPrimero }: { soloPrimero: boolean }) {
  const lado = soloPrimero ? 'var(--papel-hondo)' : 'var(--oro)';
  return (
    <svg className="fin-podio" viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      <g stroke="var(--tinta)" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M2 17H17V34H2Z" fill={lado} />
        <path d="M31 22H46V34H31Z" fill={lado} />
        <path d="M17 6H31V34H17Z" fill="var(--oro)" />
      </g>
    </svg>
  );
}

export const veredictoDe = (gano: boolean) => (gano ? 'Ganaste' : 'Perdiste');

/**
 * La clase del modal del final: a quien solo mira (`gano` sin definir) se le dan nombres,
 * que son largos, y el titulo baja un escalon. En el estreno sale del cartel del lienzo. `ancho`:
 * con el formulario de crear, en escritorio va en columnas.
 */
export const claseFin = (gano: boolean | undefined, estreno: boolean, ancho = false) =>
  ['fin-modal', gano === undefined && 'fin-ajeno', estreno && 'fin-estreno', ancho && 'fin-ancho']
    .filter(Boolean)
    .join(' ');

/**
 * La barra de experiencia del final (DESIGN.md, Modal): avanza desde lo que habia
 * hasta lo de ahora. Si completa el nivel, es el momento del juego: la barra se llena,
 * la recorre un destello, saltan chispas, el nivel rueda al siguiente y cae un cartel
 * de madera que se clava bajo la barra. Con «reducir movimiento», todo quieto en su estado final.
 */
function MedidorFin({ progreso: p, extra }: { progreso: ProgresoXp; extra: number }) {
  const pct = (n: number) => `${Math.round((n / p.requerida) * 100)}%`;
  const estilo = { '--desde': pct(p.antes), '--hasta': pct(p.despues) } as CSSProperties;
  const nivelFinal = p.sube ? p.nivel + 1 : p.nivel;
  return (
    <div className={p.sube ? 'medidor-fin sube' : 'medidor-fin'} style={estilo}>
      <p className="medidor-fin-total">
        <strong>+{p.ganada} de experiencia</strong>{' '}
        {extra > 0 && <span className="medidor-fin-extra">incluye +{extra} por dar la cara</span>}
      </p>
      <p className="medidor-fin-nivel">
        Nivel{' '}
        {p.sube ? (
          <span className="odometro">
            <span className="solo-lector">{nivelFinal}</span>
            <span className="odometro-tira" aria-hidden="true">
              <span>{p.nivel}</span>
              <span>{nivelFinal}</span>
            </span>
          </span>
        ) : (
          <span className="medidor-fin-cifra">{p.nivel}</span>
        )}
      </p>
      <div className="medidor-fin-barra" aria-hidden="true">
        <div className="medidor-fin-antes" />
        <div className="medidor-fin-nuevo" />
        {p.sube && (
          <>
            <div className="medidor-fin-brillo" />
            <div className="chispas">
              {CHISPAS.map(([x, y], i) => (
                <i
                  key={i}
                  style={{ '--x': `${x}px`, '--y': `${y}px`, '--i': i } as CSSProperties}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <p className="medidor-fin-falta">
        {p.sube ? (
          <span className="medidor-fin-completo">Nivel completo</span>
        ) : (
          `${p.despues} de ${p.requerida}: faltan ${p.requerida - p.despues} para el nivel ${p.nivel + 1}`
        )}
      </p>
      {p.sube && (
        <div className="fin-nivel">
          <p className="cartel fin-nivel-cartel">¡Nivel {nivelFinal}!</p>
          <p className="fin-linea">Te toca elegir una mejora.</p>
        </div>
      )}
    </div>
  );
}

/** Hacia donde salta cada chispa desde la punta de la barra, en px. */
const CHISPAS: readonly (readonly [number, number])[] = [
  [-70, -50],
  [-36, -70],
  [-4, -62],
  [10, -40],
  [12, 4],
  [6, 40],
  [-22, 58],
  [-58, 42],
  [-90, -12],
  [-96, 22],
];
