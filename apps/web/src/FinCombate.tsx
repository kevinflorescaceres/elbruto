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

/**
 * Lo terciario del combate en una fila de texto: compartirlo y mirar al rival.
 * La misma bajo la escena mientras se ve y al pie de la tarjeta del final, asi
 * que se reconoce al cambiar de sitio. Antes compartir era un boton de papel con
 * raya propia, casi tan pesado como "Buscar pelea", y "Ver a X" iba suelto
 * debajo de todo.
 */
/** Lo que se comparte: la ruta del combate, no lo que haya en la barra. */
export const enlaceDelCombate = (origen: string, id: string): string => `${origen}/fight/${id}`;

export function EnlacesCombate({
  replay,
  slugMio,
  iconos = false,
}: {
  replay: FightReplay;
  slugMio: string | undefined;
  /** En la cabecera del modal del final: iconos junto a la equis en vez de texto. */
  iconos?: boolean;
}) {
  // Al dueño, el otro: es a quien quiere mirar, sobre todo si acaba de perder.
  // A quien mira sin peleon, B como siempre: el ganador desvelaria el final.
  const rival = slugMio === replay.snapshotB.slug ? replay.snapshotA : replay.snapshotB;
  const compartir = (
    <CompartirEnlace
      url={enlaceDelCombate(window.location.origin, replay.id)}
      titulo={`${replay.snapshotA.name} contra ${replay.snapshotB.name}`}
      texto={`${replay.snapshotA.name} contra ${replay.snapshotB.name}. ¿Quién ganó?`}
      dondeCopiar="de la barra de direcciones"
      textos={{ compartir: 'Compartir el combate', copiar: 'Copiar el enlace del combate' }}
      discreto={!iconos}
      icono={iconos}
    >
      {!iconos && <Link to={`/b/${rival.slug}`}>Ver a {rival.name}</Link>}
    </CompartirEnlace>
  );
  if (iconos)
    return (
      <>
        {compartir}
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
  return <div className="fila enlaces-combate">{compartir}</div>;
}

/**
 * El estado del final, igual en el 1v1 y el 2v2: el modal se abre cada vez que el
 * combate acaba (o se salta al final) y, una vez visto, la barra del reproductor
 * deja «Resultado» para reabrirlo. `otraVez` lo rellena el reproductor.
 */
export function useFinCombate() {
  const [terminado, setTerminado] = useState(false);
  const [yaTermino, setYaTermino] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const otraVez = useRef<(() => void) | null>(null);
  const botonVerResultado = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!terminado) return;
    setYaTermino(true);
    setAbierto(true);
  }, [terminado]);
  return {
    alTerminar: setTerminado,
    yaTermino,
    abierto,
    /** Para el reproductor: «Resultado» en su barra, una vez acabado. */
    resultado: useMemo(
      () => (yaTermino ? { abrir: () => setAbierto(true), boton: botonVerResultado } : undefined),
      [yaTermino],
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
    <button
      type="button"
      className="boton"
      onClick={() => {
        cerrar();
        alVerOtraVez();
      }}
    >
      Ver la pelea otra vez
    </button>
  );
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
  alCerrar,
  alVerOtraVez,
}: {
  replay: FightReplay;
  reciente: ResultadoReciente | null;
  abierto: boolean;
  alCerrar: () => void;
  alVerOtraVez: () => void;
}) {
  const me = useMe();
  const ganador = replay.winner === 'A' ? replay.snapshotA : replay.snapshotB;
  const slugMio = useSlugMio(replay, reciente);
  const mio = useBrute(slugMio ?? '', slugMio !== undefined);
  const b = slugMio === undefined ? undefined : mio.data;
  const sinPeleon = me.data !== undefined && me.data.brutes.length === 0;
  const gano = slugMio === undefined ? undefined : ganador.slug === slugMio;
  // El replay no trae los turnos aparte: los dice el evento con que acaba el log.
  const fin = replay.log.at(-1);
  const turnos = fin?.type === 'end' ? fin.turns : null;
  // Quien mira sin peleon en el combate lee "Gana X": la frase no repite el nombre.
  const resumen = useMemo(
    () => resumenDelCombate(replay, { sinGanadorDelante: gano === undefined }),
    [replay, gano],
  );
  const rachas = useMemo(() => lineasDeRachas(replay, slugMio), [replay, slugMio]);

  const propia = rachas.find((l) => l.propia !== undefined)?.propia ?? null;
  const otrasRachas = rachas.filter((l) => l.propia === undefined);
  const progreso = reciente !== null && b !== undefined ? progresoXp(b, reciente) : null;

  // La accion que toca, al pie con el boton dorado; lo que la acompana, debajo y aparte.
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
      accion = <BuscarPelea slug={b.slug} quedan={b.fightsLeftToday} />;
      bajo =
        b.fightsLeftToday === 1
          ? 'Te queda 1 pelea hoy.'
          : `Te quedan ${b.fightsLeftToday} peleas hoy.`;
    } else {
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
      superficie="panel"
      className="fin-modal"
      /*
       * Al dueño se le habla a el: "Ganaste" o "Perdiste". Quien mira sin peleon en
       * el combate lee quien gano.
       */
      titulo={gano === undefined ? `Gana ${ganador.name}` : gano ? 'Ganaste' : 'Perdiste'}
      junto={<SelloRacha racha={propia} />}
      acciones={<EnlacesCombate replay={replay} slugMio={slugMio} iconos />}
      pie={
        <>
          <VerOtraVez alVerOtraVez={alVerOtraVez} />
          {accion !== null && (
            <div className="fin-accion">
              {accion}
              {bajo !== null && <p className="fin-bajo">{bajo}</p>}
            </div>
          )}
        </>
      }
    >
      {/*
       * Lo que decidio el combate, en una frase: es lo unico que ve quien salta al
       * final. Sin frase (combates de puños muy cortos), los turnos.
       */}
      {resumen !== null ? (
        <p className="fin-cronica">{resumen.texto}</p>
      ) : (
        turnos !== null && (
          <p className="fin-cronica">
            Tras {turnos} {turnos === 1 ? 'turno' : 'turnos'}.
          </p>
        )
      )}

      {/* Lo ganado es lo que manda: la barra de experiencia y, si toca, el nivel nuevo. */}
      {progreso !== null && <MedidorFin progreso={progreso} />}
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
        </div>
      )}
    </Modal>
  );
}

/**
 * La barra de experiencia del final (DESIGN.md, Medidor): avanza desde lo que habia
 * hasta lo de ahora. Si completa el nivel, es el momento del juego: la barra se llena,
 * la recorre un destello, saltan chispas, el nivel rueda al siguiente y cae un letrero
 * colgado de la barra. Con «reducir movimiento», todo quieto en su estado final.
 */
function MedidorFin({ progreso: p }: { progreso: ProgresoXp }) {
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
        <strong>+{p.ganada} de experiencia</strong>
        <span>
          {p.sube ? (
            <span className="medidor-fin-completo">Nivel completo</span>
          ) : (
            `${p.despues} de ${p.requerida}: faltan ${p.requerida - p.despues} para el nivel ${p.nivel + 1}`
          )}
        </span>
      </p>
      {p.sube && (
        <div className="letrero-nivel-cuelga">
          <p className="letrero-nivel">
            <span>Sube a</span>
            <strong>¡Nivel {nivelFinal}!</strong>
            <span>Te toca elegir una mejora</span>
          </p>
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
