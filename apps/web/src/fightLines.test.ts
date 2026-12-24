import { describe as group, expect, it } from 'vitest';
import {
  createBrute,
  growTo,
  mulberry32,
  simulate,
  simulateTeams,
  type FightEvent,
} from '@camorra/engine';
import {
  buildSteps,
  describe,
  resumenDelCombate,
  type Momento,
  type MomentoDuo,
} from './fightLines.js';

const replay = (seed: number) => {
  const rng = mulberry32(seed);
  const a = { ...growTo(createBrute(`vista-${seed}-a`), 12, rng), pets: ['mastin'] };
  const b = growTo(createBrute(`vista-${seed}-b`), 12, rng);
  return simulate(a, b, seed);
};

group('buildSteps', () => {
  it('convierte todo evento con texto y descarta los estructurales', () => {
    const fight = replay(7);
    const steps = buildSteps(fight);

    expect(steps.length).toBeGreaterThan(0);
    // Menos lineas que eventos: start, spawn, turn, move y hit no se pintan.
    expect(steps.length).toBeLessThan(fight.log.length);
    for (const step of steps) expect(step.text.length).toBeGreaterThan(0);
  });

  it('usa nombres, no ids, tambien para las mascotas', () => {
    const texto = buildSteps(replay(7))
      .map((s) => s.text)
      .join('\n');

    expect(texto).not.toMatch(/\bA-pet-0\b/);
    expect(texto).toMatch(/Mastín/);
  });

  it('la vida solo baja hasta 0 y nunca es negativa', () => {
    for (let seed = 0; seed < 50; seed++) {
      const fight = replay(seed);
      const steps = buildSteps(fight);
      const last = steps.at(-1);

      for (const step of steps) {
        expect(step.hpA).toBeGreaterThanOrEqual(0);
        expect(step.hpB).toBeGreaterThanOrEqual(0);
      }
      // Quien pierde acaba a 0; el log siempre termina con el evento `end`.
      const perdedorA = fight.winner === 'B';
      expect(perdedorA ? last?.hpA : last?.hpB).toBe(0);
    }
  });
});

group('describe', () => {
  const nombres: Record<string, string> = { A: 'Rufo', B: 'Pepa', 'B-pet-0': 'Chucho' };
  const nameOf = (id: string): string => nombres[id] ?? id;
  const lanza: FightEvent = { type: 'throwWeapon', id: 'A', target: 'B', weapon: 'cascote' };
  const contra: FightEvent = { type: 'counter', id: 'B', target: 'A' };
  const ataque = (id: string, target: string): FightEvent => ({
    type: 'attack',
    id,
    target,
    weapon: 'cascote',
  });

  it('soltar un arma al cambiar no es romperla', () => {
    const suelta: FightEvent = {
      type: 'weaponLost',
      id: 'A',
      weapon: 'verduguillo',
      reason: 'soltada',
    };
    expect(describe(suelta, nameOf)).toBe('Rufo suelta Pica.');
  });

  it('weaponLost rota y agotada tienen su frase', () => {
    const rota: FightEvent = { type: 'weaponLost', id: 'A', weapon: 'banqueta', reason: 'rota' };
    const agotada: FightEvent = {
      type: 'weaponLost',
      id: 'B',
      weapon: 'cuchillos',
      reason: 'agotada',
    };
    expect(describe(rota, nameOf)).toBe('A Rufo se le rompe Banqueta de Taberna.');
    expect(describe(rota, nameOf, { corto: true })).toBe('Banqueta de Taberna se hace añicos.');
    expect(describe(agotada, nameOf)).toBe('Pepa se queda sin Cuchillos de Tiro.');
    expect(describe(agotada, nameOf, { corto: true })).toBe('Se queda sin Cuchillos de Tiro.');
    // Camote es singular: "se le acaban Camote" no concordaba.
    expect(describe({ ...agotada, weapon: 'cascote' }, nameOf)).toBe('Pepa se queda sin Camote.');
  });

  it('un lanzamiento se cuenta una vez, no como lanzamiento y luego ataque', () => {
    expect(describe(ataque('A', 'B'), nameOf, { previo: lanza })).toBeNull();
  });

  it('la patada de Desjarrete es una frase, no la mana y luego un ataque a punos', () => {
    const mana: FightEvent = { type: 'skill', id: 'A', skill: 'desjarrete' };
    const quita: FightEvent = { type: 'disarm', id: 'A', target: 'B', weapon: 'chaira' };
    const patada: FightEvent = { type: 'attack', id: 'A', target: 'B', weapon: 'punos' };
    expect(describe(mana, nameOf)).toBe('Rufo le barre las piernas de una patada.');
    expect(describe(patada, nameOf, { previo: mana })).toBeNull();
    expect(describe(patada, nameOf, { previo: quita })).toBeNull();
    // Hasta el motor 7 pegaba con el arma: ese golpe si se cuenta.
    expect(describe({ ...patada, weapon: 'chaira' }, nameOf, { previo: quita })).not.toBeNull();
  });

  it('el contraataque y su golpe son una sola frase', () => {
    expect(describe(contra, nameOf)).toBeNull();
    expect(describe(ataque('B', 'A'), nameOf, { previo: contra })).toBe(
      'Pepa responde a Rufo con Camote.',
    );
    expect(describe(ataque('B', 'A'), nameOf, { previo: contra, corto: true })).toBe(
      'Responde con Camote.',
    );
  });

  it('la forma corta no nombra a ningun peleon (la frase sale de su lado), pero si a un bicho', () => {
    expect(describe(ataque('A', 'B'), nameOf, { corto: true })).toBe('Ataca con Camote.');
    expect(describe(lanza, nameOf, { corto: true })).toBe('Lanza Camote.');
    expect(describe(ataque('A', 'B-pet-0'), nameOf, { corto: true })).toBe(
      'Ataca a Chucho con Camote.',
    );
    expect(describe(ataque('B-pet-0', 'A'), nameOf, { corto: true })).toBe(
      'Chucho ataca con Camote.',
    );
  });

  it('la forma larga sigue nombrando a todos: es la del combate en texto', () => {
    expect(describe(ataque('A', 'B'), nameOf)).toBe('Rufo ataca a Pepa con Camote.');
    expect(describe(lanza, nameOf)).toBe('Rufo le tira Camote a Pepa.');
  });

  it('la transcripcion no repite ninguna accion', () => {
    for (let seed = 0; seed < 50; seed++) {
      const texto = buildSteps(replay(seed)).map((s) => s.text);
      for (let i = 1; i < texto.length; i++) {
        const lanzo = /^(.+) le tira (.+) a (.+)\.$/.exec(texto[i - 1] ?? '');
        if (lanzo !== null)
          expect(texto[i]).not.toBe(`${lanzo[1]} ataca a ${lanzo[3]} con ${lanzo[2]}.`);
        expect(texto[i]).not.toMatch(/responde en el acto/);
      }
    }
  });
});

group('resumenDelCombate', () => {
  /** Combates variados, con nombres de 20 letras: el maximo que hay hoy en la base. */
  const combate = (seed: number) => {
    const rng = mulberry32(seed);
    const level = (seed % 30) + 1;
    const a0 = growTo(
      createBrute(`Bartolome de Ventas${String.fromCharCode(97 + (seed % 26))}`),
      level,
      rng,
    );
    const a = seed % 3 === 0 ? { ...a0, pets: ['chucho'] } : a0;
    const b = growTo(
      createBrute(`Chirlo de la Cavaaa${String.fromCharCode(97 + ((seed * 7) % 26))}`),
      level,
      rng,
    );
    const semilla = seed * 7 + 1;
    return { ...simulate(a, b, semilla), seed: semilla };
  };

  it('todo combate tiene su frase: entera, estable y en dos lineas de la tarjeta del movil', () => {
    const vistos = new Set<Momento | MomentoDuo | 'generica'>();
    for (let seed = 1; seed <= 600; seed++) {
      const replay = combate(seed);
      const resumen = resumenDelCombate(replay);
      expect(resumen).not.toBeNull();
      if (resumen === null) continue;
      vistos.add(resumen.momento);
      // Mismo combate, misma frase: sale de la semilla, no del azar.
      expect(resumenDelCombate(replay)).toEqual(resumen);
      expect(resumen.texto).toMatch(/^[A-ZÁÉÍÓÚÑ0-9¡].*\.$/);
      expect(resumen.texto).not.toMatch(/undefined|null|NaN|\s\s|\s[.,;:]/);
      // Unos 38 caracteres por linea en la tarjeta a 390 px.
      expect(resumen.texto.length).toBeLessThanOrEqual(76);
    }
    for (const m of [
      'paliza',
      'aguante',
      'remontada',
      'bicho',
      'corto',
      'largo',
      'desarme',
      'trago',
      'resuello',
      'generica',
    ] as const) {
      expect(vistos).toContain(m);
    }
  });

  it('cuenta el momento mas raro: quien aguanta con 1 de vida tambien remonta, y gana el aguante', () => {
    const log: FightEvent[] = [
      { type: 'start', seed: 5 },
      {
        type: 'spawn',
        id: 'A',
        name: 'Rufo',
        side: 'A',
        isPet: false,
        hp: 50,
        maxHp: 50,
        weapon: 'punos',
      },
      {
        type: 'spawn',
        id: 'B',
        name: 'Pepa',
        side: 'B',
        isPet: false,
        hp: 50,
        maxHp: 50,
        weapon: 'punos',
      },
      { type: 'damage', id: 'A', amount: 49, hp: 1 },
      { type: 'skill', id: 'A', skill: 'cuero-curtido' },
      { type: 'death', id: 'B' },
      { type: 'end', winner: 'A', turns: 20 },
    ];
    expect(resumenDelCombate({ log, seed: 5 })?.momento).toBe('aguante');
    // Sin la maña, lo mismo es una remontada.
    expect(
      resumenDelCombate({ log: log.filter((e) => e.type !== 'skill'), seed: 5 })?.momento,
    ).toBe('remontada');
  });

  it('bajo "Gana X" la frase no repite el nombre del ganador al principio', () => {
    let quitados = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const replay = combate(seed);
      const conNombre = resumenDelCombate(replay);
      const sinNombre = resumenDelCombate(replay, { sinGanadorDelante: true });
      if (conNombre === null || sinNombre === null) continue;
      const fin = replay.log.at(-1);
      const ganador = replay.log.find(
        (e) => e.type === 'spawn' && fin?.type === 'end' && e.id === fin.winner,
      );
      const nombre = ganador?.type === 'spawn' ? ganador.name : '';
      if (conNombre.texto.startsWith(`${nombre} `)) {
        quitados++;
        expect(sinNombre.texto.startsWith(nombre)).toBe(false);
        expect(sinNombre.texto).toMatch(/^[A-ZÁÉÍÓÚÑ0-9¡]/);
        expect(sinNombre.texto.toLowerCase()).toBe(
          conNombre.texto.slice(nombre.length + 1).toLowerCase(),
        );
      } else {
        expect(sinNombre.texto).toBe(conNombre.texto);
      }
    }
    expect(quitados).toBeGreaterThan(0);
  });

  it('no le quita el principio al perdedor aunque su nombre empiece por el del ganador', () => {
    const log: FightEvent[] = [
      { type: 'start', seed: 2 },
      {
        type: 'spawn',
        id: 'A',
        name: 'Rufo',
        side: 'A',
        isPet: false,
        hp: 50,
        maxHp: 50,
        weapon: 'punos',
      },
      {
        type: 'spawn',
        id: 'B',
        name: 'Rufo el Malo',
        side: 'B',
        isPet: false,
        hp: 50,
        maxHp: 50,
        weapon: 'punos',
      },
      { type: 'damage', id: 'A', amount: 49, hp: 1 },
      { type: 'skill', id: 'A', skill: 'cuero-curtido' },
      { type: 'death', id: 'B' },
      { type: 'end', winner: 'A', turns: 20 },
    ];
    for (let seed = 0; seed < 12; seed++) {
      const texto = resumenDelCombate({ log, seed }, { sinGanadorDelante: true })?.texto ?? '';
      expect(texto).not.toMatch(/^El Malo/);
    }
  });

  it('un combate a medias o sin final no inventa nada', () => {
    expect(resumenDelCombate({ log: [{ type: 'start', seed: 1 }], seed: 1 })).toBeNull();
  });
});

group('resumenDelCombate en 2v2', () => {
  /** Cuatro peleones del mismo nivel, nombres de 20 letras y un bicho de vez en cuando. */
  const duo = (seed: number) => {
    const rng = mulberry32(seed);
    const level = (seed % 27) + 3;
    const letra = (n: number) => String.fromCharCode(97 + (n % 26));
    const uno = (base: string, n: number) => {
      const b = growTo(createBrute(`${base}${letra(seed * n)}`), level, rng);
      return seed % 3 === 0 && n === 1 ? { ...b, pets: ['chucho'] } : b;
    };
    const semilla = seed * 7 + 1;
    return {
      ...simulateTeams(
        [uno('Bartolome de Ventas', 1), uno('Bartolome de Puert', 2)],
        [uno('Chirlo de la Cavaaa', 3), uno('Chirlo de la Ermit', 5)],
        semilla,
      ),
      seed: semilla,
    };
  };

  it('todo 2v2 tiene su frase: entera, estable y en dos lineas de la tarjeta del movil', () => {
    const vistos = new Set<Momento | MomentoDuo | 'generica'>();
    for (let seed = 1; seed <= 600; seed++) {
      const replay = duo(seed);
      const resumen = resumenDelCombate(replay);
      expect(resumen, `semilla ${seed}`).not.toBeNull();
      if (resumen === null) continue;
      vistos.add(resumen.momento);
      expect(resumenDelCombate(replay)).toEqual(resumen);
      expect(resumen.texto).toMatch(/^[A-ZÁÉÍÓÚÑ0-9¡].*\.$/);
      expect(resumen.texto).not.toMatch(/undefined|null|NaN|\s\s|\s[.,;:]/);
      // Ni ids del log: en 2v2 son A0, B1, A0-pet-0...
      expect(resumen.texto).not.toMatch(/\b[AB][01]\b|-pet-/);
      expect(resumen.texto.length, resumen.texto).toBeLessThanOrEqual(76);
    }
    for (const m of [
      'bichoDuo',
      'aguanteDuo',
      'cortoDuo',
      'largoDuo',
      'solo',
      'desarmeDuo',
      'tragoDuo',
      'generica',
    ] as const) {
      expect(vistos).toContain(m);
    }
  });

  it('quien se queda en pie cierra la pelea por su cuenta', () => {
    const spawn = (id: string, name: string): FightEvent => ({
      type: 'spawn',
      id,
      name,
      side: id[0] === 'A' ? 'A' : 'B',
      isPet: false,
      hp: 50,
      maxHp: 50,
      weapon: 'punos',
    });
    const log: FightEvent[] = [
      { type: 'start', seed: 3 },
      spawn('A0', 'Rufo'),
      spawn('A1', 'Pepa'),
      spawn('B0', 'Tila'),
      spawn('B1', 'Chumbo'),
      { type: 'death', id: 'A0' },
      { type: 'attack', id: 'A1', target: 'B1', weapon: 'punos' },
      { type: 'death', id: 'B0' },
      { type: 'death', id: 'B1' },
      { type: 'end', winner: 'A', turns: 40 },
    ];
    for (let seed = 0; seed < 6; seed++) {
      const resumen = resumenDelCombate({ log, seed });
      expect(resumen?.momento).toBe('solo');
      expect(resumen?.texto).toContain('Pepa');
      expect(resumen?.texto).not.toMatch(/Tila|Chumbo/);
    }
  });

  it('bajo "Ganan X y Y" la frase no repite a la pareja al principio', () => {
    let quitados = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const replay = duo(seed);
      const conNombre = resumenDelCombate(replay);
      const sinNombre = resumenDelCombate(replay, { sinGanadorDelante: true });
      if (conNombre === null || sinNombre === null) continue;
      if (conNombre.texto === sinNombre.texto) continue;
      quitados++;
      expect(sinNombre.texto).toMatch(/^[A-ZÁÉÍÓÚÑ]/);
      expect(conNombre.texto.toLowerCase().endsWith(sinNombre.texto.toLowerCase())).toBe(true);
    }
    expect(quitados).toBeGreaterThan(0);
  });
});
