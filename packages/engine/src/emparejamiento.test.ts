import { describe, expect, it } from 'vitest';
import { elegirRivalDelDia, encajaRivalDelDia, esGigante, puedeAtacar } from './emparejamiento.js';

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

describe('encajaRivalDelDia', () => {
  it('solo los de su nivel y los de uno por delante', () => {
    expect([4, 5, 6, 7, 8].map((n) => encajaRivalDelDia(5, n))).toEqual([
      false,
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('elegirRivalDelDia', () => {
  const candidatos = ['ana', 'beto', 'cata', 'dani', 'eli'];

  it('sin candidatos, nadie', () => {
    expect(elegirRivalDelDia([], 'yo|2026-12-14')).toBeNull();
  });

  it('el mismo dia da el mismo, venga en el orden que venga', () => {
    const uno = elegirRivalDelDia(candidatos, 'yo|2026-12-14');
    expect(candidatos).toContain(uno);
    expect(elegirRivalDelDia([...candidatos].reverse(), 'yo|2026-12-14')).toBe(uno);
  });

  it('cambia de un dia a otro', () => {
    const dias = Array.from({ length: 10 }, (_, i) =>
      elegirRivalDelDia(candidatos, `yo|2026-12-${10 + i}`),
    );
    expect(new Set(dias).size).toBeGreaterThan(1);
  });
});
