/** Cabeceras de seguridad: van en todas las respuestas, de la API y del HTML. */
import { afterAll, expect, it } from 'vitest';
import { buildApp } from './app.js';

const app = await buildApp();

afterAll(async () => {
  await app.close();
});

it('manda CSP, sin iframes ajenos, sin Referer y sin adivinar tipos', async () => {
  const res = await app.inject({ url: '/api/health' });
  const csp = String(res.headers['content-security-policy']);
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("script-src 'self'");
  // Las letras se sirven desde aqui: Google no ve a nadie.
  expect(csp).not.toContain('googleapis');
  expect(csp).not.toContain('gstatic');
  expect(csp).not.toContain('upgrade-insecure-requests');
  expect(res.headers['referrer-policy']).toBe('no-referrer');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-frame-options']).toBe('DENY');
  expect(String(res.headers['strict-transport-security'])).toContain('max-age=31536000');
  expect(String(res.headers['permissions-policy'])).toContain('camera=()');
});

it('sin NO_INDEX no pide que no se indexe', async () => {
  const res = await app.inject({ url: '/api/health' });
  expect(res.headers['x-robots-tag']).toBeUndefined();
});

it('con NO_INDEX (staging) pide que no se indexe nada', async () => {
  process.env.NO_INDEX = 'true';
  const staging = await buildApp();
  try {
    const res = await staging.inject({ url: '/api/health' });
    expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
  } finally {
    delete process.env.NO_INDEX;
    await staging.close();
  }
});
