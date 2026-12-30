import { describe, expect, it } from 'vitest';
import {
  textoBalance,
  textoDia,
  textoPodioPasado,
  textoPremio,
  textoPuesto,
} from './competenciaAyer.js';

describe('la competencia de ayer', () => {
  it('el balance, en singular y en plural', () => {
    expect(textoBalance({ ganadas: 1, perdidas: 1, puntos: null })).toBe('1 ganada, 1 perdida');
    expect(textoBalance({ ganadas: 5, perdidas: 0, puntos: null })).toBe('5 ganadas, 0 perdidas');
  });

  it('con puntos, van primero', () => {
    expect(textoBalance({ ganadas: 5, perdidas: 1, puntos: 17 })).toBe(
      '17 puntos · 5 ganadas, 1 perdida',
    );
  });

  it('el premio, solo para el podio, y la Defensora, solo para el primero', () => {
    expect(textoPremio({ puesto: 1 })).toMatch(/una pelea más.*Defensora/);
    expect(textoPremio({ puesto: 3 })).toBe('Hoy tiene una pelea más');
    expect(textoPremio({ puesto: 4 })).toBeNull();
    expect(textoPremio({ puesto: null })).toBeNull();
  });

  it('el puesto, si lo tiene', () => {
    expect(textoPuesto({ puesto: 6 })).toBe('Quedó 6.º');
    expect(textoPuesto({ puesto: null })).toBe('Sin puesto');
  });

  it('el dia es el del calendario, sin moverlo la zona horaria', () => {
    expect(textoDia('2026-12-24', '2026-12-24')).toBe('ayer');
    expect(textoDia('2026-12-23', '2026-12-24')).toBe('el miércoles 23');
    const podio = { dia: '2026-12-22', puesto: 2, name: 'El Tila', slug: 'el-tila' };
    expect(textoPodioPasado(podio, '2026-12-24')).toBe('quedó 2.º el martes 22');
  });
});
