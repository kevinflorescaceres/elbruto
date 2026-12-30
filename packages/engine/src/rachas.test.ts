import { describe, expect, it } from 'vitest';
import {
  RACHAS_INICIALES,
  actualizarRachas,
  diasSeguidosVivos,
  escalonRacha,
  rachaCortada,
  rachaVisible,
  reproducirRachas,
  siguienteMatagigantes,
  siguienteRacha,
  siguientesDiasSeguidos,
  type PeleaRachas,
  type RachasPeleon,
} from './rachas.js';

const base = (p: Partial<RachasPeleon> = {}): RachasPeleon => ({ ...RACHAS_INICIALES, ...p });

const pelea = (p: Partial<PeleaRachas> = {}): PeleaRachas => ({
  a: base(),
  b: base(),
  nivelA: 5,
  nivelB: 5,
  rivalAB: 0,
  rivalBA: 0,
  ganoA: true,
  ...p,
});

describe('siguienteRacha', () => {
  it('suma al ganar y reinicia desde negativo', () => {
    expect(siguienteRacha(0, true)).toBe(1);
    expect(siguienteRacha(-4, true)).toBe(1);
    expect(siguienteRacha(2, true)).toBe(3);
  });

  it('resta al perder y reinicia desde positivo', () => {
    expect(siguienteRacha(0, false)).toBe(-1);
    expect(siguienteRacha(5, false)).toBe(-1);
    expect(siguienteRacha(-2, false)).toBe(-3);
  });
});

describe('escalonRacha', () => {
  it('da 0 bajo 3 y 1, 2, 3 desde 3, 5, 10', () => {
    expect(escalonRacha(2)).toBe(0);
    expect(escalonRacha(3)).toBe(1);
    expect(escalonRacha(4)).toBe(1);
    expect(escalonRacha(5)).toBe(2);
    expect(escalonRacha(9)).toBe(2);
    expect(escalonRacha(10)).toBe(3);
    expect(escalonRacha(-7)).toBe(0);
  });
});

describe('rachaVisible', () => {
  it('usa el valor absoluto', () => {
    expect(rachaVisible(2)).toBe(false);
    expect(rachaVisible(3)).toBe(true);
    expect(rachaVisible(-3)).toBe(true);
    expect(rachaVisible(-2)).toBe(false);
  });
});

describe('siguienteMatagigantes', () => {
  it('suma al ganarle a un gigante', () => {
    expect(siguienteMatagigantes(2, 3, 5, true)).toBe(3);
  });

  it('se reinicia al perder contra un gigante', () => {
    expect(siguienteMatagigantes(2, 3, 5, false)).toBe(0);
  });

  it('no cambia contra un rival que no es gigante', () => {
    expect(siguienteMatagigantes(2, 5, 5, true)).toBe(2);
    expect(siguienteMatagigantes(2, 5, 5, false)).toBe(2);
    expect(siguienteMatagigantes(2, 5, 4, true)).toBe(2);
  });
});

describe('actualizarRachas', () => {
  it('avanza rachas y rivales de ambos lados sin tocar matagigantes', () => {
    const r = actualizarRachas(
      pelea({
        a: base({ racha: 4, mejorRacha: 4 }),
        b: base({ racha: 2, mejorRacha: 6 }),
        rivalAB: 1,
        rivalBA: -1,
      }),
    );
    expect(r.a.racha).toBe(5);
    expect(r.a.mejorRacha).toBe(5);
    expect(r.b.racha).toBe(siguienteRacha(2, false));
    expect(r.b.mejorRacha).toBe(6);
    expect(r.rivalAB).toBe(2);
    expect(r.rivalBA).toBe(-2);
    expect(r.a.matagigantes).toBe(0);
    expect(r.b.matagigantes).toBe(0);
  });

  it('cuenta al matagigantes cuando el de menor nivel gana', () => {
    const r = actualizarRachas(
      pelea({ a: base({ matagigantes: 2, mejorMatagigantes: 2 }), nivelA: 3, nivelB: 5 }),
    );
    expect(r.a.matagigantes).toBe(3);
    expect(r.a.mejorMatagigantes).toBe(3);
    expect(r.b.matagigantes).toBe(0);
  });

  it('reinicia matagigantes al perder contra un gigante, sin bajar el mejor', () => {
    const r = actualizarRachas(
      pelea({
        a: base({ matagigantes: 2, mejorMatagigantes: 4 }),
        nivelA: 3,
        nivelB: 5,
        ganoA: false,
      }),
    );
    expect(r.a.matagigantes).toBe(0);
    expect(r.a.mejorMatagigantes).toBe(4);
  });

  it('aplica matagigantes de forma simetrica al lado B', () => {
    const r = actualizarRachas(
      pelea({
        b: base({ matagigantes: 1, mejorMatagigantes: 1 }),
        nivelA: 5,
        nivelB: 3,
        ganoA: false,
      }),
    );
    expect(r.b.matagigantes).toBe(2);
    expect(r.b.mejorMatagigantes).toBe(2);
    expect(r.a.matagigantes).toBe(0);
  });

  it('no baja mejorRacha al perder', () => {
    const r = actualizarRachas(pelea({ a: base({ racha: 7, mejorRacha: 7 }), ganoA: false }));
    expect(r.a.racha).toBe(-1);
    expect(r.a.mejorRacha).toBe(7);
  });
});

describe('reproducirRachas', () => {
  it('reproduce el historial y guarda el estado previo de cada pelea', () => {
    const f = (id: string, a: string, b: string, ganoA: boolean) => ({
      id,
      a,
      b,
      nivelA: 5,
      nivelB: 5,
      ganoA,
    });
    const { peleones, rivales, antes } = reproducirRachas([
      f('1', 'A', 'B', true),
      f('2', 'A', 'B', true),
      f('3', 'A', 'B', false),
      f('4', 'A', 'C', true),
    ]);
    const a = peleones.get('A');
    expect(a?.racha).toBe(1);
    expect(a?.mejorRacha).toBe(2);
    expect(rivales.get('A|B')).toBe(-1);
    expect(rivales.get('B|A')).toBe(1);
    expect(antes.get('3')?.a.racha).toBe(2);
    expect(antes.get('3')?.b.racha).toBe(-2);
    expect(antes.get('3')?.rivalAB).toBe(2);
    expect(antes.get('4')?.a.racha).toBe(-1);
  });
});

describe('rachaCortada', () => {
  it('solo una derrota corta, y solo una racha que se veia', () => {
    expect(rachaCortada(false, 3)).toBe(3);
    expect(rachaCortada(false, 12)).toBe(12);
    expect(rachaCortada(false, 2)).toBeNull();
    expect(rachaCortada(false, -4)).toBeNull();
    expect(rachaCortada(true, 7)).toBeNull();
  });
});

describe('dias seguidos', () => {
  const hoy = '2026-12-14';
  const ayer = '2026-12-13';

  it('la primera pelea empieza en 1', () => {
    expect(siguientesDiasSeguidos(0, null, hoy, ayer)).toBe(1);
  });

  it('pelear otra vez el mismo dia no suma', () => {
    expect(siguientesDiasSeguidos(4, hoy, hoy, ayer)).toBe(4);
  });

  it('pelear tras haber peleado ayer suma uno', () => {
    expect(siguientesDiasSeguidos(4, ayer, hoy, ayer)).toBe(5);
  });

  it('saltarse un dia vuelve a empezar', () => {
    expect(siguientesDiasSeguidos(9, '2026-12-12', hoy, ayer)).toBe(1);
  });

  it('la de ayer sigue viva; la de antes, no', () => {
    expect(diasSeguidosVivos(3, ayer, hoy, ayer)).toBe(3);
    expect(diasSeguidosVivos(3, hoy, hoy, ayer)).toBe(3);
    expect(diasSeguidosVivos(3, '2026-12-12', hoy, ayer)).toBe(0);
    expect(diasSeguidosVivos(0, null, hoy, ayer)).toBe(0);
  });
});

describe('defensas seguidas', () => {
  const base = { ...RACHAS_INICIALES };
  const tras = (a: number, b: number, ganoA: boolean) => {
    const r = actualizarRachas({
      a: { ...base, defensas: a },
      b: { ...base, defensas: b },
      nivelA: 5,
      nivelB: 5,
      rivalAB: 0,
      rivalBA: 0,
      ganoA,
    });
    return [r.a.defensas, r.b.defensas];
  };

  it('suma quien aguanta y vuelve a cero quien cae; a quien ataca no le cambia', () => {
    expect(tras(4, 2, false)).toEqual([4, 3]);
    expect(tras(4, 2, true)).toEqual([4, 0]);
  });
});
