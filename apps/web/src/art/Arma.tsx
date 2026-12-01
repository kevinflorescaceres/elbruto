/**
 * Un arma suelta, como SVG normal, para el glosario. Son las mismas formas que lleva
 * el peleon en la mano (`formasArmaSuelta`), a su largo: el chuzo sale mas largo que
 * la chaira tambien aqui.
 */
import { cajaFormas, COLORES_ARMA, formasArmaSuelta, GROSOR } from './parts.js';
import { Piezas } from './Fighter.js';

/** `escala` va en px de pantalla por unidad de dibujo, como en `Bicho`. */
/** El viewBox del arma, en unidades de dibujo. Tambien sirve para reservarle sitio. */
export function medidaArma(id: string) {
  const caja = cajaFormas(formasArmaSuelta(id));
  // El trazo de tinta sale media linea por fuera de la ruta: sin este aire se recorta.
  const aire = GROSOR;
  return {
    x: caja.x - aire,
    y: caja.y - aire,
    ancho: caja.ancho + aire * 2,
    alto: caja.alto + aire * 2,
  };
}

export function Arma({ id, escala }: { id: string; escala: number }) {
  const { x, y, ancho, alto } = medidaArma(id);
  return (
    <svg
      className="arma"
      viewBox={`${x} ${y} ${ancho} ${alto}`}
      width={ancho * escala}
      height={alto * escala}
      aria-hidden
    >
      <Piezas shapes={formasArmaSuelta(id)} colors={COLORES_ARMA} />
    </svg>
  );
}
