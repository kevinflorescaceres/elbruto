import { describe, expect, it } from 'vitest';
import {
  avancesDeVictoria,
  LOGROS,
  nivelesAlcanzados,
  siguienteMeta,
  type VictoriaParaLogros,
} from './logros.js';

describe('logros', () => {
  it('cada nivel se gana justo al llegar a lo que pide, no antes', () => {
    for (const { id, niveles } of LOGROS)
      niveles.forEach((pide, i) => {
        expect(nivelesAlcanzados(id, pide - 1)).toHaveLength(i);
        expect(nivelesAlcanzados(id, pide)).toHaveLength(i + 1);
        expect(siguienteMeta(id, pide - 1)).toBe(pide);
        expect(siguienteMeta(id, pide)).toBe(niveles[i + 1] ?? null);
      });
  });

  it('los niveles van de menos a mas y se numeran desde 1', () => {
    for (const { niveles } of LOGROS)
      expect([...niveles].sort((a, b) => a - b)).toEqual([...niveles]);
    expect(nivelesAlcanzados('racha', 12)).toEqual([1, 2, 3]);
    expect(nivelesAlcanzados('racha', 0)).toEqual([]);
  });
});

describe('lo que suma una victoria', () => {
  const golpe = (id: string) => ({ type: 'damage', id, amount: 2, hp: 1 }) as const;
  const base: VictoriaParaLogros = {
    ...({ lado: 'A' } as const),
    ...{ nivel: 5, nivelRival: 5, racha: 2, rachaDelRival: 0, contraElRival: 0 },
    log: [golpe('A')],
  };
  const logros = (cambios: object) =>
    avancesDeVictoria({ ...base, ...cambios }).map((a) => a.logro);

  it('una normal, la victoria y la racha', () => {
    expect(avancesDeVictoria(base)).toEqual([
      { logro: 'victorias', valor: 1 },
      { logro: 'racha', valor: 2 },
    ]);
  });

  it('cada caso especial, justo desde su limite', () => {
    expect(logros({ lado: 'B', log: [golpe('B')] })).toContain('defensa');
    expect(logros({ nivelRival: 6 })).not.toContain('matagigantes');
    expect(logros({ nivelRival: 7 })).toContain('matagigantes');
    expect(logros({ rachaDelRival: 4 })).not.toContain('aguafiestas');
    expect(logros({ rachaDelRival: 5 })).toContain('aguafiestas');
    expect(logros({ contraElRival: -2 })).not.toContain('abuso');
    expect(logros({ contraElRival: -3 })).toContain('abuso');
  });

  it('ni un rasguno: el dano al rival y al bicho no cuentan', () => {
    expect(logros({ log: [golpe('B'), golpe('A-pet-0')] })).toContain('rasguno');
    expect(logros({ log: [golpe('B'), golpe('A')] })).not.toContain('rasguno');
  });
});
