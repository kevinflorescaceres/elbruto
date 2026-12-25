import { describe as group, expect, it } from 'vitest';
import { createBrute, growTo } from './brute.js';
import { getWeapon } from './catalog.js';
import { porCategoria } from './sensacion.js';
import { mulberry32 } from './prng.js';
import { comboDe, simulate } from './simulate.js';
import type { FightEvent } from './types.js';

/** Criterios de aceptacion de COMBATE.md §6. */

function pelea(seed: number, level = 1, pets: string[] = []) {
  const rng = mulberry32(seed);
  const a = { ...growTo(createBrute(`comb-${seed}-a`), level, rng), pets };
  const b = growTo(createBrute(`comb-${seed}-b`), level, rng);
  return simulate(a, b, seed * 7 + 5);
}

group('combos', () => {
  it('nunca encadenan mas de 3 impactos, y cada uno pega menos que el anterior', () => {
    for (let seed = 0; seed < 600; seed++) {
      const log = pelea(seed, (seed % 20) + 1).log as FightEvent[];
      let enCadena = 0;
      let anterior = Infinity;

      for (const event of log) {
        if (event.type === 'attack' || event.type === 'counter') {
          enCadena = 0;
          anterior = Infinity;
          continue;
        }
        if (event.type !== 'damage') continue;

        enCadena += 1;
        if (enCadena > 3) throw new Error(`semilla ${seed}: cadena de ${enCadena} impactos`);
        // <= y no <: el dano tiene suelo de 1, asi que dos seguidos pueden valer 1.
        if (event.amount > anterior) {
          throw new Error(`semilla ${seed}: ${event.amount} despues de ${anterior}`);
        }
        anterior = event.amount;
      }
    }
  });

  it('entre peleones cuenta la diferencia de ritmo: a ritmos iguales manda el arma', () => {
    const con = (speed: number, isPet = false) => ({ speed, isPet });
    const [chaira, tranca] = [getWeapon('chaira'), getWeapon('tranca')];
    for (const ritmo of [3, 14, 32]) {
      expect(comboDe(chaira, con(ritmo), con(ritmo))).toBe(28);
      expect(comboDe(tranca, con(ritmo), con(ritmo))).toBe(9);
    }
    // Tres por punto de diferencia, entre 0 y 45.
    expect(comboDe(tranca, con(18), con(14))).toBe(21);
    expect(comboDe(tranca, con(10), con(14))).toBe(0);
    expect(comboDe(chaira, con(30), con(14))).toBe(45);
    // Con un bicho de por medio, solo el ritmo de quien pega.
    expect(comboDe(tranca, con(5), con(0, true))).toBe(15);
    expect(comboDe(tranca, con(7, true), con(20))).toBe(21);
  });
});

group('integridad del log', () => {
  it('nada ocurre despues del evento end', () => {
    for (let seed = 0; seed < 400; seed++) {
      const log = pelea(seed, (seed % 30) + 1).log as FightEvent[];
      const fin = log.findIndex((e) => e.type === 'end');
      expect(fin).toBeGreaterThan(-1);
      expect(fin).toBe(log.length - 1);
    }
  });

  it('el dano recibido cuadra con la vida perdida', () => {
    for (let seed = 0; seed < 400; seed++) {
      const log = pelea(seed, (seed % 30) + 1, seed % 4 === 0 ? ['chucho'] : [])
        .log as FightEvent[];
      const inicial = new Map<string, number>();
      const balance = new Map<string, number>();
      const ultima = new Map<string, number>();

      for (const event of log) {
        if (event.type === 'spawn') {
          inicial.set(event.id, event.hp);
          balance.set(event.id, 0);
          ultima.set(event.id, event.hp);
        } else if (event.type === 'damage' || event.type === 'heal') {
          const signo = event.type === 'damage' ? -1 : 1;
          balance.set(event.id, (balance.get(event.id) ?? 0) + signo * event.amount);
          ultima.set(event.id, event.hp);
        }
      }

      // Curarse tiene tope, y el tope descuadra la suma: se mide sin curaciones.
      if (log.some((e) => e.type === 'heal')) continue;

      for (const [id, fin] of ultima) {
        const esperado = (inicial.get(id) ?? 0) + (balance.get(id) ?? 0);
        // Al morir, el dano sobrante se recorta en 0: la suma queda en negativo.
        if (fin === 0) expect(esperado).toBeLessThanOrEqual(0);
        else expect(fin).toBe(esperado);
      }
    }
  });
});

group('equilibrio', () => {
  it('ninguna categoria de arma domina ni es inutil a nivel 1', () => {
    // Cara a cara entre categorias distintas. Medir "tener arma contra no
    // tenerla" daria 86% para todas: eso mide arma > mania, no dominancia.
    for (const [cat, fila] of porCategoria(8000)) {
      if (fila.con < 60) continue;
      const tasa = (fila.gana / fila.con) * 100;
      if (tasa > 60 || tasa < 40) {
        throw new Error(`${cat} gana el ${tasa.toFixed(1)}% (n=${fila.con})`);
      }
    }
  });

  it('el primer golpe se reparte cerca del 50/50', () => {
    let primeroA = 0;
    const total = 1500;

    for (let seed = 0; seed < total; seed++) {
      const log = pelea(seed, (seed % 10) + 1).log as FightEvent[];
      const primero = log.find((e) => e.type === 'turn');
      if (primero?.type === 'turn' && primero.id === 'A') primeroA += 1;
    }

    const porcentaje = (primeroA / total) * 100;
    expect(porcentaje).toBeGreaterThan(45);
    expect(porcentaje).toBeLessThan(55);
  });
});

/** Combates donde A lleva la mana pedida, de varios niveles. */
function conMana(skill: string, combates = 300) {
  return Array.from({ length: combates }, (_, seed) => {
    const rng = mulberry32(seed + 900);
    const nivel = (seed % 20) + 1;
    const base = growTo(createBrute(`mana-${skill}-${seed}-a`), nivel, rng);
    const a = base.skills.includes(skill) ? base : { ...base, skills: [...base.skills, skill] };
    const b = growTo(createBrute(`mana-${skill}-${seed}-b`), nivel, rng);
    return { log: simulate(a, b, seed * 13 + 1).log as FightEvent[], b };
  });
}

const disparos = (log: FightEvent[], skill: string) =>
  log.flatMap((e, i) => (e.type === 'skill' && e.id === 'A' && e.skill === skill ? [i] : []));

group('manas de disparo (motor 5)', () => {
  it('Cuero Curtido deja de pie con 1 de vida, una sola vez, y corta el combo', () => {
    let vistos = 0;
    for (const { log } of conMana('cuero-curtido')) {
      const veces = disparos(log, 'cuero-curtido');
      expect(veces.length).toBeLessThanOrEqual(1);
      for (const i of veces) {
        vistos++;
        const golpe = log[i - 1];
        expect(golpe).toMatchObject({ type: 'damage', id: 'A', hp: 1 });
        // Lo siguiente no es otro impacto del mismo combo.
        expect(log[i + 1]?.type).not.toBe('hit');
      }
    }
    expect(vistos).toBeGreaterThan(0);
  });

  it('Resuello salta una vez, al bajar del 30% de vida', () => {
    let vistos = 0;
    for (const { log } of conMana('resuello')) {
      const veces = disparos(log, 'resuello');
      expect(veces.length).toBeLessThanOrEqual(1);
      const maxHp = log.find((e) => e.type === 'spawn' && e.id === 'A');
      for (const i of veces) {
        vistos++;
        const golpe = log
          .slice(0, i)
          .reverse()
          .find((e) => e.type === 'damage' && e.id === 'A');
        if (golpe?.type !== 'damage' || maxHp?.type !== 'spawn') throw new Error('sin golpe');
        expect(golpe.hp * 100).toBeLessThanOrEqual(30 * maxHp.maxHp);
      }
    }
    expect(vistos).toBeGreaterThan(0);
  });

  it('Pies Ligeros: tras esquivar, el siguiente ataque no se esquiva', () => {
    let vistos = 0;
    for (const { log } of conMana('pies-ligeros')) {
      for (const i of disparos(log, 'pies-ligeros')) {
        vistos++;
        expect(log[i - 1]).toMatchObject({ type: 'attack', id: 'A' });
        expect(log[i + 1]?.type).not.toBe('evade');
        // Y antes hubo una esquiva suya sin gastar.
        expect(log.slice(0, i).some((e) => e.type === 'evade' && e.id === 'A')).toBe(true);
      }
    }
    expect(vistos).toBeGreaterThan(0);
  });

  it('Brazo de Fragua se juega en el primer ataque, entre o no, una sola vez', () => {
    let vistos = 0;
    let perdidos = 0;
    for (const { log } of conMana('brazo-de-fragua')) {
      const veces = disparos(log, 'brazo-de-fragua');
      expect(veces.length).toBeLessThanOrEqual(1);
      for (const i of veces) {
        vistos++;
        // Sale en el primer ataque de A (Pies Ligeros puede anunciarse antes).
        const antes = log
          .slice(0, i)
          .filter((e) => e.type !== 'skill')
          .at(-1);
        expect(antes).toMatchObject({ type: 'attack', id: 'A' });
        expect(log.slice(0, i).filter((e) => e.type === 'attack' && e.id === 'A')).toHaveLength(1);
        // Y se gasta aunque no entre.
        const despues = log.slice(i + 1).find((e) => e.type !== 'skill');
        expect(['hit', 'evade', 'block']).toContain(despues?.type);
        if (despues?.type !== 'hit') perdidos++;
      }
    }
    expect(vistos).toBeGreaterThan(0);
    expect(perdidos).toBeGreaterThan(0);
  });

  it('la Seguidilla ataca tres veces seguidas antes de que actue nadie mas', () => {
    let completas = 0;
    for (const { log } of conMana('zurriagazo')) {
      for (const i of disparos(log, 'zurriagazo')) {
        // Hasta el siguiente turno de quien sea: los contraataques del rival no cuentan.
        const fin = log.findIndex((e, j) => j > i && (e.type === 'turn' || e.type === 'end'));
        const tanda = log.slice(i + 1, fin === -1 ? undefined : fin);
        // Un contraataque de A tambien es un `attack` suyo: se descuenta.
        const deA = (tipo: string) =>
          tanda.filter((e) => e.type === tipo && 'id' in e && e.id === 'A').length;
        const ataques = deA('attack') - deA('counter');
        expect(ataques).toBeLessThanOrEqual(3);
        if (ataques === 3) completas++;
        // Menos de tres solo si la pelea se acabo por el camino.
        else expect(tanda.some((e) => e.type === 'death')).toBe(true);
      }
    }
    expect(completas).toBeGreaterThan(0);
  });

  it('Desjarrete sirve contra quien va a punos: la patada golpea igual', () => {
    let aPunos = 0;
    for (const { log } of conMana('desjarrete')) {
      for (const i of disparos(log, 'desjarrete')) {
        const siguiente = log.slice(i + 1).find((e) => e.type !== 'disarm' && e.type !== 'move');
        expect(siguiente).toMatchObject({ type: 'attack', id: 'A' });
        if (log[i + 1]?.type !== 'disarm') aPunos++;
      }
    }
    expect(aPunos).toBeGreaterThan(0);
  });

  it('la patada pega el doble que un golpe a punos', () => {
    const danos = { patada: [] as number[], puno: [] as number[] };
    for (let seed = 0; seed < 400; seed++) {
      const a = { ...createBrute('Pateador'), weapons: [], skills: ['desjarrete'], pets: [] };
      const b = { ...createBrute('Pateado'), weapons: [], skills: [], pets: [] };
      const { log } = simulate(a, b, seed);
      log.forEach((e, i) => {
        // Solo el primer impacto de cada ataque: los del combo pegan menos.
        const dano = log[i + 2];
        if (e.type !== 'attack' || e.id !== 'A' || log[i + 1]?.type !== 'hit') return;
        if (dano?.type !== 'damage') return;
        const antes = log.slice(0, i).filter((x) => x.type !== 'move');
        danos[antes.at(-1)?.type === 'skill' ? 'patada' : 'puno'].push(dano.amount);
      });
    }
    const media = (xs: number[]): number => xs.reduce((x, y) => x + y, 0) / xs.length;
    expect(danos.patada.length).toBeGreaterThan(200);
    expect(media(danos.patada) / media(danos.puno)).toBeCloseTo(2, 0);
    expect(media(danos.patada) / media(danos.puno)).toBeGreaterThan(1.8);
  });

  it('Desjarrete es una patada: un solo impacto a punos, y el arma en mano ni se gasta', () => {
    let armados = 0;
    for (const { log } of conMana('desjarrete')) {
      for (const i of disparos(log, 'desjarrete')) {
        const resto = log.slice(i + 1);
        const golpe = resto.findIndex((e) => e.type === 'attack');
        expect(resto[golpe]).toMatchObject({ type: 'attack', id: 'A', weapon: 'punos' });
        // Hasta el siguiente ataque o turno de quien sea, o el final: como mucho un impacto de A.
        const tras = resto.slice(golpe + 1);
        const fin = tras.findIndex((e) => ['attack', 'counter', 'turn'].includes(e.type));
        const tramo = fin === -1 ? tras : tras.slice(0, fin);
        expect(tramo.filter((e) => e.type === 'hit' && e.id === 'A').length).toBeLessThanOrEqual(1);
        expect(tramo.some((e) => e.type === 'weaponLost' && e.id === 'A')).toBe(false);
        // Motor 8: la patada siempre entra (se puede parar, no esquivar) y no se contesta.
        expect(tras[0]?.type).not.toBe('evade');
        expect(tras[fin]?.type).not.toBe('counter');
        // Con que se pegaba antes de la mana: si era un arma, la patada no la suelta.
        const antes = log
          .slice(0, i)
          .filter((e) => e.type === 'attack' && e.id === 'A')
          .at(-1);
        if (antes?.type === 'attack' && antes.weapon !== 'punos') armados++;
      }
    }
    expect(armados).toBeGreaterThan(0);
  });
});

group('contraataque (motor 8)', () => {
  it('tras esquivar contesta quien tiene mas reflejos, y nada quien tiene muchos menos', () => {
    let esquivas = 0;
    let contras = 0;
    let delLento = 0;
    for (let seed = 0; seed < 200; seed++) {
      // Sin manas ni armas: ni Revire ni arma larga, solo los reflejos.
      const base = {
        ...growTo(createBrute(`contra-${seed}`), 5, mulberry32(seed)),
        weapons: [],
        skills: [],
        pets: [],
      };
      const agil = { ...base, agility: base.agility + 8 };
      for (const e of simulate(agil, base, seed).log as FightEvent[]) {
        if (e.type === 'evade' && e.id === 'A') esquivas++;
        if (e.type === 'counter' && e.id === 'A') contras++;
        if (e.type === 'counter' && e.id === 'B') delLento++;
      }
    }
    expect(delLento).toBe(0);
    // 5 + 2 por cada uno de los 8 puntos de diferencia: 21, al tope de 20.
    expect(contras / esquivas).toBeGreaterThan(0.15);
    expect(contras / esquivas).toBeLessThan(0.25);
  });
});

group('bloqueo (motor 8)', () => {
  it('para algun golpe quien tiene mas fuerza, y ninguno quien tiene menos', () => {
    let recibidos = 0;
    let paradas = 0;
    let delFlojo = 0;
    for (let seed = 0; seed < 200; seed++) {
      // Sin manas ni armas: sin Mano Zurda, solo la fuerza.
      const base = {
        ...growTo(createBrute(`bloqueo-${seed}`), 5, mulberry32(seed)),
        weapons: [],
        skills: [],
        pets: [],
      };
      const fuerte = { ...base, strength: base.strength + 6 };
      for (const e of simulate(fuerte, base, seed).log as FightEvent[]) {
        // Lo que B no falla por esquiva: o lo para A, o le entra.
        if (e.type === 'block' && e.id === 'A') paradas++;
        if (e.type === 'block' && e.id === 'B') delFlojo++;
        if ((e.type === 'block' && e.id === 'A') || (e.type === 'hit' && e.id === 'B')) recibidos++;
      }
    }
    expect(delFlojo).toBe(0);
    // Un 1% por punto de diferencia: 6. Los `hit` cuentan cada impacto del combo, asi
    // que la proporcion sale algo por debajo.
    expect(paradas / recibidos).toBeGreaterThan(0.03);
    expect(paradas / recibidos).toBeLessThan(0.08);
  });
});
