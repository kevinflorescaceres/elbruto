/**
 * `pnpm peso`: lo que baja cada pagina, comprimido como se sirve, contra un tope.
 *
 * El codigo engorda de a poco y nadie lo nota hasta que la web va lenta en un telefono. Pasarse
 * hace fallar CI. Si el aumento vale la pena, se sube el tope en el mismo PR: asi queda dicho.
 * Necesita el build: `pnpm --filter @camorra/web build`.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '../apps/web/dist');
const rutaManifiesto = join(dist, '.vite/manifest.json');
if (!existsSync(rutaManifiesto)) {
  console.error('No hay build de la web: pnpm --filter @camorra/web build');
  process.exit(1);
}
const manifiesto = JSON.parse(readFileSync(rutaManifiesto, 'utf8'));

/** Lo que se baja al pedir esos modulos: ellos, lo que importan y sus estilos. */
function ficheros(claves) {
  const vistas = new Set();
  const fuera = new Set();
  const visitar = (clave) => {
    if (vistas.has(clave)) return;
    vistas.add(clave);
    const trozo = manifiesto[clave];
    if (trozo === undefined) throw new Error(`${clave} no esta en el build`);
    fuera.add(trozo.file);
    for (const css of trozo.css ?? []) fuera.add(css);
    for (const i of trozo.imports ?? []) visitar(i);
  };
  claves.forEach(visitar);
  return fuera;
}

/** En KB. Los ficheros muy chicos no llevan `.br` (vite.config.ts). */
const kb = (fichero) => {
  const br = join(dist, `${fichero}.br`);
  return statSync(existsSync(br) ? br : join(dist, fichero)).size / 1024;
};

const ENTRADA = 'index.html';
/** Tope en KB: lo que pesaba el 2026-12-26 y un 5 % de aire. */
const PAGINAS = [
  ['Portada', [ENTRADA], 185],
  ['Ficha', [ENTRADA, 'src/pages/Brute.tsx'], 199],
  ['Pelea', [ENTRADA, 'src/pages/Fight.tsx', 'src/FightPlayer.tsx'], 371],
];

let pasados = 0;
for (const [nombre, claves, tope] of PAGINAS) {
  const pesa = [...ficheros(claves)].reduce((suma, f) => suma + kb(f), 0);
  const bien = pesa <= tope;
  if (!bien) pasados++;
  console.log(`${bien ? ' ' : '!'} ${nombre.padEnd(8)} ${pesa.toFixed(1)} KB de ${tope}`);
}
if (pasados > 0) {
  console.error(
    '\nPasa del tope. Mira que ha entrado o, si vale la pena, subelo en scripts/peso.mjs.',
  );
  process.exit(1);
}
