import { describe, expect, it } from 'vitest';
import { createBrute, growTo } from './brute.js';
import { mulberry32 } from './prng.js';
import { simulate } from './simulate.js';
import type { Brute } from './types.js';

/**
 * Huella del 1v1. El motor de equipos comparte el nucleo con `simulate`, y el 1v1
 * debe seguir dando logs identicos: si cambia, cambian las reglas y sube ENGINE_VERSION.
 * El valor se saca del motor 10 (en el primer turno no se cambia ni se lanza el arma). La
 * version no entra en la huella: el 11 trae la Defensora sin tocar las reglas.
 *
 * Los peleones salen de `growTo`, asi que tambien cambia si cambian las opciones
 * de subir de nivel, sin que cambie el combate (paso con el motor 7 al dejar de
 * ofrecer bichos que no se pueden pagar, y con el 9 al elegir donde van los puntos del arma).
 */
const HUELLA_MOTOR_10 = '19ff7e14';

/** FNV-1a de 32 bits: basta para notar cualquier cambio en un log. */
function fnv1a(texto: string, h = 0x811c9dc5): number {
  let hash = h;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

const BICHOS = [['mastin'], ['chucho'], ['jabali', 'chucho']];

function peleon(nombre: string, nivel: number, seed: number, conBichos: boolean): Brute {
  const base = growTo(createBrute(nombre), nivel, mulberry32(seed));
  if (!conBichos) return base;
  return { ...base, pets: [...base.pets, ...(BICHOS[seed % BICHOS.length] ?? [])] };
}

describe('simulate 1v1', () => {
  it('da los mismos logs que el motor 10', () => {
    let hash = 0x811c9dc5;
    for (let seed = 0; seed < 600; seed++) {
      const nivel = (seed % 30) + 1;
      const a = peleon(`dorado-${seed}-a`, nivel, seed * 2, seed % 3 === 0);
      const b = peleon(`dorado-${seed}-b`, nivel, seed * 2 + 1, seed % 4 === 0);
      hash = fnv1a(JSON.stringify({ ...simulate(a, b, seed * 97 + 13), engineVersion: 10 }), hash);
    }
    expect(hash.toString(16)).toBe(HUELLA_MOTOR_10);
  });
});
