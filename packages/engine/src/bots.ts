/**
 * Como crecen los bots del seed. Con `growTo` eligen a cara o cruz, y un jugador
 * que elige con cabeza les ganaba el 60-70% a partir de nivel 2. Aqui eligen
 * como ese jugador: prueban cada opcion (y donde van los puntos del arma) contra rivales de su nivel y se
 * quedan con la que mas gana.
 *
 * Vive en su propio archivo porque necesita `simulate`, que ya importa de
 * `brute.ts`: meterlo alli seria una importacion circular.
 */
import {
  applyLevelUpOption,
  createBrute,
  entregarArma,
  growTo,
  rollLevelUpOptions,
  STATS,
} from './brute.js';
import { hashString, mulberry32, randInt, type Rng } from './prng.js';
import { simulate } from './simulate.js';
import type { Brute } from './types.js';

/** Rivales de prueba por nivel y combates contra cada uno. 16 simulaciones por camino. */
const RIVALES = 8;
const COMBATES = 2;

/**
 * Rivales de referencia: peleones que crecen al azar, como la poblacion media.
 * Salen de nombres fijos, asi que son siempre los mismos para un nivel dado.
 */
function rivalesDeNivel(level: number): Brute[] {
  return Array.from({ length: RIVALES }, (_, i) => {
    const base = createBrute(`referencia ${level} ${i}`);
    return growTo(base, level, mulberry32(hashString(`referencia:${base.slug}`)));
  });
}

function victorias(peleon: Brute, rivales: readonly Brute[], rng: Rng): number {
  let gana = 0;
  for (const rival of rivales) {
    for (let k = 0; k < COMBATES; k++) {
      // Un combate de cada lado: el que empieza tiene una ligera ventaja.
      const lado = k % 2 === 0;
      const seed = randInt(rng, 0, 2 ** 30);
      const res = lado ? simulate(peleon, rival, seed) : simulate(rival, peleon, seed);
      if ((res.winner === 'A') === lado) gana += 1;
    }
  }
  return gana;
}

/**
 * Lo que puede salir de una subida: cada mejora y, si trae un arma, cada estadistica que
 * podria subir. En los niveles que entregan un arma, tambien con cada sitio para sus puntos.
 */
function caminos(brute: Brute): Brute[] {
  const level = brute.level + 1;
  const conMejora = rollLevelUpOptions(brute).flatMap((option) =>
    option.type === 'weapon'
      ? STATS.map((punto) => applyLevelUpOption(brute, option, punto))
      : [applyLevelUpOption(brute, option)],
  );
  return conMejora.flatMap((b) => {
    const conArma = STATS.map((punto) => entregarArma({ ...b, level }, punto));
    // Sin arma que entregar, las cuatro son la misma.
    return conArma[0]?.weapons.length === b.weapons.length ? conArma.slice(0, 1) : conArma;
  });
}

/** Sube a un bot hasta `targetLevel` quedandose en cada nivel con el camino que mas gana. */
export function growBot(brute: Brute, targetLevel: number, rng: Rng): Brute {
  const rivales = new Map<number, Brute[]>();
  let next = brute;
  while (next.level < targetLevel) {
    const level = next.level + 1;
    if (!rivales.has(level)) rivales.set(level, rivalesDeNivel(level));
    const contra = rivales.get(level) ?? [];

    // A igualdad, la primera: es la de estadistica, la que nunca estorba.
    let mejor: { brute: Brute; gana: number } | undefined;
    for (const candidato of caminos(next)) {
      const gana = victorias(candidato, contra, rng);
      if (mejor === undefined || gana > mejor.gana) mejor = { brute: candidato, gana };
    }
    if (mejor === undefined) break;
    next = mejor.brute;
  }
  return next;
}
