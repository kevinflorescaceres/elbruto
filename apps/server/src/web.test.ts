import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import Fastify from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { datosIniciales, esRutaDelFrontend, paginaDe, precargas, registerWeb } from './web.js';

// Un build de mentira: lo justo para ver como sirve los ficheros estaticos.
const dist = mkdtempSync(join(tmpdir(), 'camorra-dist-'));
const js = 'console.log("camorra");'.repeat(100);
const app = Fastify();

beforeAll(async () => {
  mkdirSync(join(dist, 'assets'));
  writeFileSync(
    join(dist, 'index.html'),
    '<html><head><title>x</title></head><body><div id="root"></div></body></html>',
  );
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

it('las paginas no se guardan en ninguna cache: llevan dentro los datos de quien las pide', async () => {
  for (const ruta of ['/', '/b/nadie', '/claim/secreto', '/entrar/secreto']) {
    const res = await app.inject({ url: ruta });
    expect(res.headers['cache-control'], ruta).toBe('no-store');
  }
});

it('las paginas que pinta el frontend responden 200, y lo inventado 404', async () => {
  // El HTML es el mismo, pero el estado lo leen las vistas previas de WhatsApp,
  // los buscadores y los monitores: /ranking respondia 404 y se daba por rota.
  for (const ruta of [
    '/',
    '/competencia',
    '/ranking',
    '/ranking/hoy',
    '/legal',
    '/novedades',
    '/glosario',
    '/como-se-juega',
    '/claim',
    '/entrar',
  ]) {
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

it('los datos del HTML no se pueden cerrar desde un nombre', () => {
  // Un peleon puede llamarse como quiera: si su nombre cerrara el bloque, lo que
  // siguiera seria HTML de la pagina.
  const bloque = datosIniciales({ brutes: [{ name: '</script><img src=x onerror=alert(1)>' }] });
  expect(bloque.match(/<\/script>/g)).toHaveLength(1);
  expect(bloque.endsWith('</script>')).toBe(true);
  const json = /<script[^>]*>(.*)<\/script>$/s.exec(bloque)?.[1] ?? '';
  expect(JSON.parse(json)).toEqual({
    me: { brutes: [{ name: '</script><img src=x onerror=alert(1)>' }] },
  });
});

it('anuncia el trozo de la pagina de la ruta, sin repetir lo del trozo principal', () => {
  const manifiesto = {
    'index.html': { file: 'assets/index-a.js', isEntry: true, imports: ['_comun.js'] },
    '_comun.js': { file: 'assets/comun-b.js' },
    '_ficha.js': { file: 'assets/ficha-dep-c.js', imports: ['_comun.js'] },
    'src/pages/Brute.tsx': { file: 'assets/Brute-d.js', imports: ['_ficha.js', '_comun.js'] },
  };
  expect(precargas(manifiesto, '/b/el-tila')).toEqual([
    '<link rel="modulepreload" crossorigin href="/assets/Brute-d.js" />',
    '<link rel="modulepreload" crossorigin href="/assets/ficha-dep-c.js" />',
  ]);
  // La portada va en el trozo principal: nada que anunciar.
  expect(precargas(manifiesto, '/')).toEqual([]);
});

it('una pelea anuncia tambien el reproductor', () => {
  const manifiesto = {
    'index.html': { file: 'assets/index-a.js', isEntry: true },
    '_comun.js': { file: 'assets/comun-b.js', imports: ['index.html'] },
    'src/pages/Fight.tsx': { file: 'assets/Fight-c.js', imports: ['_comun.js'] },
    'src/pages/Brute.tsx': { file: 'assets/Brute-d.js', imports: ['_comun.js'] },
    'src/FightPlayer.tsx': { file: 'assets/FightPlayer-e.js', imports: ['_comun.js'] },
    'x/pixi.js/gl/WebGLRenderer.mjs': {
      file: 'assets/WebGLRenderer-f.js',
      imports: ['src/FightPlayer.tsx'],
    },
    'x/pixi.js/gpu/WebGPURenderer.mjs': { file: 'assets/WebGPURenderer-g.js' },
  };
  // Lo de la pagina primero; lo que comparten, una sola vez.
  expect(precargas(manifiesto, '/fight/x-1')).toEqual([
    '<link rel="modulepreload" crossorigin href="/assets/Fight-c.js" />',
    '<link rel="modulepreload" crossorigin href="/assets/comun-b.js" />',
    '<link rel="modulepreload" crossorigin fetchpriority="low" href="/assets/FightPlayer-e.js" />',
    '<link rel="modulepreload" crossorigin fetchpriority="low" href="/assets/WebGLRenderer-f.js" />',
  ]);
  expect(precargas(manifiesto, '/b/el-tila').join()).not.toContain('FightPlayer');
});

it('anuncia el trozo que de verdad pinta cada ruta', () => {
  // Si no coinciden, la pagina se ve igual pero entrar directo a ella espera un viaje mas.
  const main = readFileSync(resolve(import.meta.dirname, '../../web/src/main.tsx'), 'utf8');
  const trozo = new Map(
    [
      ...main.matchAll(/const (\w+) = paginaAparte\(\s*\(\) => import\('\.\/pages\/(\w+)\.js'\)/g),
    ].map((m) => [m[1], m[2]]),
  );
  const rutas = [...main.matchAll(/<Route path="([^"*]+)" element=\{<(\w+) \/>\}/g)].filter(
    ([, ruta]) => !ruta?.startsWith('/dev/'),
  );
  expect(trozo.size).toBeGreaterThan(10);
  for (const [, ruta = '', componente = ''] of rutas) {
    expect(paginaDe(ruta.replace(/:\w+/g, 'x-1')), ruta).toBe(trozo.get(componente) ?? null);
  }
  // La arena no tiene <Route>: es un modal, y entrando directo lo que se pinta es la ficha.
  expect(paginaDe('/b/x-1/arena')).toBe('Brute');
});

it('sin PRODUCCION_URL (produccion) no hay cartel de pruebas', async () => {
  delete process.env.PRODUCCION_URL;
  const { body } = await app.inject({ url: '/legal' });
  expect(body).toContain('<body><div id="root">');
  expect(body).not.toContain('marca-pruebas');
  expect(body).not.toContain('[PRUEBAS]');
});

it('con PRODUCCION_URL (staging) el cartel va en todas las paginas, tambien en un 404', async () => {
  process.env.PRODUCCION_URL = 'https://de-verdad.test';
  try {
    for (const url of ['/', '/legal', '/inventada']) {
      const { body } = await app.inject({ url });
      expect(body, url).toContain('class="marca-pruebas"');
      expect(body, url).toContain('href="https://de-verdad.test"');
      expect(body, url).toContain('<title>[PRUEBAS] ');
      expect(body.indexOf('marca-pruebas'), url).toBeLessThan(body.indexOf('id="root"'));
    }
  } finally {
    delete process.env.PRODUCCION_URL;
  }
});

it('solo staging tiene PRODUCCION_URL en su despliegue', () => {
  const leer = (nombre: string) =>
    readFileSync(resolve(import.meta.dirname, '../../../config', nombre), 'utf8');
  expect(leer('deploy.yml')).not.toContain('PRODUCCION_URL');
  expect(leer('deploy.staging.yml')).toContain('PRODUCCION_URL:');
});
