import { describe, expect, it } from 'vitest';
import type { BruteProfile } from '@camorra/shared';
import {
  otroDeHoy,
  peleonDeHoy,
  razonDeHoy,
  cifrasDeHoy,
  esperaDeRenovar,
  textoPodio,
  textoRacha,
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
  appearance: { gender: 'male' } as FilaHoy['appearance'],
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

  it('si puede pelear no dice nada: la tarjeta ya lo cuenta', () => {
    expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, 1)).toBeNull();
  });

  it('mejora y espera', () => {
    expect(razonDeHoy({ tipo: 'mejora', brute: ella() }, 1)).toMatch(/elige su mejora/);
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, 1)).toBe(
      'A medianoche tu peleona recupera sus peleas y la tabla empieza de cero.',
    );
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, 1, true)).toBeNull();
    expect(
      razonDeHoy(
        {
          tipo: 'esperar',
          brute: p('x', { appearance: { gender: 'male' } } as Partial<BruteProfile>),
        },
        2,
      ),
    ).toMatch(/^A medianoche tus peleones/);
  });
});

describe('textoRacha', () => {
  it.each([
    [0, 0, false, 'Pelea hoy y empieza una racha.'],
    [0, 6, false, 'Pelea hoy y empieza una racha.'],
    [1, 1, false, '1 día. Pelea hoy y van 2.'],
    [4, 9, false, '4 días seguidos. Pelea hoy y van 5.'],
    [1, 1, true, '1 día. Vuelve mañana y van 2.'],
    [4, 9, true, '4 días seguidos. Récord: 9.'],
    [5, 5, true, '5 días seguidos, tu récord.'],
  ])('%i seguidos, mejor %i, hoy %s', (seguidos, mejor, jugoHoy, texto) => {
    expect(textoRacha({ seguidos, mejor, jugoHoy })).toBe(texto);
  });
});

describe('textoPodio', () => {
  it('lo que falta, o nada si ya esta o no ha peleado', () => {
    expect(textoPodio(3)).toBe('a 3 victorias del podio');
    expect(textoPodio(1)).toBe('a una victoria del podio');
    expect(textoPodio(0)).toBeNull();
    expect(textoPodio(null)).toBeNull();
  });
});

describe('cifrasDeHoy', () => {
  const cifras = (
    participantes: number,
    peleas: number,
    batacazos: number,
    rachasCortadas: number,
  ) => cifrasDeHoy({ participantes, cifras: { peleas, batacazos, rachasCortadas } });

  it('las cuatro; las dos que se pueden ver enlazan', () => {
    expect(cifras(23, 87, 2, 1)).toEqual([
      { valor: 23, texto: 'peleones en la calle', enlaza: false },
      { valor: 87, texto: 'peleas', enlaza: false },
      { valor: 2, texto: 'batacazos', enlaza: true },
      { valor: 1, texto: 'racha cortada', enlaza: true },
    ]);
  });

  it('en singular, y sin las que estan a cero', () => {
    expect(cifras(1, 1, 1, 0).map((c) => c.texto)).toEqual([
      'peleón en la calle',
      'pelea',
      'batacazo',
    ]);
    expect(cifras(0, 0, 0, 0)).toEqual([]);
  });
});

describe('esperaDeRenovar', () => {
  it('la primera vez, un segundo despues del cierre', () => {
    expect(esperaDeRenovar(60_000, 0, 0)).toBe(61_000);
  });

  it('si el servidor sigue en el dia de antes, insiste cada vez mas espaciado', () => {
    expect([1, 2, 3].map((n) => esperaDeRenovar(0, 1000, n))).toEqual([5000, 10_000, 20_000]);
    expect(esperaDeRenovar(0, 1000, 40)).toBe(300_000);
  });

  it('con el reloj adelantado al entrar, tambien insiste', () => {
    expect(esperaDeRenovar(0, 3_600_000, 0)).toBe(5000);
  });
});
