import { describe, expect, it } from 'vitest';
import { elegirRecomendadas, type DatosRecomendadas } from './recomendadas.js';

const elegir = (extra: Partial<DatosRecomendadas> = {}) =>
  elegirRecomendadas({
    slug: 'yo',
    nivel: 5,
    quedanPeleas: true,
    mejoraPendiente: false,
    gratis: null,
    peleas: [],
    tabla: [],
    conPrecio: [],
    excluir: [],
    ...extra,
  });

const pelea = (rival: string, gano: boolean, nivelRival = 5, propio = false) => ({
  rival,
  nivelRival,
  gano,
  propio,
});
/** La tabla en orden: el puesto es la posicion. */
const tabla = (
  ...filas: [slug: string, wins: number, extra?: { level?: number; propio?: true }][]
) =>
  filas.map(([slug, wins, extra], i) => ({
    slug,
    wins,
    rank: i + 1,
    level: extra?.level ?? 5,
    propio: extra?.propio ?? slug === 'yo',
  }));

const slugs = (extra: Partial<DatosRecomendadas>) => elegir(extra).map((r) => r.slug);

describe('elegirRecomendadas', () => {
  const todo = {
    gratis: 'g',
    peleas: [pelea('r', false)],
    tabla: tabla(['a', 5], ['p', 3], ['yo', 1]),
  };

  it('las tres, en orden y con su motivo', () => {
    expect(elegir(todo)).toEqual([
      { slug: 'g', motivo: 'gratis', puesto: null },
      { slug: 'r', motivo: 'revancha', puesto: null },
      { slug: 'p', motivo: 'puesto', puesto: 2 },
    ]);
  });

  it('las que no existen no se rellenan', () => {
    expect(elegir()).toEqual([]);
  });

  it('sin peleas, solo la gratis; con una mejora pendiente, ninguna', () => {
    expect(slugs({ ...todo, quedanPeleas: false })).toEqual(['g']);
    expect(slugs({ ...todo, mejoraPendiente: true })).toEqual([]);
  });

  it('el mismo rival sale una sola vez', () => {
    expect(
      slugs({ gratis: 'g', peleas: [pelea('g', false)], tabla: tabla(['g', 3], ['yo', 1]) }),
    ).toEqual(['g']);
    expect(
      elegir({ peleas: [pelea('r', false)], tabla: tabla(['r', 3], ['yo', 1]) }).map(
        (r) => r.motivo,
      ),
    ).toEqual(['revancha']);
  });

  it('la revancha mira la ultima pelea con cada uno', () => {
    expect(slugs({ peleas: [pelea('r', true), pelea('r', false), pelea('s', false)] })).toEqual([
      's',
    ]);
  });

  it('sin revancha contra quien ahora es mio', () => {
    expect(slugs({ peleas: [pelea('m', false, 5, true), pelea('s', false)] })).toEqual(['s']);
  });

  it('revancha y puesto respetan el rango de ataque', () => {
    const con = (nivel: number) =>
      slugs({
        peleas: [pelea('r', false, nivel)],
        tabla: tabla(['p', 3, { level: nivel }], ['yo', 1]),
      });
    expect(con(3)).toEqual([]);
    expect(con(9)).toEqual([]);
    expect(con(4)).toEqual(['r', 'p']);
    expect(con(8)).toEqual(['r', 'p']);
  });

  it('puesto: el mas cercano por encima que no sea mio', () => {
    expect(slugs({ tabla: tabla(['a', 4], ['b', 3], ['yo', 2], ['c', 1]) })).toEqual(['b']);
    expect(slugs({ tabla: tabla(['a', 4], ['b', 3, { propio: true }], ['yo', 2]) })).toEqual(['a']);
    expect(slugs({ tabla: tabla(['yo', 4], ['b', 3]) })).toEqual([]);
  });

  it('puesto: si no ha peleado hoy, el ultimo que ha ganado alguna', () => {
    expect(slugs({ tabla: tabla(['a', 3], ['b', 1], ['c', 0]) })).toEqual(['b']);
  });

  it('antes que el mas cercano, quien tiene precio', () => {
    const cerca = tabla(['a', 4], ['b', 3], ['yo', 2]);
    const con = (extra: Partial<DatosRecomendadas['conPrecio'][number]> = {}) => ({
      tabla: cerca,
      conPrecio: [
        { slug: 'x', level: 6, puesto: null, propio: false, ...extra },
        { slug: 'z', level: 5, puesto: 3, propio: false },
      ],
    });
    expect(elegir(con())).toEqual([{ slug: 'x', motivo: 'puesto', puesto: null }]);
    // Propio, fuera de nivel o ya ofrecido: el siguiente con precio.
    expect(slugs(con({ propio: true }))).toEqual(['z']);
    expect(slugs(con({ level: 9 }))).toEqual(['z']);
    expect(slugs({ ...con(), excluir: ['x'] })).toEqual(['z']);
    // Sin ninguno que valga, el mas cercano por encima.
    expect(slugs({ ...con(), excluir: ['x', 'z'] })).toEqual(['b']);
  });

  it('excluir quita la revancha y el puesto, no la gratis', () => {
    expect(slugs({ ...todo, excluir: ['g', 'r', 'p'] })).toEqual(['g', 'a']);
  });
});
