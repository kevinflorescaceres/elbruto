import type { Hoy } from '@camorra/shared';
import { cifrasDeHoy } from './portada.js';

/** El dia en cuatro cifras. Batacazos y rachas cortadas llevan a «Para ver», justo debajo. */
export function HoyEnNumeros({ hoy }: { hoy: Hoy }) {
  const cifras = cifrasDeHoy(hoy);
  if (cifras.length === 0) return null;
  return (
    <section className="hoy-bloque" aria-labelledby="hoy-numeros">
      <h2 id="hoy-numeros">Hoy, en números</h2>
      <ul className="pizarra hoy-numeros">
        {cifras.map(({ valor, texto, enlaza }) => {
          const cifra = (
            <>
              <b>{valor}</b> <span>{texto}</span>
            </>
          );
          return <li key={texto}>{enlaza ? <a href="#hoy-para-ver">{cifra}</a> : cifra}</li>;
        })}
      </ul>
    </section>
  );
}
