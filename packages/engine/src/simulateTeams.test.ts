import { describe, expect, it } from 'vitest';
import { createBrute, growTo } from './brute.js';
import { mulberry32 } from './prng.js';
import { ENGINE_VERSION, simulateTeams } from './simulate.js';
import { validateLog } from './validate.js';
import type { Brute, FightEvent } from './types.js';

type Pareja = [Brute, Brute];

/** Dos equipos del mismo nivel, derivados de una semilla. */
function equipos(seed: number, level: number): [Pareja, Pareja] {
  const rng = mulberry32(seed);
  const uno = (n: string): Brute => growTo(createBrute(`equipo-${seed}-${n}`), level, rng);
  return [
    [uno('a0'), uno('a1')],
    [uno('b0'), uno('b1')],
  ];
}

const PELEONES = ['A0', 'A1', 'B0', 'B1'];

describe('simulateTeams', () => {
  it('es determinista y declara la version del motor', () => {
    const [a, b] = equipos(1, 10);
    const r = simulateTeams(a, b, 777);
    expect(r).toEqual(simulateTeams(a, b, 777));
    expect(r.engineVersion).toBe(ENGINE_VERSION);
  });

  it('salen los cuatro peleones con su lado', () => {
    const [a, b] = equipos(2, 5);
    const spawns = simulateTeams(a, b, 5).log.filter(
      (e): e is Extract<FightEvent, { type: 'spawn' }> => e.type === 'spawn' && !e.isPet,
    );
    expect(spawns.map((s) => [s.id, s.side])).toEqual([
      ['A0', 'A'],
      ['B0', 'B'],
      ['A1', 'A'],
      ['B1', 'B'],
    ]);
  });

  it('todo combate termina y el log cumple las invariantes', () => {
    for (let seed = 0; seed < 1500; seed++) {
      const level = (seed % 28) + 3;
      const [a, b] = equipos(seed, level);
      // Un tercio con bichos, para que los huerfanos sigan peleando.
      if (seed % 3 === 0) a[0] = { ...a[0], pets: [...a[0].pets, 'mastin'] };
      if (seed % 5 === 0) b[1] = { ...b[1], pets: [...b[1].pets, 'chucho'] };
      const result = simulateTeams(a, b, seed * 31 + 7);

      expect(result.turns).toBeGreaterThan(0);
      const errors = validateLog(result);
      if (errors.length > 0) {
        throw new Error(`semilla ${seed} (nivel ${level}): ${errors.join('; ')}`);
      }
    }
  });

  it('acaba cuando caen los dos peleones de un equipo', () => {
    let sigue = 0;
    for (let seed = 0; seed < 200; seed++) {
      const [a, b] = equipos(seed, 10);
      const result = simulateTeams(a, b, seed);
      const log = result.log;
      const muertos = log.filter((e) => e.type === 'death').map((e) => e.id);
      const perdedor = result.winner === 'A' ? 'B' : 'A';
      if (result.turns < 500) {
        expect(muertos).toContain(`${perdedor}0`);
        expect(muertos).toContain(`${perdedor}1`);
      }
      // Que caiga un peleon y el combate siga es lo normal, no la excepcion.
      const primera = log.findIndex((e) => e.type === 'death' && PELEONES.includes(e.id));
      if (primera !== -1 && log[primera + 1]?.type !== 'end') sigue += 1;
    }
    expect(sigue).toBeGreaterThan(150);
  });

  it('los dos peleones rivales reciben ataques a partes parecidas', () => {
    const golpes: Record<string, number> = { B0: 0, B1: 0 };
    for (let seed = 0; seed < 300; seed++) {
      const [a, b] = equipos(seed, 12);
      const log = simulateTeams(a, b, seed).log;
      // Solo mientras los dos siguen en pie: despues, todo va al que queda.
      const muere = log.findIndex((e) => e.type === 'death' && e.id.startsWith('B'));
      const hasta = muere === -1 ? log.length : muere;
      for (const e of log.slice(0, hasta)) {
        if (e.type === 'attack' && e.id.startsWith('A') && e.target in golpes) {
          golpes[e.target] = (golpes[e.target] ?? 0) + 1;
        }
      }
    }
    const total = (golpes.B0 ?? 0) + (golpes.B1 ?? 0);
    expect((golpes.B0 ?? 0) / total).toBeGreaterThan(0.45);
    expect((golpes.B0 ?? 0) / total).toBeLessThan(0.55);
  });

  it('los bichos siguen peleando cuando cae su dueno', () => {
    let siguen = 0;
    for (let seed = 0; seed < 300; seed++) {
      const [a, b] = equipos(seed, 8);
      a[0] = { ...a[0], pets: ['jabali'] };
      const log = simulateTeams(a, b, seed).log;
      const muere = log.findIndex((e) => e.type === 'death' && e.id === 'A0');
      if (muere === -1) continue;
      if (log.slice(muere).some((e) => e.type === 'turn' && e.id === 'A0-pet-0')) siguen += 1;
    }
    expect(siguen).toBeGreaterThan(0);
  });

  it('un equipo con ventaja aplastante gana casi siempre', () => {
    const flojo = createBrute('flojo');
    const fuerte = {
      ...flojo,
      slug: 'fuerte',
      endurance: 40,
      strength: 40,
      agility: 15,
      speed: 20,
    };
    let wins = 0;
    for (let seed = 0; seed < 200; seed++) {
      if (simulateTeams([fuerte, fuerte], [flojo, flojo], seed).winner === 'A') wins += 1;
    }
    expect(wins).toBeGreaterThan(190);
  });
});
