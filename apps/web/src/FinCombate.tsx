/**
 * El final del combate. Antes era "Se acabó en N turnos." en gris y un boton de
 * "Seguir": quien ganaba solo se veia en el lienzo (un lector de pantalla no se
 * enteraba), y el dueno tenia que volver a la ficha a buscar que hacer. Ahora el
 * resultado va en texto, y debajo una sola accion: la que toca.
 */
import { AvisarPeleas } from './AvisarPeleas.js';
import { useMemo, type Ref } from 'react';
import { Link } from 'react-router';
import type { FightReplay } from '@camorra/shared';
import { useBrute, useMe } from './hooks.js';
import { BuscarPelea } from './ui.js';
import { CompartirEnlace } from './CompartirEnlace.js';
import { Cuenta } from './Cuenta.js';
import { resumenDelCombate } from './fightLines.js';
import { CrearAqui } from './CrearPeleon.js';
import { lineasDeRachas } from './rachas.js';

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

export function FinCombate({
  replay,
  reciente,
  refTitulo,
}: {
  replay: FightReplay;
  reciente: ResultadoReciente | null;
  /** Para llevar el foco al resultado cuando se quita la barra del reproductor. */
  refTitulo?: Ref<HTMLHeadingElement>;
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

  return (
    <section className="tarjeta fin" aria-labelledby="fin-titulo">
      {/* Se anuncia al aparecer: es lo que el lienzo no puede decir. */}
      <div role="status">
        {/*
         * Al dueño se le habla a el: "Ganaste" o "Perdiste". Antes leia "Gana
         * <rival>" (lo mismo que el cartel del lienzo) y tenia que cruzarlo con una
         * pastilla de "Perdió" para saber que le habia pasado. Quien mira sin
         * peleon en el combate sigue leyendo quien gano.
         */}
        <h2 id="fin-titulo" className="fin-titulo" ref={refTitulo} tabIndex={-1}>
          {gano === undefined ? `Gana ${ganador.name}` : gano ? 'Ganaste' : 'Perdiste'}
        </h2>
        {/*
         * Lo que decidio el combate, en una frase: es lo unico que ve quien salta
         * al final. Antes era "Tras N turnos.", en gris, y no contaba nada.
         */}
        {resumen !== null ? (
          <p className="fin-cronica">{resumen.texto}</p>
        ) : (
          turnos !== null && (
            <p className="apagado fin-turnos">
              Tras {turnos} {turnos === 1 ? 'turno' : 'turnos'}.
            </p>
          )
        )}
        {reciente !== null && (
          <p className="fin-resumen">
            <span>+{reciente.xpGained} de experiencia</span>
            {reciente.leveledUp && b !== undefined && (
              <strong className="fin-nivel">¡Sube a nivel {b.level}!</strong>
            )}
          </p>
        )}
        {rachas.length > 0 && (
          <ul className="fin-rachas">
            {rachas.map((l) => (
              <li key={l.texto} className={l.tono === 'logro' ? 'fin-racha-logro' : 'apagado'}>
                {l.texto}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="fila fin-acciones">
        {b !== undefined &&
          (b.pendingLevelUp ? (
            <Link to={`/b/${b.slug}/level-up`} className="boton principal">
              Elegir mejora
            </Link>
          ) : b.fightsLeftToday > 0 ? (
            <>
              <BuscarPelea slug={b.slug} quedan={b.fightsLeftToday} />
              <span className="apagado">
                {b.fightsLeftToday === 1
                  ? 'Te queda 1 pelea hoy.'
                  : `Te quedan ${b.fightsLeftToday} peleas hoy.`}
              </span>
            </>
          ) : (
            <>
              <span className="apagado">
                Por hoy se acabó. Vuelven en <Cuenta hasta={b.nextResetAt} />.
              </span>
              <AvisarPeleas modo="boton" />
            </>
          ))}
      </div>

      {/*
       * Quien llega por el enlace y no tiene peleon: su accion es crear el suyo,
       * aqui, en el sitio donde el dueño tiene "Buscar pelea". Antes era otra
       * tarjeta debajo, fuera de la primera pantalla, y lo unico con peso en esta
       * era copiar el enlace de un combate ajeno.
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
    </section>
  );
}
