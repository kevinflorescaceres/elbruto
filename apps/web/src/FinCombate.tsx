/**
 * El final del combate: el modal que cae al acabar y lo que comparte con el 2v2.
 */
import { AvisarPeleas } from './AvisarPeleas.js';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
}: {
  replay: FightReplay;
  slugMio: string | undefined;
}) {
  // Al dueño, el otro: es a quien quiere mirar, sobre todo si acaba de perder.
  // A quien mira sin peleon, B como siempre: el ganador desvelaria el final.
  const rival = slugMio === replay.snapshotB.slug ? replay.snapshotA : replay.snapshotB;
  return (
    <div className="fila enlaces-combate">
      <CompartirEnlace
        url={enlaceDelCombate(window.location.origin, replay.id)}
        titulo={`${replay.snapshotA.name} contra ${replay.snapshotB.name}`}
        texto={`${replay.snapshotA.name} contra ${replay.snapshotB.name}. ¿Quién ganó?`}
        dondeCopiar="de la barra de direcciones"
        textos={{ compartir: 'Compartir el combate', copiar: 'Copiar el enlace del combate' }}
        discreto
      >
        <Link to={`/b/${rival.slug}`}>Ver a {rival.name}</Link>
      </CompartirEnlace>
    </div>
  );
}

/**
 * El estado del final, igual en el 1v1 y el 2v2: el modal se abre cada vez que el
 * combate acaba (o se salta al final) y, una vez visto, la pagina deja un boton
 * para reabrirlo. `otraVez` lo rellena el reproductor.
 */
export function useFinCombate() {
  const [terminado, setTerminado] = useState(false);
  const [yaTermino, setYaTermino] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const otraVez = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!terminado) return;
    setYaTermino(true);
    setAbierto(true);
  }, [terminado]);
  return {
    alTerminar: setTerminado,
    yaTermino,
    abierto,
    abrir: useCallback(() => setAbierto(true), []),
    cerrar: useCallback(() => setAbierto(false), []),
    otraVez,
    verOtraVez: useCallback(() => otraVez.current?.(), []),
  };
}

/** Lo que queda en la pagina al cerrar el modal: el boton para volver a abrirlo. */
export function VerResultado({ abrir }: { abrir: () => void }) {
  return (
    <p className="ver-resultado">
      <button type="button" className="boton" onClick={abrir}>
        Ver el resultado
      </button>
    </p>
  );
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
 * ganado y la accion que toca. Al cerrarlo, la pagina deja un boton para reabrirlo.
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

  // La accion que toca, al pie con el boton dorado; lo que la acompana, debajo y aparte.
  let accion: ReactNode = null;
  let estado: ReactNode = null;
  if (b !== undefined) {
    if (b.pendingLevelUp) {
      accion = (
        <Link to={`/b/${b.slug}/level-up`} className="boton principal">
          Elegir mejora
        </Link>
      );
    } else if (b.fightsLeftToday > 0) {
      accion = <BuscarPelea slug={b.slug} quedan={b.fightsLeftToday} />;
      estado =
        b.fightsLeftToday === 1
          ? 'Te queda 1 pelea hoy.'
          : `Te quedan ${b.fightsLeftToday} peleas hoy.`;
    } else {
      estado = (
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
      pie={
        <>
          <VerOtraVez alVerOtraVez={alVerOtraVez} />
          {accion}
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
      {(reciente !== null || rachas.length > 0) && (
        <ul className="fin-logros">
          {reciente !== null && <li>+{reciente.xpGained} de experiencia</li>}
          {reciente?.leveledUp === true && b !== undefined && (
            <li className="fin-logro-nivel">¡Sube a nivel {b.level}!</li>
          )}
          {rachas.map((l) => (
            <li key={l.texto} className={l.tono === 'logro' ? 'fin-logro-racha' : undefined}>
              {l.texto}
            </li>
          ))}
        </ul>
      )}
      {estado !== null && <p className="fin-estado">{estado}</p>}
      {b !== undefined && !b.pendingLevelUp && b.fightsLeftToday <= 0 && (
        <AvisarPeleas modo="boton" />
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

      <EnlacesCombate replay={replay} slugMio={slugMio} />
    </Modal>
  );
}
