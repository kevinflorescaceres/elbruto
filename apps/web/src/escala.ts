/**
 * El tamano del lienzo y la escala de los actores, sin Pixi: el guion
 * (`fightScene.ts`), que es puro, los necesita para repartir el suelo.
 */
export const SIZE = { width: 1440, height: 420 };

/**
 * Cuanto se agranda al peleon dentro del lienzo. El rig mide ~128 px: a escala
 * 1 ocupaba el 30% del alto y dejaba medio cuadro de color plano encima.
 *
 * A 1.75 mide 224 px, algo mas de la mitad del alto. El numero va atado al
 * ancho del lienzo: al pasar de 900 a 1440 unidades, la misma pantalla reparte
 * menos pixeles por unidad y con 1.45 los peleones volvian a verse pequenos.
 */
export const ESCALA_ACTOR = 1.75;

/**
 * Lo que se ve del lienzo en movil: la franja central de 788 unidades (ver
 * `.lienzo-combate` en `styles.css`, que fija la altura y con ella el recorte).
 * Lo que tenga que leerse siempre, como el nombre de un bicho, cabe aqui dentro.
 */
const FRANJA_MOVIL = 788;
export const ZONA_SEGURA = {
  izq: (SIZE.width - FRANJA_MOVIL) / 2,
  der: (SIZE.width + FRANJA_MOVIL) / 2,
};
