import { describe, expect, it } from 'vitest';
import { anchoNombre } from './anchoNombre.js';

describe('anchoNombre', () => {
  it('cuenta letras anchas y estrechas, no caracteres', () => {
    expect(anchoNombre('Willi')).toBeLessThan(anchoNombre('Mamom'));
  });

  it('una tilde no ensancha el nombre, venga compuesta o suelta', () => {
    expect(anchoNombre('Ñato Rufián')).toBe(anchoNombre('Nato Rufian'));
    expect(anchoNombre('Rufi\u0061\u0301n')).toBe(anchoNombre('Rufian'));
  });

  it('lo que no conoce lo cuenta ancho', () => {
    expect(anchoNombre('漢字')).toBe(2);
  });
});
