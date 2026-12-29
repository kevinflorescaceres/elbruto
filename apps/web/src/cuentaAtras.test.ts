import { describe, expect, it } from 'vitest';
import { partesDeCuenta, prisaDe } from './Cuenta.js';

const S = 1000;
const M = 60 * S;
const H = 60 * M;

describe('partesDeCuenta', () => {
  it('horas, minutos y segundos con dos cifras', () => {
    expect(partesDeCuenta(5 * H + 41 * M + 18 * S, 0)).toEqual({ h: '05', m: '41', s: '18' });
  });

  it('pasado el cierre se queda a cero, nunca en negativo', () => {
    expect(partesDeCuenta(0, 5 * S)).toEqual({ h: '00', m: '00', s: '00' });
  });
});

it('prisaDe: la última hora, los últimos 10 minutos y nada al cerrar', () => {
  const con = (queda: number) => prisaDe(queda, 0);
  expect([con(H + S), con(H), con(10 * M + S)]).toEqual([null, 'hora', 'hora']);
  expect([con(10 * M), con(S), con(0), con(NaN)]).toEqual(['final', 'final', null, null]);
});
