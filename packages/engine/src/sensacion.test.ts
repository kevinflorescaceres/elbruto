import { describe, expect, it } from 'vitest';
import { createBrute, growTo } from './brute.js';
import { mulberry32 } from './prng.js';
import { crecerEligiendo, medir, porCategoria, porDiferencia, porEstrategia } from './sensacion.js';
import type { Brute } from './types.js';

const elementos = (b: Brute): number => b.weapons.length + b.skills.length + b.pets.length;

describe('crecerEligiendo', () => {
  it('con 0 solo lleva la mana de salida y las dos armas entregadas, y con 100 mas que a cara o cruz', () => {
    let azar = 0;
    let siempre = 0;
    for (let i = 0; i < 50; i++) {
      const nuevo = createBrute(`crece-${i}`);
      expect(elementos(crecerEligiendo(nuevo, 12, mulberry32(i), 0))).toBe(3);
      siempre += elementos(crecerEligiendo(nuevo, 12, mulberry32(i), 100));
      azar += elementos(growTo(nuevo, 12, mulberry32(i)));
    }
    expect(siempre).toBeGreaterThan(azar);
  });
});

describe('porCategoria', () => {
  it('mide las cinco categorias a cualquier nivel, y cada pelea tiene un solo ganador', () => {
    for (const nivel of [1, 10]) {
      const filas = [...porCategoria(400, nivel).values()];
      expect(filas).toHaveLength(5);
      const con = filas.reduce((s, f) => s + f.con, 0);
      expect(filas.reduce((s, f) => s + f.gana, 0) * 2).toBe(con);
    }
  });
});

describe('porDiferencia', () => {
  it('cuanto mas nivel saca el rival, menos se gana', () => {
    const [abajo, igual, arriba] = [-1, 0, 3].map((d) => porDiferencia(500, 8, d)) as [
      number,
      number,
      number,
    ];
    expect(abajo).toBeGreaterThan(igual);
    expect(igual).toBeGreaterThan(arriba);
  });
});

describe('medir', () => {
  it('con bichos hay mas acciones que sin ellos', () => {
    const acciones = (conBichos: boolean): number =>
      medir(300, 20, conBichos).find((m) => m.nombre === 'acciones por combate')?.valor ?? 0;
    expect(acciones(true)).toBeGreaterThan(acciones(false));
  });
});

describe('porEstrategia', () => {
  it('mide las cinco, y a nivel 1 ninguna ha elegido nada: ganan lo mismo', () => {
    const tasas = [...porEstrategia(200, 1).values()];
    expect(tasas).toHaveLength(5);
    expect(new Set(tasas).size).toBe(1);
  });
});
