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
