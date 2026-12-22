import { describe, expect, it } from 'vitest';
import { applyLevelUpOption, armasQueLleva, createBrute, normalizarManejo } from './brute.js';
import { simulate, simulateTeams } from './simulate.js';
import type { Brute } from './types.js';

const conArmas = (nombre: string, weapons: string[]): Brute => ({
  ...createBrute(nombre),
  level: 10,
  weapons,
});
const rival = conArmas('Rival Manejo', ['jifero']);
const armasDelLog = (b: Brute, seed: number): string[] =>
  simulate(b, rival, seed).log.flatMap((e) =>
    (e.type === 'spawn' || e.type === 'attack' || e.type === 'drawWeapon') && e.id === 'A'
      ? [e.weapon]
      : [],
  );

describe('armas en casa', () => {
  const b = conArmas('Manejo', ['chaira', 'verduguillo', 'cascote']);

  it('sin ajuste, o con el vacio, pelea igual que siempre', () => {
    expect(armasQueLleva(b)).toEqual(b.weapons);
    for (let seed = 0; seed < 50; seed++) {
      expect(simulate({ ...b, manejo: { enCasa: [] } }, rival, seed)).toEqual(
        simulate(b, rival, seed),
      );
    }
  });

  it('la que se queda en casa no sale en la pelea', () => {
    const sin = { ...b, manejo: { enCasa: ['verduguillo'] } };
    expect(armasQueLleva(sin)).toEqual(['chaira', 'cascote']);
    for (let seed = 0; seed < 200; seed++) {
      expect(armasDelLog(sin, seed)).not.toContain('verduguillo');
    }
  });

  it('con todas en casa pelea a punos', () => {
    const nada = { ...b, manejo: { enCasa: [...b.weapons] } };
    for (let seed = 0; seed < 50; seed++) {
      expect(new Set(armasDelLog(nada, seed))).toEqual(new Set(['punos']));
    }
  });

  it('vale tambien en 2v2 y para quien defiende', () => {
    const sin = { ...b, manejo: { enCasa: ['verduguillo'] } };
    for (let seed = 0; seed < 50; seed++) {
      const { log } = simulateTeams([rival, rival], [sin, rival], seed);
      const usa = log.some(
        (e) => 'weapon' in e && e.weapon === 'verduguillo' && 'id' in e && e.id === 'B0',
      );
      expect(usa).toBe(false);
    }
  });

  it('un arma nueva se lleva sin tocar nada', () => {
    const sin = { ...b, manejo: { enCasa: ['chaira'] } };
    const subido = applyLevelUpOption(sin, { type: 'weapon', id: 'vara' });
    expect(armasQueLleva(subido)).toEqual(['verduguillo', 'cascote', 'vara']);
  });
});

describe('normalizarManejo', () => {
  it('quita lo que no tiene y lo repetido', () => {
    const b = conArmas('Normal', ['chaira', 'vara']);
    expect(normalizarManejo(b, { enCasa: ['vara', 'tranca', 'vara', 'nada'] })).toEqual({
      enCasa: ['vara'],
    });
  });
});
