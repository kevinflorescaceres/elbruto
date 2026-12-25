import { describe, expect, it } from 'vitest';
import { hayLuces, haySaludo, marcarSaludo } from './navidad.js';
import { marcarVista } from './novedadesVista.js';

function almacen({ conVista = true } = {}) {
  const guardado = new Map<string, string>();
  const a = {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
  };
  if (conVista) marcarVista(a);
  return a;
}

const NAVIDAD = new Date(2026, 11, 25, 12);

describe('el saludo', () => {
  it('sale a quien ya jugo, y una vez visto no vuelve', () => {
    const a = almacen();
    expect(haySaludo(NAVIDAD, a)).toBe(true);
    marcarSaludo(a);
    expect(haySaludo(NAVIDAD, a)).toBe(false);
  });

  it('en la primera visita no sale', () => {
    expect(haySaludo(NAVIDAD, almacen({ conVista: false }))).toBe(false);
  });

  it('dura hasta el 28 de diciembre entero', () => {
    expect(haySaludo(new Date(2026, 11, 28, 23, 59), almacen())).toBe(true);
    expect(haySaludo(new Date(2026, 11, 29), almacen())).toBe(false);
  });

  it('sin almacen, o con uno que lanza, no sale ni rompe nada', () => {
    const roto = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(haySaludo(NAVIDAD, null)).toBe(false);
    expect(haySaludo(NAVIDAD, roto)).toBe(false);
    expect(() => marcarSaludo(roto)).not.toThrow();
  });
});

it('las luces duran hasta el 6 de enero entero', () => {
  expect(hayLuces(NAVIDAD)).toBe(true);
  expect(hayLuces(new Date(2027, 0, 6, 23, 59))).toBe(true);
  expect(hayLuces(new Date(2027, 0, 7))).toBe(false);
});
