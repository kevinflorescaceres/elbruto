import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { prisma } from './db.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

const dist = mkdtempSync(join(tmpdir(), 'camorra-ficha-'));
let app: FastifyInstance;

beforeAll(async () => {
  writeFileSync(join(dist, 'index.html'), '<html><head><title>x</title></head></html>');
  app = await buildApp({ webDist: dist });
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
  rmSync(dist, { recursive: true, force: true });
});

async function crear(): Promise<{ browser: Browser; slug: string }> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique('Ficha'), gender: 'male' });
  expect(res.status).toBe(201);
  return { browser, slug: res.body.brute.slug };
}

/** Lo que lleva dentro el HTML de esa ruta. */
async function datosDe(ruta: string) {
  const res = await app.inject({ url: ruta });
  const json = /id="datos-iniciales">(.*?)<\/script>/s.exec(res.body)?.[1];
  return { status: res.statusCode, datos: json === undefined ? null : JSON.parse(json) };
}

it('el HTML de la ficha lleva lo mismo que contesta la API', async () => {
  const uno = await crear();
  const otro = await crear();
  const pelea = await uno.browser.call('POST', `/api/brutes/${uno.slug}/fights`, {
    opponentSlug: otro.slug,
  });
  expect(pelea.status).toBe(200);

  const { body: brute } = await uno.browser.call('GET', `/api/brutes/${uno.slug}`);
  const { body: fights } = await uno.browser.call('GET', `/api/brutes/${uno.slug}/fights`);
  expect(fights.fights).toHaveLength(1);
  // Con la arena encima, debajo va la misma ficha.
  for (const ruta of [`/b/${uno.slug}`, `/b/${uno.slug}/arena`]) {
    const { status, datos } = await datosDe(ruta);
    expect(status).toBe(200);
    expect(datos.ficha, ruta).toEqual({
      slug: uno.slug,
      // El cierre del dia se calcula en cada peticion.
      brute: { ...brute, nextResetAt: expect.any(String) },
      fights,
    });
  }
});

it('sin peleon, o en otra pagina, el HTML no lleva ficha', async () => {
  const { slug } = await crear();
  expect((await datosDe('/b/nadie')).status).toBe(404);
  expect((await datosDe('/b/nadie')).datos).not.toHaveProperty('ficha');
  expect((await datosDe('/b/nadie/arena')).datos).not.toHaveProperty('ficha');
  expect((await datosDe(`/b/${slug}/level-up`)).datos).not.toHaveProperty('ficha');
});
