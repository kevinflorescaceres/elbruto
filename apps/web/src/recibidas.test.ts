import { describe, expect, it } from 'vitest';
import type { AvisoPeleas, BruteProfile } from '@camorra/shared';
import { conRevancha, rivalesConRevancha } from './recibidas.js';

type Recibida = AvisoPeleas['peleas'][number];

const mio = (slug: string, extra: Partial<BruteProfile> = {}): BruteProfile =>
  ({ slug, name: slug, fightsLeftToday: 3, pendingLevelUp: false, ...extra }) as BruteProfile;

const pelea = (id: string, extra: Partial<Recibida> = {}): Recibida => ({
  id,
  createdAt: '2026-12-21T12:00:00.000Z',
  mio: { name: 'yo', slug: 'yo' },
  rival: { name: 'nano', slug: 'nano', level: 1, appearance: {} as BruteProfile['appearance'] },
  gane: false,
  atacable: true,
  cobrada: false,
  vencidoHoy: false,
  rachaCortada: null,
  ...extra,
});

const ids = (peleas: Recibida[], brutes = [mio('yo')]) => [...conRevancha(peleas, brutes)];

describe('conRevancha', () => {
  it('perdida y con el rival a tiro', () => {
    expect(ids([pelea('1')])).toEqual(['1']);
  });

  it('ganada o fuera de rango, no', () => {
    expect(ids([pelea('1', { gane: true }), pelea('2', { atacable: false })])).toEqual([]);
  });

  it('ya cobrada atacando yo, no', () => {
    expect(ids([pelea('1', { cobrada: true })])).toEqual([]);
  });

  it('sin peleas o con una mejora pendiente, no', () => {
    expect(ids([pelea('1')], [mio('yo', { fightsLeftToday: 0 })])).toEqual([]);
    expect(ids([pelea('1')], [mio('yo', { pendingLevelUp: true })])).toEqual([]);
  });

  it('el mismo rival varias veces: un boton, en la mas reciente', () => {
    expect(ids([pelea('3'), pelea('2'), pelea('1')])).toEqual(['3']);
  });

  it('si la mas reciente se la gane, ya esta cobrada', () => {
    expect(ids([pelea('2', { gane: true }), pelea('1')])).toEqual([]);
  });

  it('el mismo rival contra dos de los mios: uno por cada uno', () => {
    const otra = pelea('1', { mio: { name: 'otro', slug: 'otro' } });
    expect(ids([pelea('2'), otra], [mio('yo'), mio('otro')])).toEqual(['2', '1']);
  });
});

describe('rivalesConRevancha', () => {
  const contra = (id: string, slug: string, gane = false) =>
    pelea(id, { gane, rival: { ...pelea(id).rival, slug } });

  it('solo los de ese peleon con boton', () => {
    const deOtro = pelea('3', { mio: { name: 'otro', slug: 'otro' } });
    const peleas = [contra('1', 'nano'), contra('2', 'pepe', true), deOtro];
    const mios = [mio('yo'), mio('otro')];
    expect(rivalesConRevancha(peleas, mios, 'yo')).toEqual(['nano']);
    expect(rivalesConRevancha([], mios, 'yo')).toEqual([]);
    // La cuarta queda tras «Ver mas»: esa si se puede recomendar.
    const cuatro = ['a', 'b', 'c', 'd'].map((r) => contra(r, r));
    expect(rivalesConRevancha(cuatro, mios, 'yo')).toEqual(['a', 'b', 'c']);
  });
});
