import { describe, expect, it } from 'vitest';
import type { FilaTramo, Rankings } from '@camorra/shared';
import {
  miDelTramo,
  podioDe,
  porNivel,
  situacion,
  textoCinta,
  textoPodios,
  textoVecesPrimero,
} from './competencia.js';

type Mio = Rankings['mios'][number];
const mio = (parcial: Partial<Mio> = {}): Mio => ({
  slug: 'yo',
  name: 'yo',
  level: 3,
  tramo: 'bajo',
  rank: null,
  wins: 0,
  losses: 0,
  puntos: 0,
  bajoAlPrimero: false,
  faltan: null,
  quedan: 7,
  gratis: true,
  appearance: { gender: 'female' } as Mio['appearance'],
  cinta: null,
  ...parcial,
});

describe('podioDe', () => {
  const fila = (rank: number): FilaTramo => mio({ rank, slug: `f${rank}` });

  it('siempre tres puestos: los que faltan, libres', () => {
    expect(podioDe([])).toEqual([null, null, null]);
    expect(podioDe([fila(1)])).toEqual([fila(1), null, null]);
    expect(podioDe([1, 2, 3, 4].map(fila))).toEqual([1, 2, 3].map(fila));
  });
});

describe('miDelTramo', () => {
  const mios = [mio({ slug: 'a' }), mio({ slug: 'b' }), mio({ slug: 'c', tramo: 'alto' })];

  it('el ultimo visto si es del tramo; si no, el mejor de los de ahi', () => {
    expect(miDelTramo(mios, 'bajo', 'b')?.slug).toBe('b');
    expect(miDelTramo(mios, 'bajo', 'c')?.slug).toBe('a');
    expect(miDelTramo(mios, 'alto', null)?.slug).toBe('c');
    expect(miDelTramo([], 'bajo', null)).toBeUndefined();
  });
});

describe('situacion', () => {
  it.each<[Partial<Mio>, string, boolean]>([
    [
      { rank: 2, wins: 2, faltan: 0, quedan: 3 },
      'Va 2.º. Le quedan 3 ataques para defenderlo.',
      true,
    ],
    [
      { rank: 1, wins: 6, faltan: 0, quedan: 0 },
      'Va 1.º y ya no le quedan ataques que cuenten.',
      false,
    ],
    [
      { rank: 8, wins: 2, faltan: 3, quedan: 4 },
      'Va 8.º, a 3 puntos del podio. Le quedan 4 ataques.',
      true,
    ],
    [
      { rank: 4, wins: 3, faltan: 1, quedan: 1, gratis: false },
      'Va 4.º, a 1 punto del podio. Le queda 1 ataque.',
      true,
    ],
    [
      { rank: 4, wins: 3, faltan: 1, quedan: 1, gratis: true },
      'Va 4.º, a 1 punto del podio. Le queda la gratis.',
      true,
    ],
    // Los puntos se juntan tambien perdiendo; el puesto, no.
    [
      { losses: 6, puntos: 12, faltan: 3, quedan: 1 },
      'A 3 puntos del podio, y tiene que ganar al menos una. Le queda la gratis.',
      true,
    ],
    // Cualquier victoria da 2 o mas, y sin ninguna no hay puesto aunque sobren puntos.
    [{ faltan: 1 }, 'Le basta ganar una para entrar al podio. Le quedan 7 ataques.', true],
    [
      { losses: 5, puntos: 10, faltan: 2, quedan: 1 },
      'Le basta ganar una para entrar al podio. Le queda la gratis.',
      true,
    ],
    [{ rank: 6, wins: 1, faltan: null, quedan: 1 }, 'Va 6.º. Hoy ya no llega al podio.', false],
    [{ faltan: null, quedan: 0 }, 'Hoy ya no llega al podio.', false],
  ])('%o', (parcial, texto, puedeSubir) => {
    expect(situacion(mio(parcial), [])).toMatchObject({ texto, puedeSubir });
  });

  it('con dos mios ya en la tabla, dice que no caben mas, haya ganado o no', () => {
    const dos = [mio({ slug: 'a', rank: 1, wins: 3 }), mio({ slug: 'b', rank: 2, wins: 2 })];
    const enLaOtra = dos.map((m): Mio => ({ ...m, tramo: 'alto' }));
    const texto = 'Ya van dos tuyos en la tabla, y solo entran dos.';
    for (const wins of [0, 1])
      expect(situacion(mio({ wins }), dos)).toMatchObject({ texto, puedeSubir: false });
    expect(situacion(mio(), enLaOtra).texto).toBe('Hoy ya no llega al podio.');
  });
});

describe('porNivel', () => {
  it('agrupa los seguidos del mismo nivel, sin cambiar el orden', () => {
    const [a, b, c] = [
      { slug: 'a', level: 11 },
      { slug: 'b', level: 11 },
      { slug: 'c', level: 10 },
    ];
    expect(porNivel([a, b, c])).toEqual([
      { nivel: 11, filas: [a, b] },
      { nivel: 10, filas: [c] },
    ]);
    expect(porNivel([])).toEqual([]);
  });
});

describe('los premios', () => {
  it('la cinta dice de que puesto es y que fue ayer', () => {
    expect(textoCinta('oro')).toBe('Cinta de oro: 1.º ayer');
    expect(textoCinta('plata')).toBe('Cinta de plata: 2.º ayer');
    expect(textoCinta('bronce')).toBe('Cinta de bronce: 3.º ayer');
  });

  it('los podios, solo los que tiene', () => {
    expect(textoPodios({ oro: 0, plata: 0, bronce: 0 })).toBeNull();
    expect(textoPodios({ oro: 1, plata: 0, bronce: 0 })).toBe('1 oro');
    expect(textoPodios({ oro: 0, plata: 2, bronce: 1 })).toBe('2 platas y 1 bronce');
    expect(textoPodios({ oro: 3, plata: 1, bronce: 2 })).toBe('3 oros, 1 plata y 2 bronces');
  });
});

it('las veces que bajo al primero, o nada', () => {
  expect([0, 1, 3].map(textoVecesPrimero)).toEqual([
    null,
    'Bajó al primero 1 vez',
    'Bajó al primero 3 veces',
  ]);
});

it('en corto, para el movil', () => {
  const corto = (p: Partial<Mio>) => situacion(mio(p), [mio(p)]).corto;
  expect(corto({ rank: 1, wins: 5, faltan: 0, quedan: 3 })).toBe('Va 1.º · quedan 3');
  expect(corto({ rank: 1, wins: 5, faltan: 0, quedan: 0 })).toBe('Va 1.º · sin ataques');
  expect(corto({ rank: 7, wins: 1, faltan: 2, quedan: 1, gratis: true })).toBe(
    'Va 7.º · queda la gratis',
  );
  expect(corto({ faltan: 4 })).toBe('Sin puesto · quedan 7');
  expect(corto({ faltan: 2 })).toBe('Le basta 1 ganada');
  expect(corto({ rank: 6, faltan: null, quedan: 1 })).toBe('Va 6.º · hoy no llega');
  expect(corto({ faltan: null, quedan: 0 })).toBe('Hoy ya no llega');
});
