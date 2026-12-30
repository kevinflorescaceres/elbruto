import { expect, it } from 'vitest';
import { avisoCerrado, cerrarAviso } from './avisoCerrado.js';

it('recuerda el cerrado, y uno nuevo lo sustituye', () => {
  const datos = new Map<string, string>();
  const almacen = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
  expect(avisoCerrado(almacen)).toBeNull();
  cerrarAviso('a', almacen);
  expect(avisoCerrado(almacen)).toBe('a');
  cerrarAviso('b', almacen);
  expect(avisoCerrado(almacen)).toBe('b');
});

it('si el almacen lanza, lo recuerda mientras no se recargue', () => {
  const lanza = (): never => {
    throw new Error('bloqueado');
  };
  const roto = { getItem: lanza, setItem: lanza };
  cerrarAviso('c', roto);
  expect(avisoCerrado(roto)).toBe('c');
});
