import { describe, expect, it } from 'vitest';
import {
  applyLevelUpOption,
  armasQueLleva,
  createBrute,
  maxHpFor,
  normalizarManejo,
  STATS,
  vidaPorAguante,
} from './brute.js';
import { simulate, simulateTeams } from './simulate.js';
import { validateLog } from './validate.js';
import type { Brute, FightEvent, ManejoArmas } from './types.js';

const conArmas = (nombre: string, weapons: string[]): Brute => ({
  ...createBrute(nombre),
  level: 10,
  weapons,
});
const rival = conArmas('Rival Manejo', ['jifero']);
const armasDelLog = (b: Brute, seed: number): string[] =>
  simulate(b, rival, seed).log.flatMap((e) =>
    (e.type === 'spawn' || e.type === 'attack' || e.type === 'drawWeapon') && e.id === 'A'
      ? [e.weapon]
      : [],
  );

describe('armas en casa', () => {
  const b = conArmas('Manejo', ['chaira', 'verduguillo', 'cascote']);

  it('sin ajuste, o con el vacio, pelea igual que siempre', () => {
    expect(armasQueLleva(b)).toEqual(b.weapons);
    for (let seed = 0; seed < 50; seed++) {
      expect(simulate({ ...b, manejo: { enCasa: [] } }, rival, seed)).toEqual(
        simulate(b, rival, seed),
      );
    }
  });

  it('la que se queda en casa no sale en la pelea', () => {
    const sin = { ...b, manejo: { enCasa: ['verduguillo'] } };
    expect(armasQueLleva(sin)).toEqual(['chaira', 'cascote']);
    for (let seed = 0; seed < 200; seed++) {
      expect(armasDelLog(sin, seed)).not.toContain('verduguillo');
    }
  });

  it('con todas en casa pelea a punos', () => {
    const nada = { ...b, manejo: { enCasa: [...b.weapons] } };
    for (let seed = 0; seed < 50; seed++) {
      expect(new Set(armasDelLog(nada, seed))).toEqual(new Set(['punos']));
    }
  });

  it('vale tambien en 2v2 y para quien defiende', () => {
    const sin = { ...b, manejo: { enCasa: ['verduguillo'] } };
    for (let seed = 0; seed < 50; seed++) {
      const { log } = simulateTeams([rival, rival], [sin, rival], seed);
      const usa = log.some(
        (e) => 'weapon' in e && e.weapon === 'verduguillo' && 'id' in e && e.id === 'B0',
      );
      expect(usa).toBe(false);
    }
  });

  it('un arma nueva se lleva sin tocar nada', () => {
    const sin = { ...b, manejo: { enCasa: ['chaira'] } };
    const subido = applyLevelUpOption(sin, { type: 'weapon', id: 'vara' }, 'speed');
    expect(armasQueLleva(subido)).toEqual(['verduguillo', 'cascote', 'vara']);
  });
});

describe('normalizarManejo', () => {
  it('empezar con algo que no lleva es empezar con la mejor', () => {
    const b = conArmas('Normal', ['chaira', 'vara']);
    const partida = (p: string, punos = false) =>
      normalizarManejo(b, { enCasa: ['vara'], partida: p, punos }).partida;
    expect(['azar', 'mejor', 'chaira'].map((p) => partida(p))).toEqual(['azar', 'mejor', 'chaira']);
    // Ajena, en casa y los punos sin activar.
    expect(['tranca', 'vara', 'punos'].map((p) => partida(p))).toEqual(['mejor', 'mejor', 'mejor']);
    expect(partida('punos', true)).toBe('punos');
  });

  it('quita lo que no tiene y lo repetido', () => {
    const b = conArmas('Normal', ['chaira', 'vara']);
    expect(normalizarManejo(b, { enCasa: ['vara', 'tranca', 'vara', 'nada'] })).toEqual({
      enCasa: ['vara'],
    });
  });
});

const SEMILLAS = 300;
const conManejo = (weapons: string[], manejo: Partial<ManejoArmas>): Brute => ({
  ...conArmas('Rotador', weapons),
  // Mucha vida: que de tiempo a rotar.
  endurance: 40,
  skills: [],
  manejo: { enCasa: [], ...manejo },
});
const pelea = (b: Brute, seed: number): FightEvent[] => {
  const r = simulate(b, rival, seed);
  expect(validateLog(r), `semilla ${seed}`).toEqual([]);
  return r.log;
};
const armaInicial = (log: FightEvent[]): string | undefined =>
  log.flatMap((e) => (e.type === 'spawn' && e.id === 'A' ? [e.weapon] : []))[0];
const saca = (log: FightEvent[]): string[] =>
  log.flatMap((e) => (e.type === 'drawWeapon' && e.id === 'A' ? [e.weapon] : []));

describe('arma de partida (motor 9)', () => {
  it('empieza con la elegida, o con la mejor si ya no la lleva', () => {
    const armas = ['chaira', 'vara', 'tranca'];
    const mejor = armaInicial(pelea(conManejo(armas, { partida: 'mejor' }), 1));
    for (const id of armas) {
      expect(armaInicial(pelea(conManejo(armas, { partida: id }), 1))).toBe(id);
      const enCasa = { partida: id, enCasa: [id] };
      expect(armaInicial(pelea(conManejo(armas, enCasa), 1))).not.toBe(id);
    }
    expect(armaInicial(pelea(conManejo(armas, { partida: 'chuzo' }), 1))).toBe(mejor);
    // Los punos, solo si estan activos.
    expect(armaInicial(pelea(conManejo(armas, { partida: 'punos' }), 1))).toBe(mejor);
    expect(armaInicial(pelea(conManejo(armas, { partida: 'punos', punos: true }), 1))).toBe(
      'punos',
    );
  });

  it('sin ajuste empieza con una al azar', () => {
    const b = conArmas('Sin Ajuste', ['chaira', 'vara']);
    const vistas = new Set(Array.from({ length: 60 }, (_, s) => armaInicial(pelea(b, s))));
    expect(vistas).toEqual(new Set(['chaira', 'vara']));
  });

  it('al azar salen todas las que lleva, y los punos solo si estan activos', () => {
    const vistas = (punos: boolean): Set<string | undefined> => {
      const b = conManejo(['chaira', 'vara'], { partida: 'azar', punos });
      return new Set(Array.from({ length: 60 }, (_, s) => armaInicial(pelea(b, s))));
    };
    expect(vistas(false)).toEqual(new Set(['chaira', 'vara']));
    expect(vistas(true)).toEqual(new Set(['chaira', 'vara', 'punos']));
    expect(armaInicial(pelea(conManejo([], { partida: 'azar' }), 1))).toBe('punos');
  });
});

describe('rotacion (motor 9)', () => {
  const cambios = (rotacion: ManejoArmas['rotacion']): number => {
    let n = 0;
    for (let s = 0; s < SEMILLAS; s++)
      n += saca(pelea(conManejo(['chaira', 'puntilla', 'jifero'], { rotacion }), s)).length;
    return n;
  };

  it('mucho rota mas que a veces, que es lo de por defecto', () => {
    expect(cambios('mucho')).toBeGreaterThan(cambios('aveces'));
    expect(cambios(undefined)).toBe(cambios('aveces'));
  });

  it('nunca solo saca otra cuando se queda sin arma', () => {
    let repone = 0;
    for (let s = 0; s < SEMILLAS; s++) {
      let mano = '';
      for (const e of pelea(
        conManejo(['banqueta', 'jifero', 'chaira'], { rotacion: 'nunca' }),
        s,
      )) {
        if (e.type === 'spawn' && e.id === 'A') mano = e.weapon;
        if (e.type === 'weaponLost' && e.id === 'A') {
          expect(e.reason).not.toBe('soltada');
          mano = 'punos';
        }
        if (e.type !== 'drawWeapon' || e.id !== 'A') continue;
        expect(mano, `semilla ${s}`).toBe('punos');
        mano = e.weapon;
        repone += 1;
      }
    }
    expect(repone).toBeGreaterThan(20);
  });

  it('la larga y la pesada caen al suelo y no vuelven; las demas se guardan', () => {
    let vuelven = 0;
    const sueltas = new Set<string>();
    for (let s = 0; s < SEMILLAS; s++) {
      const log = pelea(
        conManejo(['chaira', 'jifero', 'vara', 'tranca'], { rotacion: 'mucho' }),
        s,
      );
      const suelo = new Set<string>();
      for (const e of log) {
        if (e.type === 'weaponLost' && e.id === 'A') {
          suelo.add(e.weapon);
          if (e.reason === 'soltada') sueltas.add(e.weapon);
        }
        if (e.type === 'drawWeapon' && e.id === 'A') expect(suelo.has(e.weapon)).toBe(false);
      }
      const sacadas = saca(log);
      if (new Set(sacadas).size < sacadas.length) vuelven += 1;
    }
    expect(sueltas).toEqual(new Set(['vara', 'tranca']));
    expect(vuelven).toBeGreaterThan(20);
  });

  it('sacar y atacar van en el mismo turno', () => {
    for (let s = 0; s < SEMILLAS; s++) {
      const log = pelea(conManejo(['chaira', 'cuchillos', 'vara'], { rotacion: 'mucho' }), s);
      log.forEach((e, i) => {
        if (e.type !== 'drawWeapon') return;
        const ataque = log.slice(i + 1).find((x) => x.type !== 'move');
        expect(ataque, `semilla ${s}`).toMatchObject({ id: e.id, weapon: e.weapon });
        expect(['attack', 'throwWeapon']).toContain(ataque?.type);
      });
    }
  });

  it('una arrojadiza guardada conserva sus tiros gastados', () => {
    for (let s = 0; s < SEMILLAS; s++) {
      const log = pelea(conManejo(['cascote', 'chaira'], { rotacion: 'mucho' }), s);
      const tiros = log.filter(
        (e) => e.type === 'throwWeapon' && e.id === 'A' && e.weapon === 'cascote',
      );
      expect(tiros.length, `semilla ${s}`).toBeLessThanOrEqual(3);
    }
  });

  it('los punos activos entran en la rotacion y no se pierden nunca', () => {
    let aPunos = 0;
    for (let s = 0; s < SEMILLAS; s++) {
      const log = pelea(conManejo(['chaira'], { rotacion: 'mucho', punos: true }), s);
      if (saca(log).includes('punos')) aPunos += 1;
      expect(log.some((e) => e.type === 'weaponLost' && e.weapon === 'punos')).toBe(false);
    }
    expect(aPunos).toBeGreaterThan(20);
  });
});

describe('el primer turno (motor 10)', () => {
  /** Lo que hace A en su primer turno, y el arma con que llega a el. */
  const primerTurno = (log: FightEvent[]): { mano: string | undefined; tramo: FightEvent[] } => {
    const inicio = log.findIndex((e) => e.type === 'turn' && e.id === 'A');
    if (inicio === -1) return { mano: undefined, tramo: [] };
    const resto = log.slice(inicio + 1);
    const fin = resto.findIndex((e) => e.type === 'turn');
    const perdida = log
      .slice(0, inicio)
      .some(
        (e) =>
          (e.type === 'weaponLost' && e.id === 'A') || (e.type === 'disarm' && e.target === 'A'),
      );
    return {
      mano: perdida ? 'punos' : armaInicial(log),
      tramo: fin === -1 ? resto : resto.slice(0, fin),
    };
  };
  const deA = (tramo: FightEvent[], type: 'drawWeapon' | 'throwWeapon'): boolean =>
    tramo.some((e) => e.type === type && e.id === 'A');

  it('ni cambia ni lanza el arma de mano con la que empieza, y despues si', () => {
    let despues = 0;
    for (const partida of ['hachuela', 'tranca', 'punos']) {
      const b = conManejo(['hachuela', 'tranca', 'jifero'], {
        partida,
        rotacion: 'mucho',
        punos: true,
      });
      for (let s = 0; s < SEMILLAS; s++) {
        const log = pelea(b, s);
        const { mano, tramo } = primerTurno(log);
        if (mano !== partida) continue;
        expect(deA(tramo, 'drawWeapon'), `${partida}, semilla ${s}`).toBe(false);
        expect(deA(tramo, 'throwWeapon'), `${partida}, semilla ${s}`).toBe(false);
        if (deA(log, 'drawWeapon') || deA(log, 'throwWeapon')) despues += 1;
      }
    }
    expect(despues).toBeGreaterThan(SEMILLAS);
  });

  it('una arrojadiza se lanza desde el primero: es su forma de atacar', () => {
    const b = conManejo(['cascote', 'jifero'], { partida: 'cascote', rotacion: 'mucho' });
    for (let s = 0; s < SEMILLAS; s++) {
      const { mano, tramo } = primerTurno(pelea(b, s));
      if (mano !== 'cascote' || tramo.length === 0) continue;
      expect(deA(tramo, 'throwWeapon'), `semilla ${s}`).toBe(true);
      expect(deA(tramo, 'drawWeapon'), `semilla ${s}`).toBe(false);
    }
  });

  it('si le quitan el arma antes de su primer turno, puede sacar otra', () => {
    const barre = { ...rival, skills: ['desjarrete'] };
    const b = conManejo(['jifero', 'chaira'], { partida: 'jifero', rotacion: 'nunca' });
    let repone = 0;
    for (let s = 0; s < 1500; s++) {
      const { mano, tramo } = primerTurno(simulate(b, barre, s).log);
      if (mano === 'punos' && deA(tramo, 'drawWeapon')) repone += 1;
    }
    expect(repone).toBeGreaterThan(20);
  });
});

describe('sorpresa al sacar un arma (motor 9)', () => {
  it('el ataque con el que la saca pega mas que los demas con la misma', () => {
    const danos = { saca: [] as number[], sigue: [] as number[] };
    for (let s = 0; s < 1500; s++) {
      const log = pelea(conManejo(['jifero', 'porra'], { rotacion: 'mucho' }), s);
      log.forEach((e, i) => {
        if (e.type !== 'attack' || e.id !== 'A' || e.weapon !== 'jifero') return;
        const [previo, antes] = [log[i - 1], log[i - 2]];
        const dano = log[i + 2];
        if (previo?.type !== 'move' || dano?.type !== 'damage' || dano.id !== 'B') return;
        danos[antes?.type === 'drawWeapon' ? 'saca' : 'sigue'].push(dano.amount);
      });
    }
    const media = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(danos.saca.length).toBeGreaterThan(50);
    expect(media(danos.saca) / media(danos.sigue)).toBeGreaterThan(1.15);
  });
});

describe('el punto de cada arma (motor 9)', () => {
  it('elegirla suma uno a la estadistica que se elija, sea del tipo que sea', () => {
    const b = conArmas('Punto', []);
    for (const punto of STATS) {
      const con = applyLevelUpOption(b, { type: 'weapon', id: 'chaira' }, punto);
      expect(con).toEqual({ ...b, weapons: ['chaira'], [punto]: b[punto] + 1 });
    }
  });

  it('sin decir donde van los puntos, falla', () => {
    const b = conArmas('Punto', []);
    expect(() => applyLevelUpOption(b, { type: 'weapon', id: 'chaira' })).toThrow();
  });

  it('desde la tercera suma dos', () => {
    const puntos = (tiene: string[]): number => {
      const b = conArmas('Punto', tiene);
      return (
        applyLevelUpOption(b, { type: 'weapon', id: 'tranca' }, 'strength').strength - b.strength
      );
    };
    expect(puntos(['chaira'])).toBe(1);
    expect(puntos(['chaira', 'vara'])).toBe(2);
    expect(puntos(['chaira', 'vara', 'porra', 'cascote'])).toBe(2);
  });
});

describe('la vida por nivel (motor 9)', () => {
  it('a nivel 1 es la de siempre, y sube cada nivel sin saltos', () => {
    expect(maxHpFor(4, 1)).toBe(74);
    let antes = maxHpFor(4, 2) - maxHpFor(4, 1);
    for (let nivel = 3; nivel <= 100; nivel++) {
      const sube = maxHpFor(4, nivel) - maxHpFor(4, nivel - 1);
      expect(sube).toBeGreaterThanOrEqual(4);
      // El redondeo mueve uno; un tramo nuevo moveria mas.
      expect(Math.abs(sube - antes)).toBeLessThanOrEqual(1);
      antes = sube;
    }
  });

  it('cada punto de aguante da mas vida a mas nivel, cada vez menos', () => {
    expect(vidaPorAguante(1)).toBe(5);
    const [diez, veinte, cien] = [10, 20, 100].map(vidaPorAguante) as [number, number, number];
    expect(diez).toBeGreaterThan(6);
    expect(veinte - diez).toBeLessThan(diez - 5);
    expect(cien).toBeLessThan(7.5);
  });
});
