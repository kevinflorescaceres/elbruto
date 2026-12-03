import { describe, expect, it } from 'vitest';
import { parejasParejas, puedeIrAl2v2, sumasParejas } from './equipos.js';

describe('2v2: quien entra y contra quien', () => {
  it('hace falta nivel 3 y ninguna mejora pendiente', () => {
    expect(puedeIrAl2v2(2, false)).toBe(false);
    expect(puedeIrAl2v2(3, false)).toBe(true);
    expect(puedeIrAl2v2(9, true)).toBe(false);
  });

  it('las sumas de nivel pueden separarse hasta 2', () => {
    expect(sumasParejas(10, 12)).toBe(true);
    expect(sumasParejas(10, 8)).toBe(true);
    expect(sumasParejas(10, 13)).toBe(false);
  });

  it('devuelve solo las parejas que caen en rango', () => {
    const p = (level: number) => ({ level });
    const [a, b, c] = [p(3), p(4), p(10)];
    expect(parejasParejas(7, [a, b, c])).toEqual([[a, b]]);
    expect(parejasParejas(14, [a, b, c])).toEqual([
      [a, c],
      [b, c],
    ]);
    expect(parejasParejas(30, [a, b, c])).toEqual([]);
  });
});
