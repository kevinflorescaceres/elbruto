import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { mantenimientoHtml, perdidoQuietoSvg, perdidoSvg } from './paginasDeError.js';

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const pagina = leer('../../../../config/paginas-error/503.html');

it('perdido.svg y 503.html son los de paginasDeError.ts: si cambian, se copian de `pnpm art`', () => {
  const letra = readFileSync(
    createRequire(import.meta.url).resolve(
      '@fontsource/alegreya/files/alegreya-latin-800-normal.woff2',
    ),
  ).toString('base64');
  expect(leer('./perdido.svg') === perdidoSvg()).toBe(true);
  expect(leer('./perdido-quieto.svg') === perdidoQuietoSvg()).toBe(true);
  expect(perdidoQuietoSvg()).not.toMatch(/<style|animation/);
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

it('se mueven solo si no se ha pedido menos movimiento, y cada vuelta acaba como empieza', () => {
  for (const svg of [leer('./perdido.svg'), pagina]) {
    const estilos = /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)<\/style>/.exec(
      svg,
    )?.[1];
    const vueltas = estilos?.split('@keyframes').slice(1) ?? [];
    expect(vueltas.length).toBeGreaterThan(0);
    expect(svg.split('@keyframes')).toHaveLength(vueltas.length + 1);
    for (const vuelta of vueltas) {
      const momentos = [...vuelta.matchAll(/([\d.]+)% \{ transform: (.*?);/g)];
      const tiempos = momentos.map((m) => Number(m[1]));
      expect([tiempos[0], tiempos.at(-1)]).toEqual([0, 100]);
      expect(tiempos).toEqual([...new Set(tiempos)].sort((a, b) => a - b));
      // Los dos extremos del polvo son invisibles: escala 0.
      if (!vuelta.startsWith(' polvo')) expect(momentos.at(-1)?.[2]).toBe(momentos[0]?.[2]);
      expect(vuelta).not.toMatch(/NaN|undefined/);
    }
  }
});
