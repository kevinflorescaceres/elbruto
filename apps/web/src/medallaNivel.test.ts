import { describe, expect, it } from 'vitest';
import { ESCALONES, formaDe, puntas } from './medallaNivel.js';

describe('formaDe', () => {
  it('cambia justo al llegar a cada escalon', () => {
    for (const [i, { desde, forma }] of ESCALONES.entries()) {
      expect(formaDe(desde)).toBe(forma);
      if (i > 0) expect(formaDe(desde - 1)).toBe(ESCALONES[i - 1]!.forma);
    }
  });

  it('no se acaba por arriba ni repite forma', () => {
    expect(formaDe(99)).toBe('sol');
    expect(new Set(ESCALONES.map((e) => e.forma)).size).toBe(ESCALONES.length);
  });
});

describe('puntas', () => {
  it('da un vertice por lado, o dos por punta en una estrella', () => {
    expect(puntas(6, 11).split(' ')).toHaveLength(6);
    expect(puntas(8, 11, 8).split(' ')).toHaveLength(16);
    expect(puntas(6, 11).split(' ')[0]).toBe('0.00,-11.00');
  });
});
