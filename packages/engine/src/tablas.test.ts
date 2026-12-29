import { describe, expect, it } from 'vitest';
import {
  ataquesQueQuedan,
  cintaDePuesto,
  faltanParaPodio,
  precioDe,
  preciosPara,
  puntosDe,
  tablasDelDia,
  tramoDeNivel,
  vencidosDelDia,
  type AtaqueDelDia,
  type FilaTabla,
} from './tablas.js';

let rivales = 0;

/** Un ataque ganado a un rival nuevo de su nivel, salvo lo que se diga. */
function ataque(peleon: string, parcial: Partial<AtaqueDelDia> = {}): AtaqueDelDia {
  return {
    peleon,
    dueno: `d-${peleon}`,
    rival: `r${rivales++}`,
    nivel: 5,
    nivelRival: 5,
    nivelActual: parcial.nivel ?? 5,
    gano: true,
    gratis: false,
    precio: null,
    ...parcial,
  };
}

const veces = (n: number, peleon: string, parcial: Partial<AtaqueDelDia> = {}): AtaqueDelDia[] =>
  Array.from({ length: n }, () => ataque(peleon, parcial));

const bajo = (ataques: AtaqueDelDia[]): FilaTabla[] => tablasDelDia(ataques).bajo;
const fila = (ataques: AtaqueDelDia[], peleon: string): FilaTabla | undefined =>
  bajo(ataques).find((f) => f.peleon === peleon);
const orden = (ataques: AtaqueDelDia[]): string[] => bajo(ataques).map((f) => f.peleon);

describe('tramos', () => {
  it('los cortes', () => {
    expect([1, 8, 9, 30].map(tramoDeNivel)).toEqual(['bajo', 'bajo', 'alto', 'alto']);
  });

  it('al subir de nivel pasa a la otra tabla con todo lo que llevaba', () => {
    const tablas = tablasDelDia([
      ataque('a', { nivel: 8, nivelActual: 9 }),
      ataque('a', { nivel: 8, nivelActual: 9, gano: false }),
      ataque('b', { nivel: 8 }),
    ]);
    expect(tablas.alto).toEqual([
      expect.objectContaining({ peleon: 'a', rank: 1, wins: 1, losses: 1, quedan: 5 }),
    ]);
    // El hueco que deja en la otra lo ocupa el siguiente.
    expect(tablas.bajo.map((f) => [f.peleon, f.rank])).toEqual([['b', 1]]);
  });
});

describe('que cuenta', () => {
  it('defender no cuenta, ni ganando', () => {
    expect(orden([ataque('a', { rival: 'b', gano: false })])).toEqual(['a']);
  });

  it('cuentan los seis primeros y la gratis, aunque sea la ultima', () => {
    const ataques = [...veces(7, 'a'), ataque('a', { gratis: true })];
    expect(fila(ataques, 'a')).toMatchObject({ wins: 7, losses: 0, quedan: 0 });
  });

  it('los vencidos son los que ya le sumaron: ni derrotas, ni defensas, ni fuera de cupo', () => {
    const tablas = tablasDelDia([
      ataque('a', { rival: 'x', nivelActual: 9 }),
      ataque('a', { rival: 'x', nivelActual: 9 }),
      ataque('a', { rival: 'y', nivelActual: 9, gano: false }),
      ataque('z', { rival: 'a', gano: false }),
      ...veces(3, 'a', { rival: 'x', nivelActual: 9 }),
      ataque('a', { rival: 'tarde', nivelActual: 9 }),
    ]);
    expect([...vencidosDelDia(tablas, 'a')]).toEqual(['x']);
    expect([...vencidosDelDia(tablas, 'nadie')]).toEqual([]);
  });

  it('repetir victoria contra el mismo no suma, pero gasta cupo', () => {
    const ataques = veces(2, 'a', { rival: 'x' });
    expect(fila(ataques, 'a')).toMatchObject({ wins: 1, losses: 0, quedan: 5 });
  });

  it('la revancha suma', () => {
    const ataques = [
      ataque('a', { rival: 'x', gano: false }),
      ataque('a', { rival: 'x', gano: true }),
    ];
    expect(fila(ataques, 'a')).toMatchObject({ wins: 1, losses: 1 });
  });

  it('sin victorias no hay puesto', () => {
    expect(fila(veces(2, 'a', { gano: false }), 'a')).toMatchObject({ rank: null, losses: 2 });
  });
});

describe('puntos', () => {
  const de = (parcial: Partial<AtaqueDelDia>) => puntosDe([], ataque('a', parcial));

  it('los mismos que la experiencia', () => {
    const contra = (gano: boolean) => [4, 5, 6, 7, 8].map((nivelRival) => de({ nivelRival, gano }));
    expect(contra(true)).toEqual([2, 3, 4, 5, 5]);
    expect(contra(false)).toEqual([1, 2, 2, 2, 2]);
    expect(de({ gano: false, gratis: true })).toBe(3);
  });

  it('ganar a uno con precio da dos mas; perder, no', () => {
    expect(de({ precio: 'podio' })).toBe(5);
    expect(de({ precio: 'podio', gano: false })).toBe(2);
  });

  it('un rival ya vencido no da mas, se gane o se pierda, y gasta cupo', () => {
    const vencido = [ataque('a', { rival: 'x' })];
    for (const gano of [true, false]) {
      const otra = ataque('a', { rival: 'x', gano, precio: 'primero' });
      expect(puntosDe(vencido, otra)).toBe(0);
      expect(fila([...vencido, otra], 'a')).toMatchObject({
        puntos: 3,
        wins: 1,
        losses: 0,
        quedan: 5,
        bajoAlPrimero: false,
      });
    }
  });

  it('hasta vencerlo, cada derrota suma', () => {
    const ataques = [
      ...veces(2, 'a', { rival: 'x', gano: false }),
      ataque('a', { rival: 'x', gano: true }),
    ];
    expect(fila(ataques, 'a')).toMatchObject({ puntos: 7, wins: 1, losses: 2 });
  });

  it('el septimo normal no suma; la gratis si, aunque sea la ultima', () => {
    const seis = veces(6, 'a');
    expect(puntosDe(seis, ataque('a'))).toBe(0);
    expect(puntosDe([...seis, ataque('a')], ataque('a', { gratis: true }))).toBe(3);
  });

  it('seis derrotas suman, pero no dan puesto', () => {
    expect(fila(veces(6, 'a', { gano: false }), 'a')).toMatchObject({ puntos: 12, rank: null });
  });

  it('bajo al primero: ganando, y en un ataque que cuenta', () => {
    const bajo = (...ataques: AtaqueDelDia[]) => fila(ataques, 'a')?.bajoAlPrimero;
    expect(bajo(ataque('a', { precio: 'primero' }))).toBe(true);
    expect(bajo(ataque('a', { precio: 'primero', gano: false }))).toBe(false);
    expect(bajo(ataque('a', { precio: 'podio' }))).toBe(false);
    expect(bajo(...veces(6, 'a'), ataque('a', { precio: 'primero' }))).toBe(false);
  });
});

describe('precioDe', () => {
  // p1, p2 y p3 tienen puesto; p4 va detras.
  const hoy = [...veces(4, 'p1'), ...veces(3, 'p2'), ...veces(2, 'p3'), ataque('p4')];
  const ayer = new Set(['p1', 'viejo']);
  const precio = (rival: string, ataques = hoy, gratis = false) =>
    precioDe(ataques, ayer, { peleon: 'yo', rival, gratis });

  it('primero, podio o ayer, y manda el de hoy', () => {
    expect(['p1', 'p2', 'p3', 'p4', 'viejo', 'nadie'].map((r) => precio(r))).toEqual([
      'primero',
      'podio',
      'podio',
      null,
      'ayer',
      null,
    ]);
  });

  it('con menos de tres con puesto, el podio de hoy aun no vale', () => {
    const dos = [...veces(2, 'p2'), ataque('p3'), ataque('p4', { gano: false })];
    expect(precio('p2', dos)).toBeNull();
    expect(precio('viejo', dos)).toBe('ayer');
  });

  it('el del otro tramo tambien vale', () => {
    const alto = hoy.map((a) => ({ ...a, nivel: 9, nivelRival: 9 }));
    expect(precio('p1', [...alto, ataque('yo', { nivel: 8 })])).toBe('primero');
  });

  it('ya vencido hoy, nada; si le gano el, sigue valiendo', () => {
    expect(precio('p1', [...hoy, ataque('yo', { rival: 'p1' })])).toBeNull();
    expect(precio('p1', [...hoy, ataque('yo', { rival: 'p1', gano: false })])).toBe('primero');
  });

  it('con el cupo gastado, solo la gratis', () => {
    const gastado = [...hoy, ...veces(6, 'yo', { gano: false })];
    expect(precio('p1', gastado)).toBeNull();
    expect(precio('p1', gastado, true)).toBe('primero');
  });

  it('todos los de un peleon, del mas al menos valioso', () => {
    const suyos = preciosPara(hoy, ayer, { peleon: 'yo', gratis: null });
    expect([...suyos]).toEqual([
      ['p1', 'primero'],
      ['p2', 'podio'],
      ['p3', 'podio'],
      ['viejo', 'ayer'],
    ]);
  });
});

describe('orden', () => {
  const derrota = { gano: false };
  const facil = { nivelRival: 4 };

  it('manda sumar mas puntos, aunque se gane menos', () => {
    expect(orden([...veces(2, 'a', facil), ataque('b', { nivelRival: 7 })])).toEqual(['b', 'a']);
  });

  it('a igualdad, mas victorias', () => {
    // Los dos con 4.
    const ataques = [ataque('b'), ataque('b', { ...facil, ...derrota }), ...veces(2, 'a', facil)];
    expect(orden(ataques)).toEqual(['a', 'b']);
  });

  it('despues, menos derrotas', () => {
    // Los dos con 5 y una victoria.
    const ataques = [
      ataque('a'),
      ...veces(2, 'a', { ...facil, ...derrota }),
      ataque('b'),
      ataque('b', derrota),
    ];
    expect(orden(ataques)).toEqual(['b', 'a']);
  });

  it('despues, quien llego antes a sus puntos, tambien si llego perdiendo', () => {
    expect(orden([ataque('b'), ataque('a')])).toEqual(['b', 'a']);
    const ataques = [ataque('a'), ataque('b'), ataque('b', derrota), ataque('a', derrota)];
    expect(orden(ataques)).toEqual(['b', 'a']);
  });

  it('repetir victoria no retrasa cuando se llego', () => {
    expect(orden([ataque('b', { rival: 'x' }), ataque('a'), ataque('b', { rival: 'x' })])).toEqual([
      'b',
      'a',
    ]);
  });
});

describe('dos por persona', () => {
  const rangos = (ataques: AtaqueDelDia[]) => bajo(ataques).map((f) => [f.peleon, f.rank]);

  it('el tercero del mismo dueno no ocupa puesto', () => {
    const mio = { dueno: 'yo' };
    const ataques = [
      ...veces(4, 'm1', mio),
      ...veces(3, 'm2', mio),
      ...veces(2, 'm3', mio),
      ataque('otro'),
    ];
    expect(rangos(ataques)).toEqual([
      ['m1', 1],
      ['m2', 2],
      ['otro', 3],
      ['m3', null],
    ]);
  });

  it('sin dueno, cada uno por su cuenta', () => {
    const nadie = { dueno: null };
    const ataques = [ataque('a', nadie), ataque('b', nadie), ataque('c', nadie)];
    expect(rangos(ataques)).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ]);
  });
});

describe('ataquesQueQuedan', () => {
  it('a quien no ha atacado, todos, con la gratis', () => {
    expect(ataquesQueQuedan([], 'yo')).toEqual({ quedan: 7, gratis: true });
  });

  it('a quien ya ataco, los que le cuentan aun', () => {
    expect(ataquesQueQuedan(bajo(veces(2, 'yo')), 'yo')).toEqual({ quedan: 5, gratis: true });
  });

  it('dice si lo que queda es la gratis o uno normal', () => {
    const sinNormales = bajo(veces(8, 'yo'));
    expect(ataquesQueQuedan(sinNormales, 'yo')).toEqual({ quedan: 1, gratis: true });
    const sinGratis = bajo([...veces(5, 'yo'), ataque('yo', { gratis: true })]);
    expect(ataquesQueQuedan(sinGratis, 'yo')).toEqual({ quedan: 1, gratis: false });
  });
});

describe('faltanParaPodio', () => {
  const podio = [...veces(5, 'a'), ...veces(4, 'b'), ...veces(3, 'c')];

  it('0 dentro; un punto mas que el tercero fuera', () => {
    const tabla = bajo([...podio, ...veces(2, 'yo')]);
    expect(faltanParaPodio(tabla, 'c', 'd-c')).toBe(0);
    expect(faltanParaPodio(tabla, 'yo', 'd-yo')).toBe(4);
  });

  it('con hueco, basta uno; y quien no ha atacado tiene todo por gastar', () => {
    expect(faltanParaPodio([], 'yo', 'd-yo')).toBe(1);
    expect(faltanParaPodio(bajo(podio), 'yo', 'd-yo')).toBe(10);
  });

  it('sin victorias le falta algo aunque sume mas que el tercero', () => {
    const tabla = bajo([
      ...veces(3, 'a'),
      ...veces(2, 'b'),
      ataque('c'),
      ...veces(3, 'yo', { gano: false }),
    ]);
    expect(faltanParaPodio(tabla, 'yo', 'd-yo')).toBe(1);
  });

  it('null si no llega ni ganando a un gigante con precio en cada ataque', () => {
    // Le queda la gratis, y lo mas que da un ataque son 7.
    const mios = [ataque('yo'), ...veces(5, 'yo', { gano: false, nivelRival: 4 })];
    const con = (tercero: AtaqueDelDia[]) =>
      faltanParaPodio(
        bajo([...veces(6, 'a'), ...veces(6, 'b'), ...tercero, ...mios]),
        'yo',
        'd-yo',
      );
    // 14 y 15 puntos, contra 8.
    expect(con([...veces(4, 'c'), ataque('c', { nivelRival: 4 })])).toBe(7);
    expect(con(veces(5, 'c'))).toBeNull();
  });

  it('null si ya van delante dos de su dueno', () => {
    const mio = { dueno: 'yo' };
    const tabla = bajo([
      ...veces(3, 'm1', mio),
      ...veces(2, 'm2', mio),
      ataque('m3', mio),
      ataque('otro'),
    ]);
    expect(faltanParaPodio(tabla, 'm3', 'yo')).toBeNull();
    expect(faltanParaPodio(tabla, 'm4', 'yo')).toBeNull();
  });

  it('sin victorias, los suyos con menos puntos no le tapan: ganando una los adelanta', () => {
    const mio = { dueno: 'yo' };
    const tabla = bajo([
      ataque('m1', mio),
      ataque('m2', mio),
      ...veces(3, 'm3', { ...mio, gano: false }),
    ]);
    expect(tabla.find((f) => f.peleon === 'm3')).toMatchObject({ rank: null, puntos: 6 });
    expect(faltanParaPodio(tabla, 'm3', 'yo')).toBe(1);
  });
});

it('la cinta de cada puesto del podio', () => {
  expect([1, 2, 3, 4].map(cintaDePuesto)).toEqual(['oro', 'plata', 'bronce', null]);
});
