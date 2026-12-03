import { describe, expect, it } from 'vitest';
import { candadoActivo, type EnlacePendiente } from './enlacesPendientes.js';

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
