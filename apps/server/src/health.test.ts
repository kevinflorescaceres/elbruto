import { expect, it } from 'vitest';
import { buildApp, limiteDesde } from './app.js';

// Smoke test sin base de datos: comprueba que los plugins se montan.
it('GET /api/health responde sin tocar la base de datos', async () => {
  const app = await buildApp();
  const res = await app.inject({ method: 'GET', url: '/api/health' });

  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({ ok: true, engineVersion: expect.any(Number) });

  await app.close();
});

it('los limites del e2e se leen del entorno; si no es un numero, el de siempre', () => {
  expect(limiteDesde('600', 120)).toBe(600);
  expect(limiteDesde(undefined, 120)).toBe(120);
  expect(limiteDesde('', 5)).toBe(5);
  expect(limiteDesde('mucho', 120)).toBe(120);
  expect(limiteDesde('0', 120)).toBe(120);
});
