/**
 * Las peleas de hoy que merece la pena ver: un batacazo (gana el de menos nivel
 * contra un gigante) y una racha cortada. Solo elige que ensenar en la portada:
 * no decide nada del juego, y los criterios salen del motor.
 */
import { esGigante, rachaCortada } from '@camorra/engine';
import type { Destacada } from '@camorra/shared';

export const DESTACADAS_MAX = 3;

export interface PeleaDelDia {
  id: string;
  createdAt: Date;
  ganoA: boolean;
  a: { name: string; slug: string; level: number; isBot: boolean };
  b: { name: string; slug: string; level: number; isBot: boolean };
  rachaAntesA: number;
  rachaAntesB: number;
}

interface Candidata {
  destacada: Destacada;
  /** Lo que mide: niveles de diferencia o largo de la racha cortada. */
  peso: number;
  createdAt: Date;
}

function candidatas(pelea: PeleaDelDia): Candidata[] {
  const [ganador, perdedor] = pelea.ganoA ? [pelea.a, pelea.b] : [pelea.b, pelea.a];
  // Entre dos bots no le interesa a nadie.
  if (ganador.isBot && perdedor.isBot) return [];
  const lados = {
    id: pelea.id,
    ganador: { name: ganador.name, slug: ganador.slug, level: ganador.level },
    perdedor: { name: perdedor.name, slug: perdedor.slug, level: perdedor.level },
  };
  const salen: Candidata[] = [];
  if (esGigante(ganador.level, perdedor.level)) {
    salen.push({
      destacada: { ...lados, tipo: 'batacazo', racha: null },
      peso: perdedor.level - ganador.level,
      createdAt: pelea.createdAt,
    });
  }
  const cortada = rachaCortada(false, pelea.ganoA ? pelea.rachaAntesB : pelea.rachaAntesA);
  if (cortada !== null) {
    salen.push({
      destacada: { ...lados, tipo: 'racha', racha: cortada },
      peso: cortada,
      createdAt: pelea.createdAt,
    });
  }
  return salen;
}

/** Cuantos batacazos y rachas cortadas hubo: los mismos que optan a destacada. */
export function contarDestacables(peleas: PeleaDelDia[]): {
  batacazos: number;
  rachasCortadas: number;
} {
  const tipos = peleas.flatMap(candidatas).map((c) => c.destacada.tipo);
  return {
    batacazos: tipos.filter((t) => t === 'batacazo').length,
    rachasCortadas: tipos.filter((t) => t === 'racha').length,
  };
}

const mejorPrimero = (x: Candidata, y: Candidata): number =>
  y.peso - x.peso || y.createdAt.getTime() - x.createdAt.getTime();

/**
 * Primero el mejor de cada tipo, para que haya de los dos; luego el resto por
 * peso. Una pelea sale una sola vez aunque sea batacazo y racha a la vez.
 */
export function elegirDestacadas(peleas: PeleaDelDia[]): Destacada[] {
  const todas = peleas.flatMap(candidatas).sort(mejorPrimero);
  const orden = [
    ...(['batacazo', 'racha'] as const)
      .map((tipo) => todas.find((c) => c.destacada.tipo === tipo))
      .filter((c) => c !== undefined)
      .sort(mejorPrimero),
    ...todas,
  ];
  const elegidas: Destacada[] = [];
  for (const c of orden) {
    if (elegidas.length === DESTACADAS_MAX) break;
    if (elegidas.some((e) => e.id === c.destacada.id)) continue;
    elegidas.push(c.destacada);
  }
  return elegidas;
}
