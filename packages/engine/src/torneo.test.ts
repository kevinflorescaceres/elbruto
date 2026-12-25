import { describe, expect, it } from 'vitest';
import { createBrute, growTo } from './brute.js';
import { mulberry32 } from './prng.js';
import { simulate } from './simulate.js';
import { jugarTorneo, nombreDeRonda, rondasDe, type Inscrito, type PeleaTorneo } from './torneo.js';

const inscrito = (i: number, dueno = `d${i}`, nivel = 1): Inscrito => ({
  id: `p${String(i).padStart(2, '0')}`,
  dueno,
  brute: growTo(createBrute(`Peleador ${i}`), nivel, mulberry32(i)),
});

const lista = (n: number, dueno?: (i: number) => string): Inscrito[] =>
  Array.from({ length: n }, (_, i) => inscrito(i, dueno?.(i)));

const deRonda = (peleas: PeleaTorneo[], ronda: number) =>
  peleas.filter((p) => p.ronda === ronda).sort((x, y) => x.puesto - y.puesto);

const ganador = (p: PeleaTorneo): Inscrito => (p.gana === 'B' && p.b !== null ? p.b : p.a);

/** Lo que identifica un cuadro: quien cruza con quien en la primera ronda. */
const cuadro = (peleas: PeleaTorneo[]) =>
  deRonda(peleas, 1).map((p) => `${p.a.id}-${p.b?.id ?? 'libre'}`);

describe('torneo: rondas', () => {
  it.each([
    [3, 0],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [16, 4],
    [17, 5],
    [64, 6],
    [65, 7],
  ])('con %i inscritos hay %i rondas', (n, rondas) => {
    expect(rondasDe(n)).toBe(rondas);
  });

  it('las cuatro ultimas tienen nombre propio', () => {
    expect([1, 2, 3, 4, 5].map((r) => nombreDeRonda(r, 5))).toEqual([
      'Ronda 1',
      'Octavos',
      'Cuartos',
      'Semifinales',
      'Final',
    ]);
  });

  it('sin el minimo no hay peleas', () => {
    expect(jugarTorneo(lista(3), 1)).toEqual([]);
  });
});

describe('torneo: el cuadro', () => {
  it('cierra de 4 a 65 inscritos', () => {
    const todos = lista(65);
    for (let n = 4; n <= 65; n++) {
      const inscritos = todos.slice(0, n);
      const rondas = rondasDe(n);
      for (const seed of [1, 2, 3]) {
        const peleas = jugarTorneo(inscritos, seed);
        const caso = `n=${n} semilla=${seed}`;

        const primera = deRonda(peleas, 1).flatMap((p) => (p.b ? [p.a.id, p.b.id] : [p.a.id]));
        expect(primera.sort(), caso).toEqual(inscritos.map((i) => i.id));

        for (let r = 1; r <= rondas; r++) {
          const ronda = deRonda(peleas, r);
          expect(
            ronda.map((p) => p.puesto),
            caso,
          ).toEqual(Array.from({ length: 2 ** (rondas - r) }, (_, i) => i));
          for (const p of ronda) {
            expect(p.a.id, caso).not.toBe(p.b?.id);
            if (p.b === null) {
              expect([r, p.gana, p.seed, p.result], caso).toEqual([1, 'A', null, null]);
            } else {
              expect(p.result?.seed, caso).toBe(p.seed);
              expect(p.result?.winner, caso).toBe(p.gana);
            }
          }
          if (r === rondas) continue;
          for (const p of deRonda(peleas, r + 1)) {
            expect([p.a.id, p.b?.id], caso).toEqual(
              [ronda[2 * p.puesto], ronda[2 * p.puesto + 1]].map((q) => q && ganador(q).id),
            );
          }
        }
        expect(peleas, caso).toHaveLength(2 ** rondas - 1);
      }
    }
  });

  it('guarda el combate que da simulate con esa semilla', () => {
    for (const p of jugarTorneo(lista(6), 5)) {
      if (p.b === null || p.seed === null) continue;
      expect(p.result).toEqual(simulate(p.a.brute, p.b.brute, p.seed));
    }
  });

  it('dos del mismo dueno solo se cruzan en la final', () => {
    const repartos = [
      // Todos en parejas.
      (i: number) => `d${Math.floor(i / 2)}`,
      // Un par de parejas entre sueltos.
      (i: number) => (i < 4 ? `d${i % 2}` : `s${i}`),
    ];
    for (const dueno of repartos) {
      for (let n = 4; n <= 33; n++) {
        const inscritos = lista(n, dueno);
        for (const seed of [1, 2, 3]) {
          const antes = jugarTorneo(inscritos, seed).filter((p) => p.ronda < rondasDe(n));
          expect(
            antes.filter((p) => p.a.dueno === p.b?.dueno),
            `n=${n} semilla=${seed}`,
          ).toEqual([]);
        }
      }
    }
  });

  it('en cada mitad pasa directo el de menor nivel', () => {
    const inscritos = Array.from({ length: 6 }, (_, i) => inscrito(i, `d${i}`, i + 1));
    for (let seed = 1; seed <= 20; seed++) {
      const primera = deRonda(jugarTorneo(inscritos, seed), 1);
      for (const mitad of [primera.slice(0, 2), primera.slice(2)]) {
        const niveles = mitad
          .flatMap((p) => [p.a, ...(p.b ? [p.b] : [])])
          .map((i) => i.brute.level);
        const libres = mitad.filter((p) => p.b === null).map((p) => p.a.brute.level);
        expect(libres, `semilla=${seed}`).toEqual([Math.min(...niveles)]);
      }
    }
  });

  it('lo decide la semilla, no el orden de llegada', () => {
    const inscritos = lista(11, (i) => `d${Math.floor(i / 2)}`);
    const peleas = jugarTorneo(inscritos, 7);
    expect(jugarTorneo([...inscritos].reverse(), 7)).toEqual(peleas);
    expect(cuadro(jugarTorneo(inscritos, 8))).not.toEqual(cuadro(peleas));
  });

  it('usa las semillas de pelea que se le dan, sin tocar el sorteo', () => {
    const inscritos = lista(6);
    let n = 100;
    const peleas = jugarTorneo(inscritos, 7, () => n++);
    // Seis inscritos: dos pases directos, que no gastan semilla, y cinco peleas.
    const jugadas = peleas.filter((p) => p.b !== null);
    expect(jugadas.map((p) => p.seed)).toEqual([100, 101, 102, 103, 104]);
    for (const p of jugadas) {
      expect(p.result).toEqual(simulate(p.a.brute, p.b!.brute, p.seed!));
    }
    expect(cuadro(peleas)).toEqual(cuadro(jugarTorneo(inscritos, 7)));
  });
});
