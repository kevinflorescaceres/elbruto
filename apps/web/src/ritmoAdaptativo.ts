/**
 * Resolucion adaptativa del lienzo del combate. En un movil flojo, si el ritmo
 * se queda por debajo del umbral durante una ventana entera, se pide bajar la
 * resolucion un escalon. Nunca se vuelve a subir en el mismo combate: subir y
 * bajar cada pocos segundos se ve peor que quedarse un poco mas blando.
 *
 * Puro: recibe lo que tarda cada fotograma y devuelve la rebaja nueva, o null.
 */

export interface OpcionesRitmo {
  /** Por debajo de esto, la ventana cuenta como lenta. */
  umbralFps: number;
  /** Cuanto tiempo seguido hay que ir lento antes de bajar. */
  ventanaMs: number;
  /** Lo que se multiplica la rebaja en cada escalon. */
  escalon: number;
  /** La rebaja mas honda: de aqui no se baja aunque siga lento. */
  suelo: number;
  /** Un fotograma mas largo que esto puede ser una pausa (pestana oculta, montaje). */
  hueco: number;
  /** Lo es si ademas tarda tantas veces mas que los de antes; si no, el equipo va asi de lento. */
  salto: number;
}

export const RITMO: OpcionesRitmo = {
  umbralFps: 40,
  ventanaMs: 3000,
  escalon: 0.75,
  suelo: 0.5,
  hueco: 250,
  salto: 3,
};

export interface VigiaDeRitmo {
  /** Un fotograma de `ms`. Devuelve la rebaja nueva (0..1] si toca bajar. */
  fotograma(ms: number): number | null;
  /** Lo que se multiplica la resolucion que tocaria a la vista. */
  readonly rebaja: number;
}

export function vigiaDeRitmo(opciones: OpcionesRitmo = RITMO): VigiaDeRitmo {
  let rebaja = 1;
  let tiempo = 0;
  let fotogramas = 0;
  // Los dos ultimos, el mas viejo primero. Al empezar no hay con que comparar: lo largo es montaje.
  let previos: [number, number] = [0, 0];
  return {
    get rebaja() {
      return rebaja;
    },
    fotograma(ms) {
      const pausa = ms > opciones.hueco && ms > opciones.salto * Math.min(...previos);
      previos = [previos[1], ms];
      // Tras una pausa la ventana empieza de cero: lo de antes no dice nada.
      if (pausa) {
        tiempo = 0;
        fotogramas = 0;
        return null;
      }
      tiempo += ms;
      fotogramas++;
      if (tiempo < opciones.ventanaMs) return null;
      const fps = (fotogramas * 1000) / tiempo;
      tiempo = 0;
      fotogramas = 0;
      if (fps >= opciones.umbralFps || rebaja <= opciones.suelo) return null;
      rebaja = Math.max(opciones.suelo, rebaja * opciones.escalon);
      return rebaja;
    },
  };
}
