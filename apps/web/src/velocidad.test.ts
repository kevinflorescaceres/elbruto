import { describe, expect, it } from 'vitest';
import type { Almacen } from './almacen.js';
import { guardarVelocidad, leerVelocidad, siguienteVelocidad } from './velocidad.js';

function almacen(inicial?: string): Almacen {
  let valor = inicial ?? null;
  return { getItem: () => valor, setItem: (_, v) => void (valor = v) };
}

describe('la velocidad de las peleas', () => {
  it('da la vuelta: ×1, ×2, ×4 y otra vez ×1', () => {
    expect(siguienteVelocidad(1)).toBe(2);
    expect(siguienteVelocidad(2)).toBe(4);
    expect(siguienteVelocidad(4)).toBe(1);
  });

  it('se acuerda de la ultima', () => {
    const a = almacen();
    expect(leerVelocidad(a)).toBe(1);
    guardarVelocidad(4, a);
    expect(leerVelocidad(a)).toBe(4);
  });

  it('con algo raro guardado, o sin almacen, va a ×1', () => {
    for (const raro of ['3', '0', 'x', '']) expect(leerVelocidad(almacen(raro))).toBe(1);
    expect(leerVelocidad(null)).toBe(1);
    const roto: Almacen = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(leerVelocidad(roto)).toBe(1);
    expect(() => guardarVelocidad(2, roto)).not.toThrow();
  });
});
