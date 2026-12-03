import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import Fastify from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { esRutaDelFrontend, registerWeb } from './web.js';

// Un build de mentira: lo justo para ver como sirve los ficheros estaticos.
const dist = mkdtempSync(join(tmpdir(), 'camorra-dist-'));
const js = 'console.log("camorra");'.repeat(100);
const app = Fastify();

beforeAll(async () => {
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<html><head><title>x</title></head></html>');
  writeFileSync(join(dist, 'assets', 'index-abc123.js'), js);
  writeFileSync(join(dist, 'assets', 'index-abc123.js.br'), brotliCompressSync(js));
  writeFileSync(join(dist, 'assets', 'index-abc123.js.gz'), gzipSync(js));
  writeFileSync(join(dist, 'og.png'), 'png');
  expect(await registerWeb(app, dist)).toBe(true);
});

afterAll(async () => {
  await app.close();
  rmSync(dist, { recursive: true, force: true });
});

it('sirve la version comprimida que el navegador acepta', async () => {
  const br = await app.inject({
    url: '/assets/index-abc123.js',
    headers: { 'accept-encoding': 'gzip, deflate, br' },
  });
  expect(br.statusCode).toBe(200);
  expect(br.headers['content-encoding']).toBe('br');
  expect(br.headers['vary']).toContain('accept-encoding');

  const gz = await app.inject({
    url: '/assets/index-abc123.js',
    headers: { 'accept-encoding': 'gzip' },
  });
  expect(gz.headers['content-encoding']).toBe('gzip');

  const crudo = await app.inject({ url: '/assets/index-abc123.js' });
  expect(crudo.headers['content-encoding']).toBeUndefined();
  expect(crudo.body).toBe(js);
});

it('lo que lleva hash no se vuelve a pedir; lo demas, si', async () => {
  const asset = await app.inject({ url: '/assets/index-abc123.js' });
  expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');

  const og = await app.inject({ url: '/og.png' });
  expect(og.statusCode).toBe(200);
  expect(og.headers['cache-control']).not.toContain('immutable');
});

it('las paginas con una llave en la ruta no se guardan en ninguna cache', async () => {
  for (const ruta of ['/claim/secreto', '/entrar/secreto']) {
    const res = await app.inject({ url: ruta });
    expect(res.headers['cache-control'], ruta).toBe('no-store');
  }
  expect((await app.inject({ url: '/' })).headers['cache-control']).toBe('no-cache, private');
});

it('las paginas que pinta el frontend responden 200, y lo inventado 404', async () => {
  // El HTML es el mismo, pero el estado lo leen las vistas previas de WhatsApp,
  // los buscadores y los monitores: /ranking respondia 404 y se daba por rota.
  for (const ruta of ['/', '/ranking', '/legal', '/novedades', '/glosario', '/claim', '/entrar']) {
    const res = await app.inject({ url: ruta });
    expect(res.statusCode, ruta).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
  }
  expect((await app.inject({ url: '/no/existe' })).statusCode).toBe(404);
});

it('conoce cada pagina que declara el router de la web', () => {
  // Una pagina nueva en main.tsx sin su entrada en RUTAS se pinta igual (el
  // servidor entrega el index.html), pero con un 404: le paso a /glosario.
  const main = readFileSync(resolve(import.meta.dirname, '../../web/src/main.tsx'), 'utf8');
  const rutas = [...main.matchAll(/<Route path="([^"]+)"/g)]
    .map(([, ruta]) => ruta ?? '')
    // El comodin es el 404 de la web; /dev solo existe con `pnpm dev`.
    .filter((ruta) => ruta !== '*' && !ruta.startsWith('/dev/'));
  expect(rutas.length).toBeGreaterThan(5);
  for (const ruta of rutas) {
    expect(esRutaDelFrontend(ruta.replace(/:\w+/g, 'x-1')), ruta).toBe(true);
  }
});
