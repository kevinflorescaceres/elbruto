import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { mantenimientoHtml, perdidoSvg } from './paginasDeError.js';

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const pagina = leer('../../../../config/paginas-error/503.html');

it('perdido.svg y 503.html son los de paginasDeError.ts: si cambian, se copian de `pnpm art`', () => {
  const letra = readFileSync(
    createRequire(import.meta.url).resolve(
      '@fontsource/alegreya/files/alegreya-latin-800-normal.woff2',
    ),
  ).toString('base64');
  expect(leer('./perdido.svg') === perdidoSvg()).toBe(true);
  expect(pagina === mantenimientoHtml(letra)).toBe(true);
});

it('el 503 no pide nada a nadie: con la app parada no llegaria', () => {
  expect(pagina).not.toMatch(/(?:src|href)=/);
  expect(pagina.match(/url\((?!data:)/g)).toBeNull();
  // kamal-proxy la trata como plantilla: solo pueden quedar sus llaves.
  expect(pagina.match(/\{\{.*?\}\}/g)).toEqual([
    '{{ if .Message }}',
    '{{ .Message }}',
    '{{ else }}',
    '{{ end }}',
  ]);
});
