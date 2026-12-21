import { describe, expect, it } from 'vitest';
import type { BruteProfile } from '@camorra/shared';
import {
  otroDeHoy,
  peleonDeHoy,
  razonDeHoy,
  textoDias,
  victoriasParaPodio,
  type FilaHoy,
} from './portada.js';

function p(slug: string, extra: Partial<BruteProfile> = {}): BruteProfile {
  return {
    slug,
    level: 1,
    fightsLeftToday: 0,
    pendingLevelUp: false,
    nextResetAt: '2026-12-14T03:00:00.000Z',
    ...extra,
  } as BruteProfile;
}

describe('peleonDeHoy', () => {
  it('sin peleones, nada', () => {
    expect(peleonDeHoy([])).toBeNull();
  });

  it('el que mas peleas tiene por delante y, a igualdad, el de mas nivel', () => {
    const lista = [
      p('a', { fightsLeftToday: 2, level: 9 }),
      p('b', { fightsLeftToday: 5, level: 1 }),
      p('c', { fightsLeftToday: 5, level: 4 }),
    ];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'pelear', brute: { slug: 'c' } });
  });

  it('una mejora pendiente no pelea, aunque le queden peleas', () => {
    const lista = [
      p('a', { fightsLeftToday: 6, pendingLevelUp: true }),
      p('b', { fightsLeftToday: 1 }),
    ];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'pelear', brute: { slug: 'b' } });
  });

  it('prefiere al que ya va en la tabla de hoy, si puede pelear', () => {
    const lista = [p('a', { fightsLeftToday: 6 }), p('b', { fightsLeftToday: 1 })];
    expect(peleonDeHoy(lista, 'b')).toMatchObject({ tipo: 'pelear', brute: { slug: 'b' } });
    expect(peleonDeHoy([p('a', { fightsLeftToday: 6 }), p('b')], 'b')).toMatchObject({
      brute: { slug: 'a' },
    });
  });

  it('sin peleas pero con mejora: a elegirla', () => {
    const lista = [p('a'), p('b', { pendingLevelUp: true })];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'mejora', brute: { slug: 'b' } });
  });

  it('sin nada que hacer: a esperar al cierre', () => {
    expect(peleonDeHoy([p('a')])).toMatchObject({ tipo: 'esperar', brute: { slug: 'a' } });
  });
});

describe('otroDeHoy', () => {
  const otro = (lista: BruteProfile[]): string | undefined => {
    const turno = peleonDeHoy(lista);
    return turno === null ? undefined : otroDeHoy(lista, turno)?.slug;
  };

  it('antes el de una mejora pendiente que otro que puede pelear', () => {
    const a = p('a', { fightsLeftToday: 6 });
    const b = p('b', { fightsLeftToday: 5 });
    expect(otro([a, b, p('c', { pendingLevelUp: true })])).toBe('c');
    expect(otro([a, b, p('c')])).toBe('b');
  });

  it('nadie mas si los demas no tienen nada que hacer, o si solo hay uno', () => {
    expect(otro([p('a', { fightsLeftToday: 6 }), p('b')])).toBeUndefined();
    expect(otro([p('a'), p('b')])).toBeUndefined();
    expect(otro([p('a', { pendingLevelUp: true })])).toBeUndefined();
  });
});

const f = (slug: string, rank: number, wins: number, losses = 0): FilaHoy => ({
  vencioRival: false,
  slug,
  rank,
  wins,
  losses,
  name: slug,
  level: 1,
});

describe('victoriasParaPodio', () => {
  const ranking = [f('a', 1, 5), f('b', 2, 4), f('c', 3, 3, 1), f('d', 4, 2)];

  it('sin pelear hoy no hay cuenta', () => {
    expect(victoriasParaPodio({ ranking, mios: [] })).toBeNull();
  });

  it('en el podio, 0', () => {
    expect(victoriasParaPodio({ ranking, mios: [f('b', 2, 4)] })).toBe(0);
  });

  it('hay que pasar al tercero', () => {
    expect(victoriasParaPodio({ ranking, mios: [f('d', 4, 2, 2)] })).toBe(2);
  });

  it('con menos derrotas que el tercero basta empatarle', () => {
    expect(victoriasParaPodio({ ranking, mios: [f('d', 4, 2, 0)] })).toBe(1);
    expect(victoriasParaPodio({ ranking, mios: [f('x', 9, 1, 0)] })).toBe(2);
  });

  it('nunca menos de una si esta fuera', () => {
    expect(victoriasParaPodio({ ranking, mios: [f('x', 5, 3, 2)] })).toBe(1);
  });

  it('con el podio sin llenar, una victoria basta', () => {
    expect(victoriasParaPodio({ ranking: [f('a', 1, 2)], mios: [f('x', 2, 0, 3)] })).toBe(1);
  });
});

describe('razonDeHoy', () => {
  const ella = (extra: Partial<BruteProfile> = {}) =>
    p('rosa', {
      name: 'Rosa',
      appearance: { gender: 'female' },
      ...extra,
    } as Partial<BruteProfile>);
  const fila = f('rosa', 4, 1);

  it('si ya va en la tabla, dice su puesto', () => {
    expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, [fila], 1)).toBe(
      'Rosa va 4.º hoy. Cada victoria la sube en la tabla.',
    );
  });

  it('sin pelear hoy, con uno solo o con varios', () => {
    expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, [], 1)).toBe(
      'Rosa todavía no ha peleado hoy. Con una victoria, ella también sale en la tabla.',
    );
    expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, [], 3)).toMatch(
      /^Rosa es quien más peleas tiene por delante\./,
    );
  });

  it('mejora y espera', () => {
    expect(razonDeHoy({ tipo: 'mejora', brute: ella() }, [], 1)).toMatch(/elige su mejora/);
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, [], 1)).toBe(
      'A medianoche tu peleona recupera sus peleas y la tabla empieza de cero.',
    );
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, [], 1, true)).toBe(
      'A Rosa le queda una pelea que no gasta: la de su rival del día, abajo en «Tu día».',
    );
    expect(
      razonDeHoy(
        {
          tipo: 'esperar',
          brute: p('x', { appearance: { gender: 'male' } } as Partial<BruteProfile>),
        },
        [],
        2,
      ),
    ).toMatch(/^A medianoche tus peleones/);
  });
});

describe('textoDias', () => {
  it('sin racha invita a empezarla', () => {
    expect(textoDias({ seguidos: 0, mejor: 0, jugoHoy: false })).toBe(
      'Pelea hoy y empieza una racha de días seguidos.',
    );
  });

  it('con la racha de ayer viva, pide pelear hoy', () => {
    expect(textoDias({ seguidos: 4, mejor: 4, jugoHoy: false })).toBe(
      'Llevas 4 días seguidos peleando. Pelea hoy para no perder la racha.',
    );
    expect(textoDias({ seguidos: 1, mejor: 1, jugoHoy: false })).toMatch(/^Ayer peleaste\./);
  });

  it('hoy ya cuenta', () => {
    expect(textoDias({ seguidos: 5, mejor: 5, jugoHoy: true })).toBe(
      'Hoy ya cuenta: llevas 5 días seguidos peleando.',
    );
    expect(textoDias({ seguidos: 1, mejor: 1, jugoHoy: true })).toMatch(/^Hoy empieza tu racha/);
  });

  it('recuerda la mejor si era mas larga', () => {
    expect(textoDias({ seguidos: 2, mejor: 9, jugoHoy: true })).toMatch(
      /Tu mejor racha: 9 días\.$/,
    );
  });
});
