/**
 * Lo que se ve mientras llega una pagina: su forma, sin datos. Antes era un
 * «Cargando…» suelto, y al llegar los datos todo saltaba de sitio. Usa las clases de
 * la pagina de verdad (`ficha-a`, `rk-panel`), para que las medidas no se separen.
 *
 * Para el lector de pantalla es un aviso de estado; las piezas son decorativas.
 */
import { useLayoutEffect, useState } from 'react';

/** `lista`: todo lo que no tiene forma propia. */
export type FormaEsqueleto = 'lista' | 'ranking' | 'ficha' | 'combate';

/**
 * Cuando se fue la ultima espera. La que sigue a otra (o al arranque de index.html)
 * sale ya: si volviera a esconderse sus 300 ms, quedaria un hueco entre las dos.
 */
let finDeEspera = -Infinity;
const SEGUIDA_MS = 1000;

function vieneDeOtraEspera(): boolean {
  return (
    document.querySelector('.arranque') !== null || performance.now() - finDeEspera < SEGUIDA_MS
  );
}

/** Una linea de texto que aun no ha llegado. */
export function Hueco({ ancho }: { ancho: string }) {
  return <span className="esq-hueco" style={{ width: ancho }} aria-hidden="true" />;
}

function Apartado({ clase }: { clase: string }) {
  return (
    <div>
      <p className="rotulo">
        <Hueco ancho="6rem" />
      </p>
      <div className={clase} />
    </div>
  );
}

function FormaFicha() {
  return (
    <div className="ficha-a">
      <div className="ficha-col">
        <div className="escena ficha-escena" />
      </div>
      <div className="ficha-col">
        <div className="ficha-titulo esq-titulo">
          <div className="ficha-ident">
            <p className="esq-nombre">
              <Hueco ancho="10rem" />
            </p>
            <p className="ficha-bajada">
              <Hueco ancho="9rem" />
            </p>
          </div>
        </div>
        <Apartado clase="pizarra esq-cifras" />
        <Apartado clase="esq-barra" />
        <Apartado clase="esq-caja" />
      </div>
    </div>
  );
}

function SiluetaRival() {
  return (
    // El mismo encuadre que Fighter: toma su alto en cada pantalla.
    <svg viewBox="-58 -128 116 136" height={92}>
      <path d="M-14-113h28q7 0 7 7v24q0 7-7 7h-28q-7 0-7-7v-24q0-7 7-7ZM-22-72h44q6 0 6 6v28q0 4-4 4h-6v4h-36v-4h-6q-4 0-4-4v-28q0-6 6-6ZM-18-27h16v25h-16ZM2-27h16v25h-16Z" />
    </svg>
  );
}

/**
 * Una tarjeta de la arena sin rival: la silueta y sus lineas, con sus medidas. `grande`, la
 * del carrusel (TarjetaRival.tsx), con sus mismas piezas: la cabecera, el peleon entre los
 * sellos y el equipo, las seis filas de cifras y la linea del historial.
 */
export function EsperaRival({ grande = false }: { grande?: boolean }) {
  if (grande) {
    return (
      <div className="rival-ficha rival-espera" aria-hidden="true">
        {/* En lugar del boton que cubre la tarjeta de verdad: pone el borde. */}
        <div className="tarjeta rival-ficha-fondo" />
        <div className="rival-grande">
          <div className="rival-cabeza">
            <strong className="rival-nombre">
              <Hueco ancho="7rem" />
            </strong>
            <span className="rival-nivel">
              <Hueco ancho="3.5rem" />
            </span>
          </div>
          <span className="rival-record">
            <Hueco ancho="9rem" />
          </span>
          <div className="rival-grande-sellos" />
          <div className="rival-figura">
            <SiluetaRival />
          </div>
          <div className="rival-equipo">
            {[0, 1, 2].map((i) => (
              <span key={i} className="rival-equipo-boton rival-equipo-vacio">
                <Hueco ancho="3.5rem" />
              </span>
            ))}
          </div>
          <div className="rival-duelo">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rival-duelo-fila">
                <span className="rival-duelo-etiqueta">
                  <Hueco ancho="3rem" />
                </span>
              </div>
            ))}
          </div>
          <span className="rival-historial" />
        </div>
      </div>
    );
  }
  return (
    <div className="tarjeta rival-espera" aria-hidden="true">
      <div className="ficha-mini">
        <SiluetaRival />
        <div className="rival-datos">
          <strong className="rival-nombre">
            <Hueco ancho="7rem" />
          </strong>
          <span className="apagado">
            <Hueco ancho="8rem" />
          </span>
          <span className="apagado">
            <Hueco ancho="9rem" />
          </span>
          <span className="apagado">
            <Hueco ancho="10rem" />
          </span>
        </div>
      </div>
    </div>
  );
}

/** La franja de tus cifras (TusCifras, con cara) antes de llegar. */
export function EsperaCifras() {
  return (
    <div className="tus-cifras cifras-espera" aria-hidden="true">
      <svg viewBox="0 0 36 36" width={36} height={36}>
        <circle cx="18" cy="18" r="14" />
      </svg>
      <div className="tus-cifras-datos">
        <p className="tus-cifras-quien">
          <strong>
            <Hueco ancho="8rem" />
          </strong>
        </p>
        <p className="tus-cifras-numeros">
          <Hueco ancho="14rem" />
        </p>
      </div>
    </div>
  );
}

/** Las filas del ranking, sin nombres. */
export function ListaVacia({ filas, cabecera }: { filas: number; cabecera?: boolean }) {
  return (
    <div className="rk-panel" aria-hidden="true">
      {cabecera === true && (
        <div className="rk-cabecera">
          <span className="rk-puesto">#</span>
          <span className="rk-nombre">Peleón</span>
          <span className="rk-marcador">Nivel y récord</span>
        </div>
      )}
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="rk-fila esq-fila">
          <Hueco ancho="1.5rem" />
          <Hueco ancho={i % 2 === 0 ? '9rem' : '7rem'} />
          <Hueco ancho="4rem" />
        </div>
      ))}
    </div>
  );
}

export function Esqueleto({ forma }: { forma: FormaEsqueleto }) {
  const [seguida] = useState(vieneDeOtraEspera);
  useLayoutEffect(
    () => () => {
      finDeEspera = performance.now();
    },
    [],
  );
  return (
    <div className={seguida ? 'esqueleto seguida' : 'esqueleto'}>
      <p className="solo-lector" role="status">
        Cargando…
      </p>
      <div aria-hidden="true">
        {forma === 'ficha' && <FormaFicha />}
        {forma === 'lista' && <ListaVacia filas={10} />}
        {forma === 'ranking' && <ListaVacia filas={10} cabecera />}
        {forma === 'combate' && (
          <>
            <div className="marcador esq-marcador" />
            <div className="esq-arena" />
          </>
        )}
      </div>
    </div>
  );
}
