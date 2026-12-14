import { describe, expect, it } from 'vitest';
import type { FightReplay } from '@camorra/shared';
import { lineasDeRachas, selloDeRacha } from './rachas.js';

interface Opts {
  gana?: 'A' | 'B';
  antesA?: number;
  antesB?: number;
  matagigantesAntesA?: number;
  matagigantesAntesB?: number;
  rivalAntesAB?: number;
  botB?: boolean;
  nivelA?: number;
  nivelB?: number;
}

function replay(o: Opts = {}): FightReplay {
  return {
    winner: o.gana ?? 'A',
    snapshotA: { slug: 'a', level: o.nivelA ?? 5 },
    snapshotB: { slug: 'b', level: o.nivelB ?? 5 },
    rachas: {
      antesA: o.antesA ?? 0,
      antesB: o.antesB ?? 0,
      matagigantesAntesA: o.matagigantesAntesA ?? 0,
      matagigantesAntesB: o.matagigantesAntesB ?? 0,
      rivalAntesAB: o.rivalAntesAB ?? 0,
    },
    botA: false,
    botB: o.botB ?? false,
  } as unknown as FightReplay;
}

const textos = (r: FightReplay, slug: string | undefined) =>
  lineasDeRachas(r, slug).map((l) => l.texto);

describe('lineasDeRachas', () => {
  it('a quien mira sin peleon no le cuenta nada', () => {
    expect(lineasDeRachas(replay({ antesA: 5 }), undefined)).toEqual([]);
  });

  it('una derrota sin rachas no dice nada', () => {
    expect(lineasDeRachas(replay({ gana: 'B' }), 'a')).toEqual([]);
  });

  it('ganar con racha de 3 o mas dice cuantas lleva', () => {
    expect(lineasDeRachas(replay({ antesA: 2 }), 'a')).toContainEqual({
      texto: 'Llevas 3 seguidas.',
      tono: 'logro',
      propia: 3,
    });
    expect(textos(replay({ antesA: 1 }), 'a')).not.toContain('Llevas 2 seguidas.');
  });

  it('perder con racha de 3 o mas la corta', () => {
    expect(lineasDeRachas(replay({ gana: 'B', antesA: 4 }), 'a')).toContainEqual({
      texto: 'Se cortó tu racha de 4.',
      tono: 'apagado',
    });
  });

  it('cortarle la racha al rival', () => {
    expect(lineasDeRachas(replay({ antesB: 3 }), 'a')).toContainEqual({
      texto: 'Le cortaste una racha de 3.',
      tono: 'logro',
    });
  });

  it('desde el lado del defensor tambien habla el dueno', () => {
    const r = replay({ gana: 'B', antesA: 6, antesB: 2 });
    expect(textos(r, 'b')).toEqual(['Llevas 3 seguidas.', 'Le cortaste una racha de 6.']);
  });

  it('la racha contra este rival, a favor y en contra', () => {
    expect(textos(replay({ rivalAntesAB: 2 }), 'a')).toContain('Le has ganado 3 seguidas.');
    expect(textos(replay({ gana: 'B', rivalAntesAB: -2 }), 'a')).toContain(
      'Te ha ganado 3 seguidas.',
    );
    // Desde B la racha contra A es la contraria.
    expect(textos(replay({ gana: 'B', rivalAntesAB: -2 }), 'b')).toContain(
      'Le has ganado 3 seguidas.',
    );
  });

  it('con un bot no hay racha de pareja ni se le corta nada', () => {
    const r = replay({ botB: true, antesB: 5, rivalAntesAB: 4 });
    expect(textos(r, 'a')).toEqual([]);
  });

  it('gigantes tumbados seguidos, solo si gano contra un gigante', () => {
    const gigante = replay({ nivelA: 5, nivelB: 7, matagigantesAntesA: 2 });
    expect(lineasDeRachas(gigante, 'a')).toContainEqual({
      texto: '3 gigantes tumbados seguidos.',
      tono: 'logro',
    });
    const normal = replay({ matagigantesAntesA: 5 });
    expect(textos(normal, 'a')).toEqual([]);
    const perdida = replay({ gana: 'B', nivelB: 7, matagigantesAntesA: 5 });
    expect(textos(perdida, 'a')).toEqual([]);
  });
});

describe('selloDeRacha', () => {
  it('no hay sello por debajo de 3, en negativas ni sin dato', () => {
    expect(selloDeRacha(2)).toBeNull();
    expect(selloDeRacha(-5)).toBeNull();
    expect(selloDeRacha(null)).toBeNull();
  });

  it('el escalon sube en 3, 5 y 10', () => {
    expect(selloDeRacha(3)).toEqual({ escalon: 1, etiqueta: 'Racha de 3 victorias' });
    expect(selloDeRacha(5)).toEqual({ escalon: 2, etiqueta: 'Racha de 5 victorias' });
    expect(selloDeRacha(10)).toEqual({ escalon: 3, etiqueta: 'Racha de 10 victorias' });
  });
});
