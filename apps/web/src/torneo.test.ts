import { describe, expect, it } from 'vitest';
import { TORNEO_HORA_FINAL } from '@camorra/engine';
import type { Torneo, TorneoCruce, TorneoLuchador } from '@camorra/shared';
import {
  diaDelCampeon,
  esperaDeTorneo,
  horaDe,
  lineaPortada,
  lineasMias,
  ofrecerAviso,
  rondaInicial,
  textoCupo,
  textoDeRonda,
  textoInscritos,
  textoManana,
  textoSigue,
} from './torneo.js';

/** La primera ronda, a las 19:00 de Chile; la final, a las 21:00. */
const HORAS = ['2026-12-25T22:00:00.000Z', '2026-12-25T23:00:00.000Z', '2026-12-26T00:00:00.000Z'];
const CIERRE = '2026-12-26T03:00:00.000Z';
const MUJERES = ['Ana', 'Caro', 'Elsa'];

const quien = (name: string): TorneoLuchador => ({
  name,
  slug: name.toLowerCase(),
  level: 3,
  appearance: {
    gender: MUJERES.includes(name) ? 'female' : 'male',
  } as TorneoLuchador['appearance'],
});

type Primera = [string, string | null][];
/** Ana y Beto pasan directo y esperan rival. */
const SEIS: Primera = [
  ['Ana', null],
  ['Caro', 'Dino'],
  ['Beto', null],
  ['Elsa', 'Fito'],
];
/** Ana y Beto pasan directo y se cruzan. */
const CINCO: Primera = [
  ['Ana', null],
  ['Beto', null],
  ['Caro', 'Dino'],
  ['Elsa', null],
];

/** Tres rondas, y gana siempre el de arriba. `jugadas`: cuantas han pasado, como lo manda el servidor. */
function torneo(jugadas: number, mios: string[] = [], primera: Primera = SEIS): Torneo {
  const cruces: TorneoCruce[] = [];
  let lados: [string | null, string | null][] = primera;
  for (let ronda = 1; ronda <= 3; ronda++) {
    const pasan: (string | null)[] = [];
    for (const [puesto, [a, b]] of lados.entries()) {
      const directo = ronda === 1 && b === null;
      const jugada = !directo && jugadas >= ronda;
      cruces.push({
        ronda,
        puesto,
        empieza: HORAS[ronda - 1]!,
        id: jugada ? `p${ronda}${puesto}` : null,
        directo,
        a: a === null ? null : quien(a),
        b: b === null ? null : quien(b),
        gana: jugada || directo ? 'A' : null,
      });
      pasan.push(jugada || directo ? a : null);
    }
    lados = Array.from({ length: pasan.length / 2 }, (_, i) => [pasan[2 * i]!, pasan[2 * i + 1]!]);
  }
  return {
    hoy: { dia: '2026-12-25', rondas: 3, cruces, proximaRonda: HORAS[jugadas] ?? null },
    manana: { dia: '2026-12-26', cierraA: CIERRE, minimo: 4, porPersona: 2, inscritos: [] },
    mios: mios.map((n) => ({ ...quien(n), inscrito: false })),
    campeon: null,
  };
}

describe('rondaInicial', () => {
  it('sin nada jugado, la primera, aunque haya pases directos', () => {
    expect(rondaInicial(torneo(0).hoy!)).toBe(1);
  });
  it('la ultima jugada', () => {
    expect(rondaInicial(torneo(1).hoy!)).toBe(1);
    expect(rondaInicial(torneo(2).hoy!)).toBe(2);
    expect(rondaInicial(torneo(3).hoy!)).toBe(3);
  });
});

describe('lineasMias', () => {
  const lineas = (t: Torneo) => lineasMias(t).map((l) => [l.peleon.name, l.texto, l.peleaId]);

  it('pasa directo y su rival aun no se sabe', () => {
    expect(lineas(torneo(0, ['Ana']))).toEqual([
      ['Ana', 'pasa directo. Pelea a las 20:00, en semifinales.', null],
    ]);
  });
  it('pasa directo y ya se sabe contra quien', () => {
    expect(lineas(torneo(0, ['Beto'], CINCO))).toEqual([
      ['Beto', 'pasa directo. Pelea a las 20:00 contra Ana, en semifinales.', null],
    ]);
  });
  it('jugada la primera ronda, el pase directo ya no se cuenta', () => {
    expect(lineas(torneo(1, ['Ana']))).toEqual([
      ['Ana', 'pelea a las 20:00 contra Caro, en semifinales.', null],
    ]);
  });
  it('por jugar, sea cual sea su lado', () => {
    expect(lineas(torneo(0, ['Dino']))).toEqual([
      ['Dino', 'pelea a las 19:00 contra Caro, en cuartos.', null],
    ]);
  });
  it('gano y su rival esta por definir', () => {
    const t = torneo(2, ['Ana']);
    t.hoy!.cruces.at(-1)!.b = null;
    expect(lineas(t)).toEqual([
      ['Ana', 'pelea a las 21:00, en la final. Rival por definir.', null],
    ]);
  });
  it('eliminado: donde cayo, con esa pelea', () => {
    expect(lineas(torneo(1, ['Dino']))).toEqual([['Dino', 'cayó en cuartos.', 'p11']]);
    expect(lineas(torneo(3, ['Dino']))).toEqual([['Dino', 'cayó en cuartos.', 'p11']]);
    expect(lineas(torneo(3, ['Beto']))).toEqual([['Beto', 'cayó en la final.', 'p30']]);
  });
  it('campeon, con su final', () => {
    expect(lineas(torneo(3, ['Ana']))).toEqual([['Ana', 'ganó el torneo.', 'p30']]);
  });
  it('dos a la vez, cada uno con lo suyo; quien no entro, no sale', () => {
    expect(lineas(torneo(1, ['Dino', 'Zoe', 'Ana']))).toEqual([
      ['Dino', 'cayó en cuartos.', 'p11'],
      ['Ana', 'pelea a las 20:00 contra Caro, en semifinales.', null],
    ]);
  });
  it('nada si hoy no hay torneo o no tengo peleones', () => {
    expect(lineasMias(torneo(0))).toEqual([]);
    expect(lineasMias({ ...torneo(0, ['Dino']), hoy: null })).toEqual([]);
  });
});

describe('ofrecerAviso', () => {
  it('por pelear hoy, tambien si espera rival o paso directo', () => {
    expect(ofrecerAviso(torneo(0, ['Caro']))).toBe('hoy');
    expect(ofrecerAviso(torneo(1, ['Ana']))).toBe('hoy');
  });

  it('sin nadie en el cuadro, solo con algun inscrito para manana', () => {
    const t = torneo(0, ['Gina']);
    expect(ofrecerAviso(t)).toBeNull();
    expect(ofrecerAviso(torneo(0))).toBeNull();
    expect(ofrecerAviso({ ...t, mios: [{ ...quien('Gina'), inscrito: true }] })).toBe('manana');
  });

  it('quien ya cayo o ya gano no tiene mas que esperar hoy', () => {
    expect(ofrecerAviso(torneo(1, ['Dino']))).toBeNull();
    expect(ofrecerAviso(torneo(3, ['Ana']))).toBeNull();
  });
});

describe('textoManana', () => {
  const con = (mios: [string, boolean][]): Torneo => ({
    ...torneo(0),
    mios: mios.map(([n, inscrito]) => ({ ...quien(n), inscrito })),
  });
  it('dice como van los mios y que se puede hacer', () => {
    expect(textoManana(con([['Dino', false]]))).toEqual({
      texto: 'Mañana: no has inscrito a nadie.',
      accion: 'Inscribir',
    });
    expect(
      textoManana(
        con([
          ['Dino', true],
          ['Ana', false],
        ]),
      ),
    ).toEqual({ texto: 'Mañana va Dino.', accion: 'Cambiar' });
    expect(
      textoManana(
        con([
          ['Dino', true],
          ['Ana', true],
        ]),
      ).texto,
    ).toBe('Mañana van Dino y Ana.');
    expect(textoManana(con([]))).toEqual({
      texto: 'Mañana: aún no tienes peleón.',
      accion: 'Crear',
    });
  });
  it('quien sigue inscrito, concordando', () => {
    expect(textoSigue(con([['Dino', false]]))).toBeNull();
    expect(textoSigue(con([['Dino', true]]))).toBe('Dino sigue inscrito para mañana.');
    expect(textoSigue(con([['Ana', true]]))).toBe('Ana sigue inscrita para mañana.');
    const dos = (a: string, b: string) =>
      textoSigue(
        con([
          [a, true],
          [b, true],
        ]),
      );
    expect(dos('Ana', 'Caro')).toBe('Ana y Caro siguen inscritas para mañana.');
    expect(dos('Ana', 'Dino')).toBe('Ana y Dino siguen inscritos para mañana.');
  });
});

describe('la inscripcion', () => {
  const cupo = (n: number) =>
    textoCupo({ ...torneo(0).manana, inscritos: Array.from({ length: n }, () => quien('Ana')) });
  it('cuantos van y cuantos faltan', () => {
    expect(cupo(0)).toBe('Todavía no hay nadie. Faltan 4 para que haya torneo.');
    expect(cupo(1)).toBe('Hay 1 inscrito. Faltan 3 para que haya torneo.');
    expect(cupo(3)).toBe('Hay 3 inscritos. Falta 1 para que haya torneo.');
    expect(cupo(4)).toBe('Hay 4 inscritos.');
  });
  it('los nombres se cortan en 12', () => {
    const letras = [...'ABCDEFGHJKLMNO'];
    expect(textoInscritos(['A'])).toBe('A');
    expect(textoInscritos(letras.slice(0, 12))).toBe('A, B, C, D, E, F, G, H, J, K, L y M');
    expect(textoInscritos(letras.slice(0, 13))).toBe('A, B, C, D, E, F, G, H, J, K, L, M y 1 más');
  });
});

it('el campeon dice de que dia es', () => {
  expect(diaDelCampeon('2026-12-25', '2026-12-26')).toBe('de hoy');
  expect(diaDelCampeon('2026-12-24', '2026-12-26')).toBe('de ayer');
  expect(diaDelCampeon('2026-12-23', '2026-12-26')).toBe('del 23 de diciembre');
  expect(diaDelCampeon('2026-12-31', '2027-01-02')).toBe('de ayer');
});

it('al acabar una pelea, que significo en el torneo', () => {
  expect(textoDeRonda({ ronda: 1, rondas: 3 }, false, 'Ana')).toBe('Quedaste fuera en cuartos.');
  expect(textoDeRonda({ ronda: 3, rondas: 3 }, false, 'Ana')).toBe('Quedaste fuera en la final.');
  expect(textoDeRonda({ ronda: 1, rondas: 3 }, true, 'Ana')).toBe('Pasas a semifinales.');
  expect(textoDeRonda({ ronda: 1, rondas: 6 }, true, 'Ana')).toBe('Pasas a la ronda 2.');
  expect(textoDeRonda({ ronda: 2, rondas: 3 }, true, 'Ana')).toBe('Pasas a la final.');
  expect(textoDeRonda({ ronda: 3, rondas: 3 }, true, 'Ana')).toBe('Te llevas la copa.');
  // Quien solo mira, o tiene a los dos.
  expect(textoDeRonda({ ronda: 1, rondas: 3 }, undefined, 'Ana')).toBe('Ana pasa a semifinales.');
  expect(textoDeRonda({ ronda: 3, rondas: 3 }, undefined, 'Ana')).toBe('Ana se lleva la copa.');
});

it('las horas son las de Chile, como la de la final', () => {
  expect(horaDe(HORAS[2]!)).toBe(`${TORNEO_HORA_FINAL}:00`);
});

describe('esperaDeTorneo', () => {
  const en = (iso: string) => new Date(iso).getTime();

  it('hasta la proxima ronda, con un segundo de margen', () => {
    expect(esperaDeTorneo(torneo(1), en(HORAS[1]!) - 10_000)).toBe(11_000);
  });
  it('acabado o sin torneo, hasta el cierre', () => {
    expect(esperaDeTorneo(torneo(3), en(CIERRE) - 10_000)).toBe(11_000);
    expect(esperaDeTorneo({ ...torneo(0), hoy: null }, en(CIERRE) - 10_000)).toBe(11_000);
  });
  it('si ya paso y el servidor no ha cambiado, insiste cada vez mas espaciado', () => {
    const tarde = en(HORAS[1]!) + 60_000;
    expect(esperaDeTorneo(torneo(1), tarde)).toBe(5000);
    expect(esperaDeTorneo(torneo(1), tarde, 1)).toBe(5000);
    expect(esperaDeTorneo(torneo(1), tarde, 2)).toBe(10_000);
    expect(esperaDeTorneo(torneo(1), tarde, 30)).toBe(300_000);
  });
});

describe('lineaPortada', () => {
  it('lo proximo que le toca a uno de los mios, aunque otro pase directo', () => {
    // Ana pasa directo (ronda 2) y Caro juega la primera: manda Caro, que va antes.
    expect(lineaPortada(torneo(0, ['Ana', 'Caro']))).toBe(
      'Caro pelea a las 19:00 contra Dino, en cuartos.',
    );
    expect(lineaPortada(torneo(0, ['Ana']))).toBe(
      'Ana pasa directo. Pelea a las 20:00, en semifinales.',
    );
  });

  it('sin nada por jugar, la inscripcion de manana', () => {
    const sinInscribir = 'Torneo de mañana: inscribe a tu peleón.';
    // Dino ya cayo.
    expect(lineaPortada(torneo(1, ['Dino']))).toBe(sinInscribir);
    expect(lineaPortada({ ...torneo(0, ['Ana']), hoy: null })).toBe(sinInscribir);
  });

  it('nombra a los que ya van manana', () => {
    const t = { ...torneo(0, ['Ana', 'Beto']), hoy: null };
    const inscritos = (n: number) => ({
      ...t,
      mios: t.mios.map((m, i) => ({ ...m, inscrito: i < n })),
    });
    expect(lineaPortada(inscritos(1))).toBe('Ana va en el torneo de mañana.');
    expect(lineaPortada(inscritos(2))).toBe('Ana y Beto van en el torneo de mañana.');
  });
});
