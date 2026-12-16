import { describe, expect, it } from 'vitest';
import { nameSchema } from '@camorra/shared';
import { BOT_APODOS, BOT_NOMBRES } from './botNames.js';
import { checkName } from './names.js';
import { MOTES, PALABRAS, proponerNombre } from './nombresPropuestos.js';

const slugValido = (nombre: string) => {
  const check = checkName(nombre);
  return check.ok ? check.slug : null;
};

describe('nombres propuestos', () => {
  it('sin repetir, y sin nada de los bots', () => {
    expect(new Set(PALABRAS).size).toBe(PALABRAS.length);
    expect(new Set(MOTES).size).toBe(MOTES.length);
    expect(PALABRAS.filter((p) => BOT_NOMBRES.includes(p))).toEqual([]);
    expect(MOTES.filter((m) => BOT_APODOS.includes(m))).toEqual([]);
  });

  it('todas las combinaciones valen y tienen su propio slug', () => {
    const todos = PALABRAS.flatMap((p) => MOTES.map((m) => `${p} ${m}`));
    expect(todos.filter((n) => !nameSchema.safeParse(n).success || !checkName(n).ok)).toEqual([]);
    expect(new Set(todos.map(slugValido)).size).toBe(todos.length);
  });

  it('salta los ocupados y vuelve a probar si la tanda entera lo esta', async () => {
    let consultas = 0;
    const nombre = await proponerNombre(slugValido, (slugs) => {
      consultas++;
      return Promise.resolve(new Set(consultas === 1 ? slugs : slugs.slice(0, 1)));
    });
    expect(consultas).toBe(2);
    expect(nombre).not.toBeNull();
  });

  it('se rinde si no queda ninguno, en vez de buscar sin fin', async () => {
    expect(await proponerNombre(slugValido, (slugs) => Promise.resolve(new Set(slugs)))).toBeNull();
  });
});
