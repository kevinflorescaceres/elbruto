import { describe as group, expect, it } from 'vitest';
import { createBrute, growTo, mulberry32, simulateTeams, type Brute } from '@camorra/engine';
import { planFight, puestoDe, type Move } from './fightScene.js';
import { buildTurnos } from './fightLines.js';

/** Un 2v2 variado: a veces con bichos, del nivel 3 en adelante. */
function duo(seed: number) {
  const rng = mulberry32(seed);
  const level = (seed % 25) + 3;
  const uno = (n: string): Brute => growTo(createBrute(`duo-${seed}-${n}`), level, rng);
  const a0 = uno('a0');
  const a1 = seed % 2 === 0 ? { ...uno('a1'), pets: ['mastin'] } : uno('a1');
  const [b0, b1] = [uno('b0'), uno('b1')];
  const snap = (b: Brute) => ({ appearance: b.appearance, slug: b.slug, name: b.name });
  return {
    ...simulateTeams([a0, a1], [b0, b1], seed * 13 + 1),
    teamA: [snap(a0), snap(a1)] as const,
    teamB: [snap(b0), snap(b1)] as const,
  };
}

const referenced = (move: Move): string[] => {
  if (move.kind === 'announce') return [];
  if (move.kind === 'projectile') return [move.from, move.to];
  if (move.kind === 'approach' || move.kind === 'lunge') return [move.id, move.toward];
  return [move.id];
};

group('planFight en 2v2', () => {
  it('el dueno de un id: el propio peleon o el del bicho', () => {
    expect(puestoDe('A')).toEqual({ side: 'A', puesto: 0 });
    expect(puestoDe('B1')).toEqual({ side: 'B', puesto: 1 });
    expect(puestoDe('A1-pet-0')).toEqual({ side: 'A', puesto: 1 });
    expect(puestoDe('B-pet-2')).toEqual({ side: 'B', puesto: 0 });
  });

  it('reproduce cualquier 2v2 sin apuntar a nadie que no este', () => {
    for (let seed = 0; seed < 200; seed++) {
      const r = duo(seed);
      const scene = planFight(r);
      const ids = new Set(scene.actors.map((a) => a.id));
      for (const id of ['A0', 'A1', 'B0', 'B1']) expect(ids.has(id)).toBe(true);
      for (const beat of scene.beats) {
        for (const move of beat.moves) {
          for (const id of referenced(move)) {
            if (!ids.has(id)) throw new Error(`semilla ${seed}: ${move.kind} apunta a ${id}`);
          }
        }
      }
    }
  });

  it('cada peleon lleva su cara y el segundo espera detras y mas al fondo', () => {
    const r = duo(4);
    const scene = planFight(r);
    const de = (id: string) => scene.actors.find((a) => a.id === id);
    expect(de('A1')?.slug).toBe(r.teamA[1].slug);
    expect(de('B0')?.appearance).toEqual(r.teamB[0].appearance);
    // El bicho de A1 lleva el slug de su dueno.
    expect(de('A1-pet-0')?.slug).toBe(r.teamA[1].slug);

    const [a0, a1, b0, b1] = ['A0', 'A1', 'B0', 'B1'].map((id) => de(id)?.home);
    expect(a1!.x).toBeLessThan(a0!.x);
    expect(a1!.y).toBeLessThan(a0!.y);
    expect(b1!.x).toBeGreaterThan(b0!.x);
    expect(b1!.y).toBeLessThan(b0!.y);
  });

  it('el cartel nombra al equipo y solo celebra quien sigue en pie', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = duo(seed);
      const scene = planFight(r);
      const equipo = r.winner === 'A' ? r.teamA : r.teamB;
      const cierre = scene.beats.flatMap((b) => b.moves).filter((m) => m.kind === 'announce');
      expect(cierre.at(-1)).toMatchObject({
        text: `Ganan ${equipo[0].name} y ${equipo[1].name}`,
      });

      const muertos = new Set(r.log.flatMap((e) => (e.type === 'death' ? [e.id] : [])));
      const victorias = scene.beats
        .at(-1)
        ?.moves.filter((m) => m.kind === 'pose')
        .map((m) => m.id);
      for (const id of victorias ?? []) expect(muertos.has(id)).toBe(false);
      expect(victorias?.length).toBeGreaterThan(0);
    }
  });

  it('el texto del combate lleva la vida de los cuatro', () => {
    const turnos = buildTurnos(duo(2));
    expect(turnos.every((t) => t.vidas.length === 4)).toBe(true);
  });
});
