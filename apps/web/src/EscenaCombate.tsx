/**
 * El marco del combate: marcador, hueco del lienzo, pie y controles. Sin Pixi a
 * proposito: lo pinta tambien la pagina mientras baja el reproductor, y asi la
 * espera ocupa lo mismo que el combate. Antes era una linea de texto, y al
 * llegar el reproductor todo lo de debajo daba un salto.
 */
import type { ReactNode, Ref } from 'react';
import type { Frase, Pie } from './fightScene.js';
import { IconoAlFinal, IconoOtraVez, IconoPausa, IconoSeguir } from './iconos.js';

/**
 * Marcador en HTML, no dentro del lienzo. En pantalla estrecha el lienzo se
 * recorta por los lados y se llevaba por delante las chapas de los nombres;
 * aqui el marcador mide siempre lo que mide la ventana, y el nombre sale con
 * la tipografia de verdad en vez de con texto rasterizado por Pixi.
 */
function Vida({
  nombre,
  lado,
  barra,
}: {
  nombre: string;
  lado: 'izq' | 'der';
  barra?: Ref<HTMLDivElement>;
}) {
  return (
    <div className={`vida vida-${lado}`}>
      <div className="vida-cubeta">
        <div className="vida-relleno" ref={barra} />
      </div>
      <span className="vida-nombre">{nombre}</span>
    </div>
  );
}

export interface Controles {
  reproduciendo: boolean;
  velocidad: number;
  pausa: () => void;
  acelerar: () => void;
  alFinal: () => void;
  otraVez: () => void;
}

export function EscenaCombate({
  nombres,
  pie,
  frases,
  narracion,
  controles,
  barras,
  lienzo,
  aviso,
  terminado = false,
}: {
  nombres: [string, string];
  /** Lo que se ve bajo el lienzo. */
  pie: string;
  /**
   * Lo que va bajo el lienzo una vez empezado: frases sueltas, cada una del lado
   * de quien la hace. Puede ir vacio: hay acciones que el lienzo cuenta solo.
   */
  frases?: Frase[];
  /** El combate contado entero; sin el, se lee `pie`. */
  narracion?: Pie | null;
  /** Sin controles, los botones salen apagados: la escena aun no esta. */
  controles?: Controles;
  barras?: [Ref<HTMLDivElement>, Ref<HTMLDivElement>];
  lienzo?: Ref<HTMLDivElement>;
  aviso?: ReactNode;
  /** Acabado: en la barra solo queda volver a verlo. */
  terminado?: boolean;
}) {
  const c = controles;
  const apagado = c === undefined;
  return (
    <div>
      <div className="marcador">
        <Vida nombre={nombres[0]} lado="izq" barra={barras?.[0]} />
        <Vida nombre={nombres[1]} lado="der" barra={barras?.[1]} />
      </div>

      <div ref={lienzo} className="lienzo-combate" />

      {/*
       * La barra del reproductor va pegada al lienzo, como el marcador por arriba:
       * los tres son el mismo aparato. Antes eran botones de papel bajo el pie, con
       * la misma pinta que las acciones del juego, y "Repetir" se leia como
       * revancha. Al acabar se queda con el mismo alto y solo "Ver otra vez": si se
       * quitara, todo lo de debajo subiria de golpe, y volveria a bajar al pulsarlo.
       */}
      {terminado && c !== undefined ? (
        <div className="reproductor" role="group" aria-label="Controles del combate">
          <button onClick={c.otraVez}>
            <IconoOtraVez /> Ver otra vez
          </button>
        </div>
      ) : (
        <div className="reproductor" role="group" aria-label="Controles del combate">
          <button disabled={apagado} onClick={c?.pausa}>
            {c === undefined || c.reproduciendo ? (
              <>
                <IconoPausa /> Pausa
              </>
            ) : (
              <>
                <IconoSeguir /> Seguir
              </>
            )}
          </button>
          {/* "×2" se lee "por dos": dicho asi, el lector de pantalla no deletrea la equis. */}
          <button
            disabled={apagado}
            onClick={c?.acelerar}
            aria-label={`Velocidad por ${c?.velocidad ?? 1}`}
            title="Velocidad"
          >
            ×{c?.velocidad ?? 1}
          </button>
          <button disabled={apagado} onClick={c?.alFinal}>
            Ir al final <IconoAlFinal />
          </button>
        </div>
      )}

      {aviso}

      {/* La linea visible se salta lo que ya ensena el lienzo: no es para el lector. */}
      {/* El span es el unico hijo flex: el texto entero se mueve de una pieza. */}
      <p className="combate-pie" aria-hidden="true">
        <span>
          {frases === undefined
            ? pie
            : frases.map((f, i) => (
                <span key={i} className={`frase frase-${f.lado === 'A' ? 'izq' : 'der'}`}>
                  {f.texto}
                </span>
              ))}
        </span>
      </p>

      {/*
       * Se anuncia sola mientras pasa: la narracion es el combate para quien no lo
       * ve. Cada frase es un nodo con su clave, asi que dentro de una accion solo
       * se lee lo que se anade, y vaciarla al cambiar de accion no se anuncia.
       */}
      <p className="solo-lector" aria-live="polite" aria-relevant="additions">
        {narracion != null && narracion.narracion.length > 0 ? (
          narracion.narracion.map((frase, i) => (
            <span key={`${narracion.accion}-${i}`}>{frase} </span>
          ))
        ) : (
          <span key={`espera-${pie}`}>{pie}</span>
        )}
      </p>
    </div>
  );
}
