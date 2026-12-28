import { describe, expect, it } from 'vitest';
import { paraElAzar, textoHistorial } from './rivalDetalle.js';

describe('paraElAzar', () => {
  const nuevo = { slug: 'nuevo', vencidoHoy: false };
  const vencido = { slug: 'vencido', vencidoHoy: true };

  it('deja fuera a los ya vencidos hoy', () => {
    expect(paraElAzar([vencido, nuevo])).toEqual([nuevo]);
  });

  it('si no queda nadie mas, valen', () => {
    expect(paraElAzar([vencido])).toEqual([vencido]);
    expect(paraElAzar([])).toEqual([]);
  });
});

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
