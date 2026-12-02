/**
 * `pnpm perf`: ritmo del combate en un movil flojo, comparado contra otra rama.
 *
 * Levanta Vite para el arbol de trabajo y para `--contra` (main por defecto, en
 * un worktree aparte) y abre `/dev/combate/<semilla>` en los dos, alternando,
 * con viewport de movil a densidad 3 y la CPU frenada por CDP. Las cifras
 * absolutas no valen: sin GPU el WebGL va por software. Lo que vale es la
 * diferencia entre las dos columnas, medida en la misma maquina y a la vez.
 *
 *   pnpm perf                       # contra main, CPU x4, semillas 0..7
 *   pnpm perf --contra HEAD~1 --cpu 6 --semillas 0,3,5
 *   pnpm perf --solo                # solo el arbol de trabajo
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values: opts } = parseArgs({
  options: {
    contra: { type: 'string', default: 'main' },
    cpu: { type: 'string', default: '4' },
    semillas: { type: 'string', default: '0,1,2,3,4,5,6,7' },
    segundos: { type: 'string', default: '6' },
    solo: { type: 'boolean', default: false },
  },
});

const raiz = resolve(import.meta.dirname, '..');
const semillas = opts.semillas.split(',').map(Number);
const cpu = Number(opts.cpu);
const segundos = Number(opts.segundos);
// Lo que dura el plano de situacion del principio: la camara cerca, el decorado
// mas grande en pantalla. Se mide aparte del resto del combate.
const ZOOM_MS = 1800;

const hijos = [];
const salir = () => {
  for (const hijo of hijos) {
    try {
      process.kill(-hijo.pid);
    } catch {
      // Ya habia acabado.
    }
  }
};
process.on('exit', salir);
process.on('SIGINT', () => process.exit(130));

/** Vite de `dir` en `puerto`; resuelve cuando responde. */
async function vite(dir, puerto) {
  const hijo = spawn(
    'pnpm',
    ['--filter', '@camorra/web', 'exec', 'vite', '--port', String(puerto), '--strictPort'],
    { cwd: dir, stdio: 'ignore', detached: true },
  );
  hijos.push(hijo);
  const url = `http://localhost:${puerto}`;
  for (let i = 0; i < 120; i++) {
    if (hijo.exitCode !== null) throw new Error(`Vite (${dir}) se cerro al arrancar`);
    try {
      if ((await fetch(url)).ok) return url;
    } catch {
      // Aun no escucha.
    }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  throw new Error(`Vite (${dir}) no respondio en ${url}`);
}

/** Un worktree en `ref`, con sus dependencias. Se reutiliza entre ejecuciones. */
function worktree(ref) {
  const dir = join(tmpdir(), 'camorra-perf');
  const git = (...args) => execFileSync('git', args, { cwd: raiz, stdio: 'pipe' });
  if (!existsSync(dir)) git('worktree', 'add', '--detach', dir, ref);
  else execFileSync('git', ['checkout', '--detach', '--force', ref], { cwd: dir, stdio: 'pipe' });
  execFileSync('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--silent'], {
    cwd: dir,
    stdio: 'inherit',
  });
  return dir;
}

/** Cada fotograma: [ms desde el arranque, ms desde el anterior]. */
function reloj() {
  const t0 = performance.now();
  window.__perf = { fotogramas: [], lienzo: undefined };
  let ultimo = t0;
  const bucle = (t) => {
    window.__perf.fotogramas.push([t - t0, t - ultimo]);
    ultimo = t;
    requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
  new MutationObserver(() => {
    if (window.__perf.lienzo === undefined && document.querySelector('.lienzo-combate canvas')) {
      window.__perf.lienzo = performance.now() - t0;
    }
  }).observe(document, { childList: true, subtree: true });
}

function resumir(zoomMs) {
  const { fotogramas, lienzo } = window.__perf;
  const tras = fotogramas.filter(([t]) => t > lienzo + 100);
  const zoom = tras.filter(([t]) => t < lienzo + zoomMs).map(([, d]) => d);
  const resto = tras.filter(([t]) => t >= lienzo + zoomMs).map(([, d]) => d);
  const fps = (a) => (a.length === 0 ? 0 : a.length / (a.reduce((x, y) => x + y, 0) / 1000));
  const p95 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)] ?? 0;
  return {
    montaje: lienzo,
    fpsZoom: fps(zoom),
    p95Zoom: p95(zoom),
    fps: fps(resto),
    p95: p95(resto),
    largos: tras.filter(([, d]) => d > 50).length,
  };
}

async function medir(navegador, url, semilla) {
  const ctx = await navegador.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  await ctx.addInitScript(reloj);
  const pagina = await ctx.newPage();
  const cdp = await ctx.newCDPSession(pagina);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await pagina.goto(`${url}/dev/combate/${semilla}`);
  await pagina.waitForSelector('.lienzo-combate canvas', { timeout: 60_000 });
  await pagina.waitForTimeout(segundos * 1000);
  const r = await pagina.evaluate(resumir, ZOOM_MS);
  await ctx.close();
  return r;
}

const COLUMNAS = [
  ['montaje', 'montaje ms', 0, -1],
  ['fpsZoom', 'fps zoom', 1, 1],
  ['p95Zoom', 'p95 zoom', 1, -1],
  ['fps', 'fps', 1, 1],
  ['p95', 'p95 ms', 1, -1],
  ['largos', '>50 ms', 0, -1],
];

const media = (filas, k) => filas.reduce((x, f) => x + f[k], 0) / filas.length;

const lados = [{ nombre: 'arbol', url: await vite(raiz, 5175), filas: [] }];
if (!opts.solo) {
  console.log(`Preparando ${opts.contra} en un worktree...`);
  lados.push({ nombre: opts.contra, url: await vite(worktree(opts.contra), 5176), filas: [] });
}

const navegador = await chromium.launch();
// Un combate en frio para que Vite transforme los modulos antes de medir.
for (const lado of lados) await medir(navegador, lado.url, semillas[0]);
for (const semilla of semillas) {
  // Alternando: si la maquina se carga a mitad, pagan los dos lados.
  for (const lado of lados) {
    const fila = { semilla, ...(await medir(navegador, lado.url, semilla)) };
    lado.filas.push(fila);
    process.stdout.write(
      `  ${lado.nombre.padEnd(8)} semilla ${semilla}: ${fila.fps.toFixed(1)} fps\n`,
    );
  }
}
await navegador.close();

console.log(`\nCPU x${cpu}, 390x844 a densidad 3, ${semillas.length} combates. Medias:\n`);
const ancho = 12;
console.log(''.padEnd(ancho) + COLUMNAS.map(([, titulo]) => titulo.padStart(ancho)).join(''));
for (const lado of lados) {
  console.log(
    lado.nombre.padEnd(ancho) +
      COLUMNAS.map(([k, , dec]) => media(lado.filas, k).toFixed(dec).padStart(ancho)).join(''),
  );
}
if (lados.length === 2) {
  const [a, b] = lados;
  console.log(
    'diferencia'.padEnd(ancho) +
      COLUMNAS.map(([k, , , mejor]) => {
        const base = media(b.filas, k);
        if (base === 0) return '-'.padStart(ancho);
        const pct = ((media(a.filas, k) - base) / base) * 100;
        const signo = pct * mejor >= 0 ? '' : '!';
        return `${signo}${pct >= 0 ? '+' : ''}${pct.toFixed(0)} %`.padStart(ancho);
      }).join(''),
  );
  console.log('\n«!» marca lo que empeora respecto de', b.nombre);
}
process.exit(0);
