/**
 * El final del combate: el modal que cae al acabar y lo que comparte con el 2v2.
 */
import { AvisarPeleas } from './AvisarPeleas.js';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import type { FightReplay } from '@camorra/shared';
import { useBrute, useMe } from './hooks.js';
import { Recomendadas, useRecomendadas } from './Recomendadas.js';
import { Revancha } from './Revancha.js';
import { BuscarPelea } from './ui.js';
import { CompartirEnlace } from './CompartirEnlace.js';
import { Cuenta } from './Cuenta.js';
import { resumenDelCombate } from './fightLines.js';
import { CrearAqui } from './CrearPeleon.js';
import { lineasDeRachas } from './rachas.js';
import { Modal, useCerrarModal } from './Modal.js';
import { progresoXp, type ProgresoXp } from './progresoXp.js';
import { SelloRacha } from './SelloRacha.js';
import { IconoPeleon } from './iconos.js';

/** Lo que devuelve el servidor al pelear y la arena pasa al navegar aqui. */
export interface ResultadoReciente {
  slug: string;
  won: boolean;
  xpGained: number;
  /** La parte de `xpGained` que da el rival del dia. Falta en el historial de antes de existir. */
  xpExtra?: number;
  leveledUp: boolean;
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
    typeof o.leveledUp === 'boolean'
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

/**
 * Lo terciario del combate: compartirlo y mirar al rival, como iconos junto a la equis
 * del modal del final. Antes iban tambien en texto bajo la escena mientras se veia: sobraban.
 */
export function EnlacesCombate({
  replay,
  slugMio,
}: {
  replay: FightReplay;
  slugMio: string | undefined;
}) {
  // Al dueño, el otro: es a quien quiere mirar, sobre todo si acaba de perder.
  // A quien mira sin peleon, B como siempre: el ganador desvelaria el final.
  const rival = slugMio === replay.snapshotB.slug ? replay.snapshotA : replay.snapshotB;
  return (
    <>
      <CompartirEnlace
        url={enlaceDelCombate(window.location.origin, replay.id)}
        titulo={`${replay.snapshotA.name} contra ${replay.snapshotB.name}`}
        texto={`${replay.snapshotA.name} contra ${replay.snapshotB.name}. ¿Quién ganó?`}
        dondeCopiar="de la barra de direcciones"
        textos={{ compartir: 'Compartir el combate', copiar: 'Copiar el enlace del combate' }}
        icono
      />
      <Link
        to={`/b/${rival.slug}`}
        className="modal-icono"
        aria-label={`Ver a ${rival.name}`}
        title={`Ver a ${rival.name}`}
      >
        <IconoPeleon />
      </Link>
    </>
  );
}

/** Aire minimo entre el modal y el borde de la ventana (`--e-4`). */
const MARGEN = 16;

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
  if (modal == null || cabecera == null || titulo == null || cartel === null) return;
  // `offset*` y no la caja en pantalla: la animacion ya lo tiene movido.
  const centro = cabecera.offsetTop + titulo.offsetTop + titulo.offsetHeight / 2;
  const caja = cartel.getBoundingClientRect();
  // Con la pagina desplazada el cartel puede quedar por encima: entonces, desde el borde.
  const top = Math.max(0, caja.top);
  const tope = window.innerHeight - MARGEN - modal.offsetHeight;
  const arriba = Math.max(MARGEN, Math.min(top + caja.height / 2 - centro, tope));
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
 * Lo que tarda en irse la letra del cartel antes de abrir el modal: 150 ms quieta y 200 de
 * fundido (`.se-borra`, styles.css). El resto de la secuencia es del CSS (`.fin-estreno`).
 */
const ESPERA_LETRA = 350;

/**
 * El estado del final, igual en el 1v1 y el 2v2: el modal se abre cada vez que el
 * combate acaba (o se salta al final) y, una vez visto, la barra del reproductor
 * deja «Resultado» para reabrirlo. `otraVez` lo rellena el reproductor.
 */
export function useFinCombate() {
  const [terminado, setTerminado] = useState(false);
  const [yaTermino, setYaTermino] = useState(false);
  const [abierto, setAbierto] = useState(false);
  // Lo abrio el combate y no «Resultado»: la cabecera sale del cartel del lienzo y se despliega.
  const [estreno, setEstreno] = useState(false);
  const otraVez = useRef<(() => void) | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const botonVerResultado = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!terminado) return;
    const abrir = () => {
      setYaTermino(true);
      setEstreno(true);
      setAbierto(true);
    };
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quieto) {
      abrir();
      return;
    }
    const reloj = window.setTimeout(abrir, ESPERA_LETRA);
    espera.current = reloj;
    return () => window.clearTimeout(reloj);
  }, [terminado]);
  // Tras el efecto de `Modal`, que es hijo: el dialogo ya esta abierto y aun no se ha pintado.
  useEffect(() => {
    if (!abierto) return;
    colgarDelCartel();
    // Si cambia la ventana o el alto del modal (llegan datos), que siga cabiendo.
    const modal = document.querySelector('.fin-modal[open]');
    const vigia = new ResizeObserver(colgarDelCartel);
    if (modal !== null) vigia.observe(modal);
    window.addEventListener('resize', colgarDelCartel);
    return () => {
      vigia.disconnect();
      window.removeEventListener('resize', colgarDelCartel);
    };
  }, [abierto]);
  return {
    alTerminar: setTerminado,
    yaTermino,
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
      // El dialogo devuelve el foco a lo que lo abrio, pero si lo abrio el final del
      // combate (o «Ir al final», que ya no esta) se queda en el body: va a «Resultado».
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) botonVerResultado.current?.focus();
      });
    }, []),
    otraVez,
    verOtraVez: useCallback(() => {
      otraVez.current?.();
      // El combate vuelve a empezar: el foco, a «Pausa» en la barra del reproductor.
      requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>('.reproductor button:not(:disabled)')?.focus();
      });
    }, []),
  };
}

/** «Ver la pelea otra vez»: cierra el modal y vuelve a empezar el combate. */
export function VerOtraVez({ alVerOtraVez }: { alVerOtraVez: () => void }) {
  const cerrar = useCerrarModal();
  return (
    // Cuando se ha ido: antes, el foco no puede pasar a «Pausa».
    <button type="button" className="boton" onClick={() => cerrar(alVerOtraVez)}>
      Ver la pelea otra vez
    </button>
  );
}

/** Aqui nadie mas ofrece revancha: la del combate recien perdido sale en la lista. */
const SIN_EXCLUIR: string[] = [];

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
  alVerOtraVez: () => void;
}) {
  const me = useMe();
  const ganador = replay.winner === 'A' ? replay.snapshotA : replay.snapshotB;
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
  const progreso = reciente !== null && b !== undefined ? progresoXp(b, reciente) : null;

  // El mio recien peleado: solo entonces se recomienda con quien seguir. El resultado queda en
  // el historial del navegador y sobrevive a cerrar sesion: tiene que seguir siendo mio.
  const recien =
    reciente !== null && me.data?.brutes.some((x) => x.slug === slugMio) === true ? b : undefined;
  const recomendadas = useRecomendadas(recien, SIN_EXCLUIR);
  const hayGratis = recomendadas.lista.some((r) => r.motivo === 'gratis');

  // La accion que toca, al pie con el boton principal; lo que la acompana, debajo y aparte.
  let accion: ReactNode = null;
  let bajo: ReactNode = null;
  let agotado: ReactNode = null;
  if (b !== undefined) {
    if (b.pendingLevelUp) {
      accion = (
        <Link to={`/b/${b.slug}/level-up`} className="boton principal">
          Elegir mejora
        </Link>
      );
    } else if (b.fightsLeftToday > 0) {
      accion = (
        <div className="fin-botones">
          {/* Recien peleado, la revancha es una de las recomendadas. */}
          {recien === undefined && <Revancha mio={b} rival={rival} gano={gano === true} />}
          <BuscarPelea slug={b.slug} quedan={b.fightsLeftToday} secundario={hayGratis} />
        </div>
      );
      bajo =
        b.fightsLeftToday === 1
          ? 'Te queda 1 pelea hoy.'
          : `Te quedan ${b.fightsLeftToday} peleas hoy.`;
    } else {
      // Sin peleas, lo que queda por hacer esta en los otros peleones.
      accion = (
        <Link to="/mis-peleones" className={hayGratis ? 'boton' : 'boton principal'}>
          Ir a mis peleones
        </Link>
      );
      if (hayGratis) bajo = 'Te queda la gratis de hoy.';
      // Hasta saber si queda la gratis no se da el dia por acabado.
      else if (!recomendadas.cargando)
        agotado = (
          <>
            Por hoy se acabó. Vuelven en <Cuenta hasta={b.nextResetAt} />.
          </>
        );
    }
  }

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      className={claseFin(gano, estreno)}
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
      junto={<SelloRacha racha={propia} />}
      acciones={<EnlacesCombate replay={replay} slugMio={slugMio} />}
      // Sin peleon, la accion es crear uno: un pie fijo taparia su boton. Repetir sigue en la barra.
      {...(!sinPeleon && {
        pie: (
          <>
            <VerOtraVez alVerOtraVez={alVerOtraVez} />
            {accion !== null && (
              <div className="fin-accion">
                {accion}
                {bajo !== null && <p className="fin-bajo">{bajo}</p>}
              </div>
            )}
          </>
        ),
      })}
    >
      {/* Lo ganado es lo que manda: la barra de experiencia y, si toca, el nivel nuevo. */}
      {progreso !== null && <MedidorFin progreso={progreso} extra={reciente?.xpExtra ?? 0} />}
      {otrasRachas.map((l) => (
        <p key={l.texto} className="fin-linea">
          {l.texto}
        </p>
      ))}

      {recien !== undefined && recomendadas.lista.length > 0 && (
        <Recomendadas brute={recien} lista={recomendadas.lista} />
      )}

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
        </div>
      )}
    </Modal>
  );
}

export const veredictoDe = (gano: boolean) => (gano ? 'Ganaste' : 'Perdiste');

/**
 * La clase del modal del final: a quien solo mira (`gano` sin definir) se le dan nombres,
 * que son largos, y el titulo baja un escalon. En el estreno sale del cartel del lienzo.
 */
export const claseFin = (gano: boolean | undefined, estreno: boolean) =>
  ['fin-modal', gano === undefined && 'fin-ajeno', estreno && 'fin-estreno']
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
      <div className="medidor-fin-rotulos">
        <span>Experiencia</span>
        <span className="medidor-fin-nivel">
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
        </span>
      </div>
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
      <p className="medidor-fin-ganado">
        <span className="medidor-fin-total">
          <strong>+{p.ganada} de experiencia</strong>{' '}
          {extra > 0 && <span className="medidor-fin-extra">incluye +{extra} por dar la cara</span>}
        </span>
        <span>
          {p.sube ? (
            <span className="medidor-fin-completo">Nivel completo</span>
          ) : (
            `${p.despues} de ${p.requerida}: faltan ${p.requerida - p.despues} para el nivel ${p.nivel + 1}`
          )}
        </span>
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
