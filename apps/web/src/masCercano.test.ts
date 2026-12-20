import { describe, expect, it } from 'vitest';
import { masCercano } from './masCercano.js';

describe('masCercano', () => {
  it('elige el centro mas proximo, a un lado o al otro', () => {
    expect(masCercano([-300, 20, 340], 0)).toBe(1);
    expect(masCercano([-20, 300], 0)).toBe(0);
    expect(masCercano([-400, -90, 60], 0)).toBe(2);
  });

  it('en un empate se queda con el primero', () => {
    expect(masCercano([-50, 50], 0)).toBe(0);
  });

  it('sin tarjetas devuelve 0', () => {
    expect(masCercano([], 100)).toBe(0);
  });
});
