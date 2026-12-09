/**
 * Un bicho dibujado como SVG normal, para la subida de nivel y la ficha. Son las
 * mismas formas que pinta el combate (`formasMascota`), a su tamano relativo: el
 * jabali sale mas grande que el chucho tambien aqui.
 */
import { cajaMascota, COLORES_MASCOTA, formasMascota, GROSOR } from './parts.js';
import { Piezas } from './Fighter.js';

/** Lo que `Fighter` deja por debajo de los pies en su viewBox: asi apoyan en la misma linea. */
const BAJO_LOS_PIES = 8;

/** El viewBox del bicho, en unidades de dibujo. Tambien sirve para reservarle sitio. */
export function medidaBicho(id: string, echado = false) {
  const caja = cajaMascota(id, echado);
  const aire = GROSOR;
  return {
    x: -caja.detras - aire,
    y: -caja.alto - aire,
    ancho: caja.detras + caja.delante + aire * 2,
    alto: caja.alto + aire + BAJO_LOS_PIES,
  };
}

/**
 * `escala` va en px de pantalla por unidad de dibujo. Para ponerlo junto a un
 * `Fighter`, la misma que el: su `height` entre 136, el alto de su viewBox.
 */
export function Bicho({
  id,
  escala,
  echado = false,
}: {
  id: string;
  escala: number;
  /** Tumbado sobre la barriga, como descansa a los pies de su peleon en la ficha. */
  echado?: boolean;
}) {
  const { x, y, ancho, alto } = medidaBicho(id, echado);
  return (
    <svg
      className="bicho"
      viewBox={`${x} ${y} ${ancho} ${alto}`}
      width={ancho * escala}
      height={alto * escala}
      aria-hidden
    >
      <Piezas shapes={formasMascota(id, echado)} colors={COLORES_MASCOTA} />
    </svg>
  );
}
