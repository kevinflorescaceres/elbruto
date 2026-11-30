import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe as group, expect, it } from 'vitest';
import { ICO_PX, ICONOS, iconoSvg } from './iconos.js';

/**
 * Los iconos son PNG rasterizados a mano: nada impide que el manifest o index.html
 * apunten a uno que no esta, o que un PNG se regenere a otro tamaño. Aqui se mira.
 */
const publico = resolve(import.meta.dirname, '../../public');
const leer = (archivo: string): Buffer => readFileSync(resolve(publico, archivo));

/** Ancho y alto de un PNG, de su cabecera IHDR. */
const medidas = (png: Buffer): [number, number] => [png.readUInt32BE(16), png.readUInt32BE(20)];

group('iconos de app', () => {
  it('cada icono existe en public/ y mide lo que dice', () => {
    for (const { archivo, px } of ICONOS) {
      expect(existsSync(resolve(publico, archivo)), `falta ${archivo}`).toBe(true);
      expect(medidas(leer(archivo)), archivo).toEqual([px, px]);
    }
  });

  it('favicon.ico lleva los tamaños de ICO_PX', () => {
    const ico = leer('favicon.ico');
    expect(ico.readUInt16LE(2), 'no es un .ico').toBe(1);
    const n = ico.readUInt16LE(4);
    const tamaños = Array.from({ length: n }, (_, i) => ico.readUInt8(6 + 16 * i));
    expect(tamaños).toEqual([...ICO_PX]);
  });

  it('el manifest solo nombra iconos que existen, con su tamaño real', () => {
    const manifest = JSON.parse(leer('manifest.webmanifest').toString('utf8')) as {
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const { src, sizes } of manifest.icons) {
      const [w, h] = medidas(leer(src.replace(/^\//, '')));
      expect(sizes, src).toBe(`${w}x${h}`);
    }
  });

  it('index.html solo enlaza iconos y manifest que existen', () => {
    const html = readFileSync(resolve(publico, '../index.html'), 'utf8');
    const enlaces = [
      ...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="\/([^"]+)"/g),
    ];
    expect(enlaces.length).toBeGreaterThanOrEqual(4);
    for (const [, archivo] of enlaces) {
      expect(existsSync(resolve(publico, archivo ?? '')), `falta ${archivo}`).toBe(true);
    }
  });

  it('el SVG de un icono conserva el fondo y el dibujo del favicon', () => {
    const favicon = leer('favicon.svg').toString('utf8');
    const svg = iconoSvg(favicon, { rx: 0, escala: 0.82 });
    expect(svg).toContain('fill="#241f1c"');
    expect(svg).toContain('scale(0.82)');
    expect(svg).toContain('<path');
    expect(svg).not.toContain('<!--');
  });

  it('sin fondo en el favicon, revienta en vez de inventar un color', () => {
    expect(() => iconoSvg('<svg><path d="M0 0"/></svg>', { rx: 0, escala: 1 })).toThrow();
  });
});
