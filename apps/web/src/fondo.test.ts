import { describe as group, expect, it } from 'vitest';
import { fondoActual, fondoDeLaHora } from './fondo.js';

group('fondo de la hora', () => {
  it('cada franja empieza en su hora y acaba justo antes de la siguiente', () => {
    expect(fondoDeLaHora(5)).toBe('noche');
    expect(fondoDeLaHora(6)).toBe('amanecer');
    expect(fondoDeLaHora(10)).toBe('amanecer');
    expect(fondoDeLaHora(11)).toBe('azulejo');
    expect(fondoDeLaHora(16)).toBe('azulejo');
    expect(fondoDeLaHora(17)).toBe('atardecer');
    expect(fondoDeLaHora(20)).toBe('atardecer');
    expect(fondoDeLaHora(21)).toBe('noche');
    expect(fondoDeLaHora(0)).toBe('noche');
  });

  it('con el fondo fijo es el muro, sea la hora que sea', () => {
    expect(fondoActual(true, new Date(2026, 11, 13, 12))).toBe('muro');
    expect(fondoActual(false, new Date(2026, 11, 13, 12))).toBe('azulejo');
  });
});
