import { describe, expect, it } from 'vitest';
import { nombresCortos, textoHistorial, textoPuesto } from './rivalDetalle.js';

describe('textoHistorial', () => {
  it('sin historial o con la racha a cero, nada', () => {
    expect(textoHistorial(null)).toBeNull();
    expect(textoHistorial(0)).toBeNull();
  });

  it('a tu favor', () => {
    expect(textoHistorial(1)).toBe('Le ganaste la última');
    expect(textoHistorial(3)).toBe('Le has ganado las últimas 3');
  });

  it('en tu contra', () => {
    expect(textoHistorial(-1)).toBe('Te ganó la última');
    expect(textoHistorial(-4)).toBe('Te ha ganado las últimas 4');
  });
});

describe('nombresCortos', () => {
  it('pocos, todos', () => {
    expect(nombresCortos([])).toBe('');
    expect(nombresCortos(['A', 'B'])).toBe('A, B');
    expect(nombresCortos(['A', 'B', 'C'])).toBe('A, B, C');
  });

  it('muchos, los tres primeros y cuántos más', () => {
    expect(nombresCortos(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C y 2 más');
    expect(nombresCortos(['A', 'B', 'C', 'D'])).toBe('A, B, C y 1 más');
  });
});

describe('textoPuesto', () => {
  it('con puesto, el ordinal de hoy; sin el, nada', () => {
    expect(textoPuesto(4)).toBe('4.º del día');
    expect(textoPuesto(null)).toBeNull();
  });
});
