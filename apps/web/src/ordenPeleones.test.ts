import { describe, expect, it } from 'vitest';
import type { BruteProfile } from '@camorra/shared';
import {
  cuantosSeVen,
  filtrarPeleones,
  guardarOrden,
  leerOrden,
  ORDEN_POR_DEFECTO,
  ordenarPeleones,
} from './ordenPeleones.js';
import type { Almacen } from './almacen.js';

/** Solo los campos que miran el orden y el filtro; el resto no importa aqui. */
function p(name: string, extra: Partial<BruteProfile> = {}): BruteProfile {
  return {
    name,
    level: 1,
    xp: 0,
    wins: 0,
    racha: 0,
    fightsLeftToday: 0,
    pendingLevelUp: false,
    ...extra,
  } as BruteProfile;
}

const nombres = (lista: BruteProfile[]) => lista.map((b) => b.name);

describe('ordenarPeleones', () => {
  it('por jugar: mejora pendiente, luego mas peleas hoy, luego el resto, sin perder la creacion', () => {
    const lista = [
      p('Sin peleas'),
      p('Dos peleas', { fightsLeftToday: 2 }),
      p('Mejora', { pendingLevelUp: true }),
      p('Una pelea', { fightsLeftToday: 1 }),
      p('Otra sin peleas'),
      p('Otras dos', { fightsLeftToday: 2 }),
    ];
    expect(nombres(ordenarPeleones(lista, 'jugar'))).toEqual([
      'Mejora',
      'Dos peleas',
      'Otras dos',
      'Una pelea',
      'Sin peleas',
      'Otra sin peleas',
    ]);
  });

  it('nivel: mayor primero, y a igual nivel el de mas experiencia', () => {
    const lista = [p('A', { level: 2, xp: 1 }), p('B', { level: 5 }), p('C', { level: 2, xp: 9 })];
    expect(nombres(ordenarPeleones(lista, 'nivel'))).toEqual(['B', 'C', 'A']);
  });

  it('nombre: alfabetico en espanol, sin que la tilde lo mande al final', () => {
    const lista = [p('Zorro'), p('Ñandú'), p('Álvaro'), p('nico'), p('Beto')];
    expect(nombres(ordenarPeleones(lista, 'nombre'))).toEqual([
      'Álvaro',
      'Beto',
      'nico',
      'Ñandú',
      'Zorro',
    ]);
  });

  it('victorias: mas primero; empate, el mas antiguo', () => {
    const lista = [p('A', { wins: 3 }), p('B', { wins: 7 }), p('C', { wins: 3 })];
    expect(nombres(ordenarPeleones(lista, 'victorias'))).toEqual(['B', 'A', 'C']);
  });

  it('racha: la mejor primero y las nulas al final', () => {
    const lista = [p('A', { racha: -2 }), p('B', { racha: null }), p('C', { racha: 4 }), p('D')];
    expect(nombres(ordenarPeleones(lista, 'racha'))).toEqual(['C', 'D', 'A', 'B']);
  });

  it('antiguedad: como llegan (el servidor los manda por creacion), e invertida, al reves', () => {
    const lista = [p('A'), p('B'), p('C')];
    expect(nombres(ordenarPeleones(lista, 'antiguedad'))).toEqual(['A', 'B', 'C']);
    expect(nombres(ordenarPeleones(lista, 'antiguedad', true))).toEqual(['C', 'B', 'A']);
  });

  it('invertido: el criterio da la vuelta pero los empates siguen por creacion', () => {
    const lista = [p('A', { level: 2 }), p('B', { level: 5 }), p('C', { level: 2 })];
    expect(nombres(ordenarPeleones(lista, 'nivel', true))).toEqual(['A', 'C', 'B']);
    expect(nombres(ordenarPeleones([p('Beto'), p('Álvaro'), p('Zorro')], 'nombre', true))).toEqual([
      'Zorro',
      'Beto',
      'Álvaro',
    ]);
  });

  it('racha invertida: la peor primero, y las nulas siguen al final', () => {
    const lista = [p('A', { racha: -2 }), p('B', { racha: null }), p('C', { racha: 4 })];
    expect(nombres(ordenarPeleones(lista, 'racha', true))).toEqual(['A', 'C', 'B']);
  });

  it('no toca la lista original', () => {
    const lista = [p('B'), p('A')];
    ordenarPeleones(lista, 'nombre');
    expect(nombres(lista)).toEqual(['B', 'A']);
  });
});

describe('filtrarPeleones', () => {
  const lista = [p('Matías Puñetas'), p('Rosca la Brava'), p('El Tila')];

  it('sin texto devuelve todos', () => {
    expect(filtrarPeleones(lista, '   ')).toHaveLength(3);
  });

  it('no distingue mayusculas ni tildes, en ninguno de los dos lados', () => {
    expect(nombres(filtrarPeleones(lista, 'matias'))).toEqual(['Matías Puñetas']);
    expect(nombres(filtrarPeleones(lista, 'PUÑE'))).toEqual(['Matías Puñetas']);
    expect(nombres(filtrarPeleones(lista, 'brává'))).toEqual(['Rosca la Brava']);
  });

  it('busca en cualquier parte del nombre', () => {
    expect(nombres(filtrarPeleones(lista, 'la'))).toEqual(['Rosca la Brava', 'El Tila']);
  });
});

describe('leerOrden / guardarOrden', () => {
  function almacen(): Almacen & { datos: Map<string, string> } {
    const datos = new Map<string, string>();
    return {
      datos,
      getItem: (k) => datos.get(k) ?? null,
      setItem: (k, v) => void datos.set(k, v),
    };
  }

  it('guarda y recupera el orden y el sentido', () => {
    const a = almacen();
    guardarOrden({ orden: 'nivel', inversa: true }, a);
    expect(leerOrden(a)).toEqual({ orden: 'nivel', inversa: true });
    guardarOrden({ orden: 'nombre', inversa: false }, a);
    expect(leerOrden(a)).toEqual({ orden: 'nombre', inversa: false });
  });

  it('un valor desconocido o ningun almacen dan el orden por defecto', () => {
    const a = almacen();
    const defecto = { orden: ORDEN_POR_DEFECTO, inversa: false };
    a.setItem('camorra:orden-peleones', 'tamano');
    expect(leerOrden(a)).toEqual(defecto);
    a.setItem('camorra:orden-peleones', 'nivel:de-lado');
    expect(leerOrden(a)).toEqual(defecto);
    expect(leerOrden(null)).toEqual(defecto);
    expect(() => guardarOrden({ orden: 'nivel', inversa: false }, null)).not.toThrow();
  });

  it('un almacen que lanza no rompe nada', () => {
    const roto: Almacen = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(leerOrden(roto)).toEqual({ orden: ORDEN_POR_DEFECTO, inversa: false });
    expect(() => guardarOrden({ orden: 'nivel', inversa: false }, roto)).not.toThrow();
  });
});

describe('cuantosSeVen', () => {
  it('seis, doce y despues todos', () => {
    expect([0, 1, 2].map((tanda) => cuantosSeVen(20, tanda))).toEqual([6, 12, 20]);
  });

  it('no corta la lista para esconder uno solo', () => {
    expect(cuantosSeVen(7, 0)).toBe(7);
    expect(cuantosSeVen(8, 0)).toBe(6);
    expect(cuantosSeVen(13, 1)).toBe(13);
  });

  it('con pocos se ven todos', () => {
    expect(cuantosSeVen(2, 0)).toBe(2);
    expect(cuantosSeVen(6, 0)).toBe(6);
  });
});
