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

/**
 * Como se reparte la gente por el suelo. `lados`: los bichos, en fila detras de su
 * dueno, que es lo que pide una escena ancha. `delante`: en un telefono en vertical, los
 * bichos van una fila por delante y los peleones esperan mas juntos; asi la escena se ve
 * un 54 % mas grande sin que nada quede fuera ni se mueva la camara. Solo en el 1v1.
 */
export type Formacion = 'lados' | 'delante';

/** Lo que se ve a lo ancho con los bichos delante (`.escena-1v1 .lienzo-combate`, styles.css). */
export const VENTANA_DELANTE = 512;

const franja = (ancho: number) => ({
  izq: (SIZE.width - ancho) / 2,
  der: (SIZE.width + ancho) / 2,
});

/** El alto del lienzo y la franja que se ve siempre, en unidades de escena. */
export const ENCUADRE: Record<Formacion, { alto: number; zona: { izq: number; der: number } }> = {
  lados: { alto: SIZE.height, zona: franja(FRANJA_MOVIL) },
  // Mas suelo por delante, para la fila de los bichos. Lo pinta `delante` (art/escenarios.ts).
  delante: { alto: 504, zona: franja(VENTANA_DELANTE) },
};

/** Un telefono en vertical. La misma consulta que `.escena-1v1 .lienzo-combate` en styles.css. */
export const EN_VERTICAL = '(max-width: 48rem) and (orientation: portrait)';
