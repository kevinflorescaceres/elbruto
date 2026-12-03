import { expect, it } from 'vitest';
import { buildApp, limiteGlobalDesde } from './app.js';

// Smoke test sin base de datos: comprueba que los plugins se montan.
it('GET /api/health responde sin tocar la base de datos', async () => {
  const app = await buildApp();
  const res = await app.inject({ method: 'GET', url: '/api/health' });

  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({ ok: true, engineVersion: expect.any(Number) });

  await app.close();
});

it('RATE_LIMIT_PER_MINUTE cambia el limite global; si no es un numero, 120', () => {
  expect(limiteGlobalDesde('600')).toBe(600);
  expect(limiteGlobalDesde(undefined)).toBe(120);
  expect(limiteGlobalDesde('')).toBe(120);
  expect(limiteGlobalDesde('mucho')).toBe(120);
  expect(limiteGlobalDesde('0')).toBe(120);
});
