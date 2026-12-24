import { describe, expect, it } from 'vitest';
import { candadoActivo, porGuardar, type EnlacePendiente } from './enlacesPendientes.js';

const lista: EnlacePendiente[] = [{ slug: 'a', nombre: 'A', url: '/claim/x' }];

describe('candado de Buscar pelea', () => {
  it('sin cuenta y sin guardar: candado', () => {
    expect(candadoActivo('a', lista, null)).toBe(true);
  });

  it('con cuenta: sin candado', () => {
    expect(candadoActivo('a', lista, { email: 'k@x.cl' })).toBe(false);
  });

  it('mientras /me carga: candado', () => {
    expect(candadoActivo('a', lista, undefined)).toBe(true);
  });

  it('guardado: sin candado', () => {
    expect(candadoActivo('a', [{ ...lista[0]!, guardado: true }], null)).toBe(false);
  });
});

describe('enlaces que se ensenan', () => {
  const dos: EnlacePendiente[] = [...lista, { slug: 'b', nombre: 'B', url: '/claim/y' }];
  const account = { email: 'k@x.cl' };

  it('sin cuenta: todos', () => {
    expect(porGuardar(dos, { account: null, brutes: [{ slug: 'a' }] })).toEqual(dos);
  });

  it('con cuenta: solo los que se quedaron fuera de ella', () => {
    expect(porGuardar(dos, { account, brutes: [{ slug: 'a' }] })).toEqual([dos[1]]);
  });

  it('mientras /me carga: todos', () => {
    expect(porGuardar(dos, undefined)).toEqual(dos);
  });
});
