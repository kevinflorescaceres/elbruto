/** La Defensora: solo la lleva, en su copia, el primero de ayer cuando lo atacan. */
import { describe, expect, it } from 'vitest';
import {
  armasQueLleva,
  conArmaDeCampeon,
  createBrute,
  growTo,
  rollLevelUpOptions,
} from './brute.js';
import { ARMA_CAMPEON, getWeapon, WEAPONS } from './catalog.js';
import { mulberry32 } from './prng.js';
import { simulate } from './simulate.js';
import type { Brute } from './types.js';
import { validateLog } from './validate.js';

const peleon = (slug: string, nivel: number): Brute =>
  growTo(createBrute(slug), nivel, mulberry32(7));

describe('conArmaDeCampeon', () => {
  it('anade el arma a una copia, sin tocar al original ni lo que deja en casa', () => {
    const b: Brute = {
      ...peleon('campeon', 5),
      weapons: ['chaira', 'vara'],
      manejo: { enCasa: ['vara'], partida: 'chaira', rotacion: 'nunca' },
    };
    const antes = structuredClone(b);
    const copia = conArmaDeCampeon(b);
    expect(copia.weapons).toEqual(['chaira', 'vara', ARMA_CAMPEON.id]);
    expect(copia.manejo).toEqual({ ...b.manejo, partida: ARMA_CAMPEON.id });
    expect(armasQueLleva(copia)).toEqual(['chaira', ARMA_CAMPEON.id]);
    expect(b).toEqual(antes);
  });

  it('empieza con ella en la mano, tambien quien no tenia armas ni manejo', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { manejo: _, ...b } = { ...peleon(`d${seed}`, 5), weapons: [] };
      const res = simulate(peleon(`a${seed}`, 5), conArmaDeCampeon(b), seed);
      expect(validateLog(res)).toEqual([]);
      const entra = res.log.find((e) => e.type === 'spawn' && e.id === 'B');
      expect(entra, `semilla ${seed}`).toMatchObject({ weapon: ARMA_CAMPEON.id });
    }
  });
});

describe('la Defensora en el catalogo', () => {
  it('se encuentra por su id, pero no es de las que se consiguen', () => {
    expect(getWeapon(ARMA_CAMPEON.id)).toBe(ARMA_CAMPEON);
    expect(WEAPONS).not.toContain(ARMA_CAMPEON);
    for (let seed = 0; seed < 300; seed++) {
      const opciones = rollLevelUpOptions(peleon(`sube${seed}`, 1 + (seed % 20)));
      expect(JSON.stringify(opciones)).not.toContain(ARMA_CAMPEON.id);
    }
  });

  it('entre iguales ayuda a quien defiende, sin pasar del 60 %', () => {
    for (const nivel of [5, 12]) {
      let ganadas = 0;
      const n = 1500;
      for (let seed = 0; seed < n; seed++) {
        const a = growTo(createBrute(`x${seed}`), nivel, mulberry32(seed));
        const b = growTo(createBrute(`y${seed}`), nivel, mulberry32(seed + 9999));
        if (simulate(a, conArmaDeCampeon(b), seed).winner === 'B') ganadas++;
      }
      expect(ganadas / n, `nivel ${nivel}`).toBeGreaterThan(0.51);
      expect(ganadas / n, `nivel ${nivel}`).toBeLessThan(0.6);
    }
  });
});
