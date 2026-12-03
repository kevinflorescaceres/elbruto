import { beforeEach, expect, it } from 'vitest';
import {
  BLOQUEO_MS,
  bloqueado,
  FALLOS_MAX,
  olvidarTodosLosFallos,
  registrarFallo,
} from './intentos.js';

beforeEach(() => {
  olvidarTodosLosFallos();
});

it('bloquea al llegar al maximo y suelta pasado el bloqueo', () => {
  const t0 = 1_000_000;
  for (let i = 0; i < FALLOS_MAX - 1; i++) registrarFallo('a@b.cl', t0);
  expect(bloqueado('a@b.cl', t0)).toBe(false);
  registrarFallo('a@b.cl', t0);
  expect(bloqueado('a@b.cl', t0 + BLOQUEO_MS)).toBe(true);
  expect(bloqueado('a@b.cl', t0 + BLOQUEO_MS + 1)).toBe(false);
  // Y vuelve a contar desde cero.
  registrarFallo('a@b.cl', t0 + BLOQUEO_MS + 2);
  expect(bloqueado('a@b.cl', t0 + BLOQUEO_MS + 2)).toBe(false);
});
