import { LOGROS } from '@camorra/engine';
import { expect, it } from 'vitest';
import { fraseDeLogros, GRUPOS, metaDe } from './logros.js';

it('todos los logros salen en un grupo, y una sola vez', () => {
  expect(GRUPOS.flatMap((g) => g.logros).sort()).toEqual(LOGROS.map((l) => l.id).sort());
});

it('cada nivel dice lo que pide, en singular o plural', () => {
  expect([metaDe('podios', 1), metaDe('podios', 2)]).toEqual(['1 podio', '3 podios']);
  expect([metaDe('victorias', 6), metaDe('victorias', 9)]).toEqual([
    '1000 victorias',
    '10.000 victorias',
  ]);
  expect(metaDe('nivel', 2)).toBe('Nivel 10');
  expect(metaDe('rasguno', 1)).toBe('Ni un rasguño');
});

it('los de una pelea van en una frase, con el nivel mas alto de cada uno', () => {
  expect(fraseDeLogros([])).toBeNull();
  expect(fraseDeLogros([{ logro: 'racha', nivel: 1 }])).toBe('Logro: 3 victorias seguidas.');
  expect(
    fraseDeLogros([
      { logro: 'racha', nivel: 1 },
      { logro: 'racha', nivel: 2 },
      { logro: 'abuso', nivel: 1 },
      { logro: 'rasguno', nivel: 1 },
    ]),
  ).toBe('Logros: 5 victorias seguidas, «Se acabó el abuso» y «Ni un rasguño».');
});
