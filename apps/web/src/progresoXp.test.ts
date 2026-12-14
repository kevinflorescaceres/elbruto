import { describe, expect, it } from 'vitest';
import { xpForLevel } from '@camorra/engine';
import { progresoXp } from './progresoXp.js';

describe('progresoXp', () => {
  it('sin subir: la barra avanza lo ganado dentro del mismo nivel', () => {
    expect(
      progresoXp({ level: 5, xp: 11, xpToNextLevel: 20 }, { xpGained: 2, leveledUp: false }),
    ).toEqual({
      nivel: 5,
      antes: 9,
      despues: 11,
      requerida: 20,
      ganada: 2,
      sube: false,
    });
  });

  it('al subir: la barra del nivel anterior se completa', () => {
    // Nivel 7 pide xpForLevel(7); tenia 2 menos y gano 2: la ficha ya dice nivel 8 con 0.
    const requerida = xpForLevel(7);
    expect(
      progresoXp(
        { level: 8, xp: 0, xpToNextLevel: xpForLevel(8) },
        { xpGained: 2, leveledUp: true },
      ),
    ).toEqual({
      nivel: 7,
      antes: requerida - 2,
      despues: requerida,
      requerida,
      ganada: 2,
      sube: true,
    });
  });

  it('nunca sale de la barra aunque la ficha haya cambiado despues', () => {
    const p = progresoXp({ level: 3, xp: 1, xpToNextLevel: 15 }, { xpGained: 2, leveledUp: false });
    expect(p.antes).toBe(0);
    expect(p.despues).toBe(1);
  });
});
