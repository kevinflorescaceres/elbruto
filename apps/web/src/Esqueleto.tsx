/**
 * Lo que se ve mientras llega una pagina: su forma, sin datos. Antes era un
 * «Cargando…» suelto sobre el muro, y al llegar los datos todo saltaba de sitio.
 * La portada espera tras la ventana con los postigos echados; la ficha, con su marco
 * de madera y el escenario a oscuras (los postigos son de la portada). El hueco
 * de la cabecera lo pone `Pagina` (`esperando`); aqui va lo de debajo.
 *
 * Para el lector de pantalla es un aviso de estado («Cargando…»); las piezas son
 * decorativas. Con "reducir movimiento" no laten.
 */
import { useLayoutEffect, useState } from 'react';
import { Ventana } from './Ventana.js';

/** `lista`: tiras, para el ranking y las paginas de texto. */
export type FormaEsqueleto = 'portada' | 'ficha' | 'lista' | 'combate';

/**
 * Cuando se fue la ultima espera (o el arranque de index.html, que esta en pantalla
 * al cargar este modulo). Una espera que sigue a otra no vuelve a esconderse sus
 * 300 ms: eso era un parpadeo (arranque, hueco, esqueleto, hueco, esqueleto).
 */
let finDeEspera =
  typeof document !== 'undefined' && document.querySelector('.arranque') !== null
    ? performance.now()
    : -Infinity;

const SEGUIDA_MS = 1000;

function Tiras({ n }: { n: number }) {
  return Array.from({ length: n }, (_, i) => <div key={i} className="esq-tira" />);
}

export function Esqueleto({ forma }: { forma: FormaEsqueleto }) {
  const [seguida] = useState(() => performance.now() - finDeEspera < SEGUIDA_MS);
  useLayoutEffect(
    () => () => {
      finDeEspera = performance.now();
    },
    [],
  );
  return (
    <div
      className={['esqueleto', `esqueleto-${forma}`, seguida ? 'seguida' : '']
        .filter(Boolean)
        .join(' ')}
      role="status"
    >
      <span className="solo-lector">Cargando…</span>
      <div className="esq-piezas" aria-hidden>
        {forma === 'portada' && (
          <>
            <div className="esq-cabecera">
              <div className="esq-letrero" />
              <Ventana cerrada className="portada-ventana" />
            </div>
            <div className="esq-panel" />
          </>
        )}
        {forma === 'ficha' && (
          <div className="esq-dos">
            <div className="escena">
              <div className="escena-lienzo" />
            </div>
            <div className="esq-columna">
              <Tiras n={4} />
            </div>
          </div>
        )}
        {forma === 'lista' && <Tiras n={6} />}
        {forma === 'combate' && (
          <>
            <div className="esq-marcador" />
            <div className="esq-escena" />
          </>
        )}
      </div>
    </div>
  );
}
