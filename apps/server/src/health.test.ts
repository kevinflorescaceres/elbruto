import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

it('el tope global no cuenta los ficheros de /assets', async () => {
  // Un build de mentira: @fastify/static crea una ruta por fichero, y esas si
  // pasan por el rate limit (una ruta inexistente no llega a contar).
  const dist = mkdtempSync(join(tmpdir(), 'camorra-dist-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<html><head><title>x</title></head></html>');
  writeFileSync(join(dist, 'assets', 'index-abc123.css'), 'body{}');
  const app = await buildApp({ globalLimit: 1, webDist: dist });

  for (let i = 0; i < 5; i++) {
    const res = await app.inject({ method: 'GET', url: '/assets/index-abc123.css' });
    expect(res.statusCode).toBe(200);
  }
  // La API sigue con su tope.
  expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(200);
  expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(429);

  await app.close();
  rmSync(dist, { recursive: true, force: true });
});
