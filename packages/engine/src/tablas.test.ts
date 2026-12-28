import { describe, expect, it } from 'vitest';
import {
  ataquesQueQuedan,
  cintaDePuesto,
  faltanParaPodio,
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

describe('orden', () => {
  it('manda ganar mas', () => {
    expect(orden([ataque('a'), ...veces(2, 'b')])).toEqual(['b', 'a']);
  });

  it('a igualdad, quien vencio a rivales de mas nivel que el suyo', () => {
    // Un nivel 8 que gana a un 7 no pasa a un nivel 5 que gana a un 6.
    const ataques = [
      ataque('grande', { nivel: 8, nivelRival: 7 }),
      ataque('chico', { nivel: 5, nivelRival: 6 }),
    ];
    expect(orden(ataques)).toEqual(['chico', 'grande']);
  });

  it('despues, menos derrotas; despues, quien llego antes', () => {
    expect(orden([ataque('a', { gano: false }), ataque('a'), ataque('b')])).toEqual(['b', 'a']);
    expect(orden([ataque('b'), ataque('a')])).toEqual(['b', 'a']);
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

  it('0 dentro; una mas que el tercero fuera', () => {
    const tabla = bajo([...podio, ...veces(2, 'yo')]);
    expect(faltanParaPodio(tabla, 'c', 'd-c')).toBe(0);
    expect(faltanParaPodio(tabla, 'yo', 'd-yo')).toBe(2);
  });

  it('con hueco, basta una; y quien no ha atacado tiene todo por gastar', () => {
    expect(faltanParaPodio([], 'yo', 'd-yo')).toBe(1);
    expect(faltanParaPodio(bajo(podio), 'yo', 'd-yo')).toBe(4);
  });

  it('null si no le alcanzan los ataques que cuentan', () => {
    // Le quedan dos normales y la gratis: 3. Necesita 4.
    const tabla = bajo([...podio, ...veces(4, 'yo', { gano: false })]);
    expect(faltanParaPodio(tabla, 'yo', 'd-yo')).toBeNull();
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
});

it('la cinta de cada puesto del podio', () => {
  expect([1, 2, 3, 4].map(cintaDePuesto)).toEqual(['oro', 'plata', 'bronce', null]);
});
