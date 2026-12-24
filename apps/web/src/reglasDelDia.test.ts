import { expect, it } from 'vitest';
import { ATAQUES_DE_TABLA, xpForLevel } from '@camorra/engine';
import { EJEMPLO, EXPERIENCIA, NIVEL_EJEMPLO, TOTAL } from './reglasDelDia.js';

// Si esto cambia, cambian las reglas: repasa tambien los textos de ComoSeJuega.tsx.
it('la tabla de experiencia', () => {
  expect(EXPERIENCIA.map((r) => [r.ganar, r.perder])).toEqual([
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 2],
  ]);
});

it('el dia de ejemplo', () => {
  expect(EJEMPLO.map((p) => p.xp)).toEqual([3, 3, 3, 5, 2, 2, 1, 3]);
  expect(EJEMPLO.map((p) => p.cuenta)).toEqual([
    false,
    true,
    false,
    true,
    false,
    true,
    false,
    false,
  ]);
  expect(TOTAL).toEqual({ xp: 22, victorias: 3 });
  // La gratis, las que tiene cualquiera y una de recluta.
  expect(EJEMPLO).toHaveLength(ATAQUES_DE_TABLA + 2);
  // Con mas, subiria de nivel a mitad del ejemplo y las cuentas serian otras.
  expect(TOTAL.xp).toBeLessThan(xpForLevel(NIVEL_EJEMPLO));
});

it('lo que se gana y no cuenta dice por que, y nada mas', () => {
  for (const p of EJEMPLO) expect(p.porque !== undefined, p.rival).toBe(p.gano && !p.cuenta);
});
