import { describe, expect, it } from 'vitest';
import { contarDestacables, elegirDestacadas, type PeleaDelDia } from './destacadas.js';

let n = 0;
function pelea(o: {
  nivelA: number;
  nivelB: number;
  ganoA: boolean;
  rachaA?: number;
  rachaB?: number;
  bots?: boolean;
  minuto?: number;
}): PeleaDelDia {
  n += 1;
  return {
    id: `f${n}`,
    createdAt: new Date(2026, 11, 13, 12, o.minuto ?? 0),
    ganoA: o.ganoA,
    a: { name: `A${n}`, slug: `a${n}`, level: o.nivelA, isBot: o.bots ?? false },
    b: { name: `B${n}`, slug: `b${n}`, level: o.nivelB, isBot: o.bots ?? false },
    rachaAntesA: o.rachaA ?? 0,
    rachaAntesB: o.rachaB ?? 0,
  };
}

describe('contarDestacables', () => {
  it('cuenta batacazos y rachas cortadas, no las peleas entre bots', () => {
    const peleas = [
      pelea({ nivelA: 3, nivelB: 6, ganoA: true, rachaB: 5 }),
      pelea({ nivelA: 3, nivelB: 6, ganoA: true }),
      pelea({ nivelA: 4, nivelB: 4, ganoA: true, rachaB: 3 }),
      pelea({ nivelA: 2, nivelB: 5, ganoA: true, bots: true }),
      pelea({ nivelA: 4, nivelB: 4, ganoA: true }),
    ];
    expect(contarDestacables(peleas)).toEqual({ batacazos: 2, rachasCortadas: 2 });
  });
});

describe('elegirDestacadas', () => {
  it('sin nada raro no destaca nada', () => {
    expect(elegirDestacadas([pelea({ nivelA: 3, nivelB: 3, ganoA: true })])).toEqual([]);
  });

  it('un batacazo: gana el pequeno contra un gigante', () => {
    const [d] = elegirDestacadas([pelea({ nivelA: 3, nivelB: 6, ganoA: true })]);
    expect(d).toMatchObject({ tipo: 'batacazo', racha: null });
    expect([d?.ganador.level, d?.perdedor.level]).toEqual([3, 6]);
  });

  it('perder contra un gigante no es batacazo', () => {
    expect(elegirDestacadas([pelea({ nivelA: 3, nivelB: 6, ganoA: false })])).toEqual([]);
  });

  it('una racha visible cortada, del lado que pierde', () => {
    const [d] = elegirDestacadas([pelea({ nivelA: 4, nivelB: 4, ganoA: true, rachaB: 5 })]);
    expect(d).toMatchObject({ tipo: 'racha', racha: 5 });
    expect(d?.perdedor.slug).toMatch(/^b/);
  });

  it('entre dos bots no destaca', () => {
    expect(elegirDestacadas([pelea({ nivelA: 2, nivelB: 5, ganoA: true, bots: true })])).toEqual(
      [],
    );
  });

  it('pone uno de cada tipo antes que un segundo batacazo mejor', () => {
    const grande = pelea({ nivelA: 1, nivelB: 4, ganoA: true });
    const otro = pelea({ nivelA: 2, nivelB: 5, ganoA: true });
    const racha = pelea({ nivelA: 3, nivelB: 3, ganoA: true, rachaB: 3 });
    const tipos = elegirDestacadas([grande, otro, racha]).map((d) => d.tipo);
    expect(tipos.slice(0, 2).sort()).toEqual(['batacazo', 'racha']);
    expect(tipos).toHaveLength(3);
  });

  it('una pelea que es las dos cosas sale una vez', () => {
    const doble = pelea({ nivelA: 2, nivelB: 5, ganoA: true, rachaB: 4 });
    expect(elegirDestacadas([doble])).toHaveLength(1);
  });

  it('no pasa de tres', () => {
    const muchas = Array.from({ length: 6 }, (_, i) =>
      pelea({ nivelA: 1, nivelB: 3 + i, ganoA: true }),
    );
    expect(elegirDestacadas(muchas)).toHaveLength(3);
    expect(elegirDestacadas(muchas)[0]?.perdedor.level).toBe(8);
  });

  it('a igual peso, la mas reciente', () => {
    const vieja = pelea({ nivelA: 1, nivelB: 4, ganoA: true, minuto: 1 });
    const nueva = pelea({ nivelA: 1, nivelB: 4, ganoA: true, minuto: 30 });
    expect(elegirDestacadas([vieja, nueva])[0]?.id).toBe(nueva.id);
  });
});
