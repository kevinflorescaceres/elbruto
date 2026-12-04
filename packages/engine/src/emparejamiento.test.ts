import { describe, expect, it } from 'vitest';
import { esGigante, puedeAtacar } from './emparejamiento.js';

describe('puedeAtacar', () => {
  it('admite de -1 a +3', () => {
    for (const d of [-1, 0, 1, 2, 3]) expect(puedeAtacar(10, 10 + d)).toBe(true);
  });

  it('rechaza -2 y +4', () => {
    expect(puedeAtacar(10, 8)).toBe(false);
    expect(puedeAtacar(10, 14)).toBe(false);
  });

  it('no es simetrico', () => {
    expect(puedeAtacar(5, 8)).toBe(true);
    expect(puedeAtacar(8, 5)).toBe(false);
  });
});

describe('esGigante', () => {
  it('desde dos niveles arriba', () => {
    expect(esGigante(5, 6)).toBe(false);
    expect(esGigante(5, 7)).toBe(true);
    expect(esGigante(5, 8)).toBe(true);
    expect(esGigante(5, 3)).toBe(false);
  });
});
