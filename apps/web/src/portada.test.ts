import { describe, expect, it } from 'vitest';
import type { BruteProfile, Rankings, Recomendada } from '@camorra/shared';
import {
  peleonDeHoy,
  razonDeHoy,
  retosDelFinal,
  cifrasDeHoy,
  etiquetaPropia,
  esperaDeRenovar,
  textoGanadas,
  textoMiTramo,
  textoMotivo,
  textoPodio,
  textoPrecio,
  textoPrecioDe,
  textoPuntos,
  textoQuedan,
  textoRacha,
  textoSelector,
  textoTramo,
  tituloPelear,
  tramoInicial,
  turnoElegido,
} from './portada.js';

function p(slug: string, extra: Partial<BruteProfile> = {}): BruteProfile {
  return {
    slug,
    level: 1,
    fightsLeftToday: 0,
    pendingLevelUp: false,
    nextResetAt: '2026-12-14T03:00:00.000Z',
    ...extra,
  } as BruteProfile;
}

describe('peleonDeHoy', () => {
  it('sin peleones, nada', () => {
    expect(peleonDeHoy([])).toBeNull();
  });

  it('el que mas peleas tiene por delante y, a igualdad, el de mas nivel', () => {
    const lista = [
      p('a', { fightsLeftToday: 2, level: 9 }),
      p('b', { fightsLeftToday: 5, level: 1 }),
      p('c', { fightsLeftToday: 5, level: 4 }),
    ];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'pelear', brute: { slug: 'c' } });
  });

  it('una mejora pendiente no pelea, aunque le queden peleas', () => {
    const lista = [
      p('a', { fightsLeftToday: 6, pendingLevelUp: true }),
      p('b', { fightsLeftToday: 1 }),
    ];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'pelear', brute: { slug: 'b' } });
  });

  it('prefiere al que ya va en la tabla de hoy, si puede pelear', () => {
    const lista = [p('a', { fightsLeftToday: 6 }), p('b', { fightsLeftToday: 1 })];
    expect(peleonDeHoy(lista, 'b')).toMatchObject({ tipo: 'pelear', brute: { slug: 'b' } });
    expect(peleonDeHoy([p('a', { fightsLeftToday: 6 }), p('b')], 'b')).toMatchObject({
      brute: { slug: 'a' },
    });
  });

  it('sin peleas pero con mejora: a elegirla', () => {
    const lista = [p('a'), p('b', { pendingLevelUp: true })];
    expect(peleonDeHoy(lista)).toMatchObject({ tipo: 'mejora', brute: { slug: 'b' } });
  });

  it('sin nada que hacer: a esperar al cierre', () => {
    expect(peleonDeHoy([p('a')])).toMatchObject({ tipo: 'esperar', brute: { slug: 'a' } });
  });
});

describe('turnoElegido', () => {
  const listo = p('listo', { fightsLeftToday: 3 });
  const agotado = p('agotado');
  const lista = [listo, agotado];
  const quien = (elegido: string | null, recordado: string | null) =>
    turnoElegido(lista, elegido, recordado)?.brute.slug;

  it('sin elegir, el de peleonDeHoy', () => {
    expect(quien(null, null)).toBe('listo');
    expect(turnoElegido([], null, null)).toBeNull();
  });

  it('el elegido a mano manda, aunque no le queden peleas', () => {
    expect(turnoElegido(lista, 'agotado', null)).toEqual({ tipo: 'esperar', brute: agotado });
  });

  it('el recordado, solo si tiene algo que hacer', () => {
    const otro = p('otro', { fightsLeftToday: 1 });
    const mejora = p('mejora', { pendingLevelUp: true });
    expect(turnoElegido([...lista, otro], null, 'otro')?.brute.slug).toBe('otro');
    expect(turnoElegido([...lista, mejora], null, 'mejora')?.tipo).toBe('mejora');
    expect(quien(null, 'agotado')).toBe('listo');
    // Si nadie puede, se queda: le puede faltar la gratis.
    expect(turnoElegido([p('a'), agotado], null, 'agotado')?.brute.slug).toBe('agotado');
  });

  it('uno que ya no es mio no cuenta', () => {
    expect(quien('ido', 'ido')).toBe('listo');
  });
});

describe('textos de «A pelear»', () => {
  it('el selector dice que puede hacer cada uno', () => {
    expect(textoSelector(p('a', { fightsLeftToday: 5 }))).toBe('5 peleas');
    expect(textoSelector(p('a', { fightsLeftToday: 1 }))).toBe('1 pelea');
    expect(textoSelector(p('a'))).toBe('sin peleas');
    expect(textoSelector(p('a', { fightsLeftToday: 5, pendingLevelUp: true }))).toBe(
      'mejora lista',
    );
  });

  it('el titulo: la gratis que queda, que no queda nada o a pelear', () => {
    expect(tituloPelear(true, true)).toBe('Te queda una gratis');
    expect(tituloPelear(true, false)).toBe('A pelear');
    expect(tituloPelear(false, true)).toBe('Mañana, más');
    expect(tituloPelear(false, false)).toBe('A pelear');
  });

  it('el motivo de cada recomendada', () => {
    expect(textoMotivo({ motivo: 'gratis', puesto: null })).toBe('Gratis hoy');
    expect(textoMotivo({ motivo: 'revancha', puesto: null })).toBe('Revancha');
    expect(textoMotivo({ motivo: 'puesto', puesto: 2 })).toBe('Va 2.º hoy');
    // Del podio de ayer y sin puesto hoy.
    expect(textoMotivo({ motivo: 'puesto', puesto: null })).toBe('Podio de ayer');
  });

  it('en la recomendada, la razon solo si el motivo no la dice ya', () => {
    const de = (r: Parameters<typeof textoPrecioDe>[0]) => textoPrecioDe(r);
    expect(de({ motivo: 'gratis', puesto: null, precio: 'primero' })).toBe('+2 puntos, va primero');
    expect(de({ motivo: 'puesto', puesto: 1, precio: 'primero' })).toBe('+2 puntos');
    expect(de({ motivo: 'puesto', puesto: null, precio: 'ayer' })).toBe('+2 puntos');
    // «Va 7.º hoy» no explica los dos puntos.
    expect(de({ motivo: 'puesto', puesto: 7, precio: 'ayer' })).toBe('+2 puntos, podio de ayer');
    expect(de({ motivo: 'puesto', puesto: 7, precio: null })).toBeNull();
  });

  it('por que ganarle vale mas', () => {
    expect(textoPrecio('primero')).toBe('+2 puntos, va primero');
    expect(textoPrecio('podio')).toBe('+2 puntos, está en el podio');
    expect(textoPrecio('ayer')).toBe('+2 puntos, podio de ayer');
  });
});

type Mio = Rankings['mios'][number];
const mio = (parcial: Partial<Mio> = {}): Mio => ({
  slug: 'yo',
  name: 'yo',
  level: 3,
  tramo: 'bajo',
  rank: null,
  wins: 0,
  losses: 0,
  puntos: 0,
  bajoAlPrimero: false,
  faltan: null,
  quedan: 7,
  gratis: true,
  appearance: { gender: 'female' } as Mio['appearance'],
  cinta: null,
  ...parcial,
});

describe('las tablas por tramo', () => {
  it('el nombre de cada tramo y las ganadas', () => {
    expect(textoTramo({ desde: 1, hasta: 8 })).toBe('Niveles 1-8');
    expect(textoTramo({ desde: 9, hasta: null })).toBe('Nivel 9 o más');
    expect([0, 1, 5].map(textoGanadas)).toEqual(['0 ganadas', '1 ganada', '5 ganadas']);
    expect([0, 1, 17].map(textoPuntos)).toEqual(['0 puntos', '1 punto', '17 puntos']);
  });

  it('mi fila bajo la tabla dice que falta, o por que no tengo puesto', () => {
    expect(etiquetaPropia(mio({ faltan: 4 }))).toBe('a 4 puntos del podio');
    expect(etiquetaPropia(mio({ faltan: 2 }))).toBe('le basta ganar una');
    expect(etiquetaPropia(mio({ rank: 5, wins: 1, faltan: 2 }))).toBe('a 2 puntos del podio');
    expect(etiquetaPropia(mio({ faltan: null }))).toBe('tu peleona');
    expect(etiquetaPropia(mio({ wins: 2, faltan: null }))).toBe('ya entran dos tuyos');
  });

  it('como voy en cada tramo', () => {
    expect(textoMiTramo([mio({ tramo: 'alto' })], 'bajo')).toBeNull();
    expect(textoMiTramo([mio({ faltan: 1 })], 'bajo')).toBe('basta 1 ganada');
    expect(textoMiTramo([mio({ faltan: 4 })], 'bajo')).toBe('a 4 del podio');
    expect(textoMiTramo([mio()], 'bajo')).toBe('sin pelear');
    const segundo = mio({ rank: 2, wins: 3, faltan: 0 });
    expect(textoMiTramo([mio({ rank: 6, wins: 1, faltan: 2 }), segundo], 'bajo')).toBe('vas 2.º');
    expect(textoMiTramo([mio({ rank: 6, wins: 1, faltan: 2 })], 'bajo')).toBe('a 2 del podio');
    expect(textoMiTramo([mio({ rank: 6, wins: 1 })], 'bajo')).toBe('vas 6.º');
    expect(textoMiTramo([mio({ losses: 7 })], 'bajo')).toBe('sin puesto');
  });

  it('se abre en la del ultimo visto, la del mejor de los mios o la mas movida', () => {
    const tramos: Rankings['tramos'] = [
      { id: 'bajo', desde: 1, hasta: 8, participantes: 2, filas: [], ganoAyer: null },
      { id: 'alto', desde: 9, hasta: null, participantes: 5, filas: [], ganoAyer: null },
    ];
    const mios = [mio({ slug: 'a' }), mio({ slug: 'b', tramo: 'alto' })];
    expect(tramoInicial({ tramos, mios }, 'b')).toBe('alto');
    expect(tramoInicial({ tramos, mios }, null)).toBe('bajo');
    expect(tramoInicial({ tramos, mios: [] }, 'x')).toBe('alto');
  });
});

describe('razonDeHoy', () => {
  const ella = (extra: Partial<BruteProfile> = {}) =>
    p('rosa', {
      name: 'Rosa',
      appearance: { gender: 'female' },
      ...extra,
    } as Partial<BruteProfile>);

  it('si puede pelear no dice nada: la tarjeta ya lo cuenta', () => {
    expect(razonDeHoy({ tipo: 'pelear', brute: ella() }, 1)).toBeNull();
  });

  it('con una mejora, tampoco; sin peleas, cuando vuelven', () => {
    expect(razonDeHoy({ tipo: 'mejora', brute: ella() }, 1)).toBeNull();
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, 1)).toBe(
      'A medianoche tu peleona recupera sus peleas y la tabla empieza de cero.',
    );
    expect(razonDeHoy({ tipo: 'esperar', brute: ella() }, 1, true)).toBeNull();
    expect(
      razonDeHoy(
        {
          tipo: 'esperar',
          brute: p('x', { appearance: { gender: 'male' } } as Partial<BruteProfile>),
        },
        2,
      ),
    ).toMatch(/^A medianoche tus peleones/);
  });
});

describe('textoRacha', () => {
  it.each([
    [0, 0, false, 'Pelea hoy y empieza una racha.'],
    [0, 6, false, 'Pelea hoy y empieza una racha.'],
    [1, 1, false, '1 día. Pelea hoy y van 2.'],
    [4, 9, false, '4 días seguidos. Pelea hoy y van 5.'],
    [1, 1, true, '1 día. Vuelve mañana y van 2.'],
    [4, 9, true, '4 días seguidos. Récord: 9.'],
    [5, 5, true, '5 días seguidos, tu récord.'],
  ])('%i seguidos, mejor %i, hoy %s', (seguidos, mejor, jugoHoy, texto) => {
    expect(textoRacha({ seguidos, mejor, jugoHoy })).toBe(texto);
  });
});

describe('textoPodio', () => {
  it('lo que falta, o nada si ya esta o no ha peleado', () => {
    expect(textoPodio(4)).toBe('a 4 puntos del podio');
    expect(textoPodio(1)).toBe('a 1 punto del podio');
    expect(textoPodio(0)).toBeNull();
    expect(textoPodio(null)).toBeNull();
  });
});

describe('cifrasDeHoy', () => {
  const cifras = (
    participantes: number,
    peleas: number,
    batacazos: number,
    rachasCortadas: number,
  ) => cifrasDeHoy({ participantes, cifras: { peleas, batacazos, rachasCortadas } });

  it('las cuatro; las dos que se pueden ver enlazan', () => {
    expect(cifras(23, 87, 2, 1)).toEqual([
      { valor: 23, texto: 'peleones en la calle', enlaza: false },
      { valor: 87, texto: 'peleas', enlaza: false },
      { valor: 2, texto: 'batacazos', enlaza: true },
      { valor: 1, texto: 'racha cortada', enlaza: true },
    ]);
  });

  it('en singular, y sin las que estan a cero', () => {
    expect(cifras(1, 1, 1, 0).map((c) => c.texto)).toEqual([
      'peleón en la calle',
      'pelea',
      'batacazo',
    ]);
    expect(cifras(0, 0, 0, 0)).toEqual([]);
  });
});

describe('los rivales al acabar un combate', () => {
  const r = (motivo: Recomendada['motivo'], slug: string): Recomendada => ({
    motivo,
    rival: p(slug),
    puesto: null,
    precio: null,
  });
  const lista = [r('gratis', 'g'), r('revancha', 'x'), r('puesto', 'y')];
  const salen = (quedan: number, conRevancha?: string) =>
    retosDelFinal(lista, quedan, conRevancha).map((r) => r.rival.slug);

  it('con peleas, las del motor menos quien ya tiene su «Revancha»', () => {
    expect(salen(3)).toEqual(['g', 'x', 'y']);
    expect(salen(3, 'z')).toEqual(['g', 'x', 'y']);
    expect(salen(3, 'x')).toEqual(['g', 'y']);
  });

  it('sin peleas solo queda la gratis, aunque la lista sea de antes', () => {
    expect(salen(0)).toEqual(['g']);
    expect(retosDelFinal(lista.slice(1), 0)).toEqual([]);
  });

  it('dice cuantas quedan, y la gratis aparte', () => {
    expect(textoQuedan(3, false)).toBe('Te quedan 3 peleas hoy');
    expect(textoQuedan(1, false)).toBe('Te queda 1 pelea hoy');
    expect(textoQuedan(3, true)).toBe('Te quedan 3 peleas y una gratis');
    expect(textoQuedan(1, true)).toBe('Te queda 1 pelea y una gratis');
    expect(textoQuedan(0, true)).toBe('Te queda la gratis de hoy');
  });
});

describe('esperaDeRenovar', () => {
  it('la primera vez, un segundo despues del cierre', () => {
    expect(esperaDeRenovar(60_000, 0, 0)).toBe(61_000);
  });

  it('si el servidor sigue en el dia de antes, insiste cada vez mas espaciado', () => {
    expect([1, 2, 3].map((n) => esperaDeRenovar(0, 1000, n))).toEqual([5000, 10_000, 20_000]);
    expect(esperaDeRenovar(0, 1000, 40)).toBe(300_000);
  });

  it('con el reloj adelantado al entrar, tambien insiste', () => {
    expect(esperaDeRenovar(0, 3_600_000, 0)).toBe(5000);
  });
});
