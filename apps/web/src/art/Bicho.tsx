/**
 * Un bicho dibujado como SVG normal, para la subida de nivel y la ficha. Son las
 * mismas formas que pinta el combate (`formasMascota`), a su tamano relativo: el
 * jabali sale mas grande que el chucho tambien aqui.
 */
import { cajaMascota, COLORES_MASCOTA, formasMascota, GROSOR } from './parts.js';
import { Piezas } from './Fighter.js';

/** Lo que `Fighter` deja por debajo de los pies en su viewBox: asi apoyan en la misma linea. */
const BAJO_LOS_PIES = 8;

/**
 * `escala` va en px de pantalla por unidad de dibujo. Para ponerlo junto a un
 * `Fighter`, la misma que el: su `height` entre 136, el alto de su viewBox.
 */
export function Bicho({ id, escala }: { id: string; escala: number }) {
  const caja = cajaMascota(id);
  const aire = GROSOR;
  const x = -caja.detras - aire;
  const y = -caja.alto - aire;
  const ancho = caja.detras + caja.delante + aire * 2;
  const alto = caja.alto + aire + BAJO_LOS_PIES;
  return (
    <svg
      className="bicho"
      viewBox={`${x} ${y} ${ancho} ${alto}`}
      width={ancho * escala}
      height={alto * escala}
      aria-hidden
    >
      <Piezas shapes={formasMascota(id)} colors={COLORES_MASCOTA} />
    </svg>
  );
}
