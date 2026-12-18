import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe as group, expect, it } from 'vitest';
import { BORDE, LIENZO, RADIO, TOKENS } from '@camorra/shared';
import { TRAZO } from './art/parts.js';

/**
 * Los tokens viven en dos sitios a proposito: `tokens.ts` para el codigo y
 * variables CSS para la hoja de estilos. Esa duplicacion se desincroniza sola,
 * asi que aqui se comprueba que digan lo mismo.
 */
const css = readFileSync(resolve(import.meta.dirname, 'styles.css'), 'utf8');
/** Los colores del frontmatter de DESIGN.md: `  nombre: '#rrggbb'` bajo `colors:`. */
const design = readFileSync(resolve(import.meta.dirname, '../DESIGN.md'), 'utf8');
const bloqueColores = /\ncolors:\n((?: {2}\S.*\n)+)/.exec(design)?.[1] ?? '';
const coloresDesign: Record<string, string> = Object.fromEntries(
  [...bloqueColores.matchAll(/^ {2}([\w-]+):\s*'(#[0-9a-f]+)'/gim)].map((m) => [
    m[1] ?? '',
    m[2] ?? '',
  ]),
);
const variable = (nombre: string): string | undefined =>
  new RegExp(`--${nombre}:\\s*([^;]+);`).exec(css)?.[1]?.trim();

/** De `tintaSuave` a `--tinta-suave`. */
const aKebab = (s: string): string => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

group('tokens', () => {
  it('cada color de tokens.ts esta en styles.css con el mismo valor', () => {
    for (const [nombre, valor] of Object.entries(TOKENS)) {
      const enCss = variable(aKebab(nombre));
      expect(enCss, `falta --${aKebab(nombre)} en styles.css`).toBeDefined();
      expect(enCss?.toLowerCase(), `--${aKebab(nombre)} no coincide`).toBe(valor.toLowerCase());
    }
  });

  it('el verde de la vida es el mismo en el lienzo y en el marcador', () => {
    // El marcador salio del lienzo al DOM: los dos pintan la misma barra.
    expect(variable('vida')?.toLowerCase()).toBe(LIENZO.vida.toLowerCase());
  });

  it('DESIGN.md dice los mismos colores que styles.css, y no le falta ninguno de tokens.ts', () => {
    // Es la tercera copia (la que lee impeccable): sin esto se queda vieja sin que nadie lo note.
    expect(Object.keys(coloresDesign).length, 'no se leyo el frontmatter').toBeGreaterThan(0);
    for (const [nombre, valor] of Object.entries(coloresDesign)) {
      expect(variable(nombre)?.toLowerCase(), `${nombre} de DESIGN.md`).toBe(valor.toLowerCase());
    }
    for (const nombre of Object.keys(TOKENS)) {
      expect(coloresDesign, `falta ${aKebab(nombre)} en DESIGN.md`).toHaveProperty(aKebab(nombre));
    }
  });

  it('design-full.md lleva el mismo frontmatter que DESIGN.md', () => {
    // El mapa y el documento completo repiten el bloque de tokens: un cambio va en los dos.
    const completo = readFileSync(
      resolve(import.meta.dirname, '../.impeccable/design-full.md'),
      'utf8',
    );
    const frontmatter = (md: string): string => /^---\n([\s\S]*?)\n---\n/.exec(md)?.[1] ?? '';
    expect(frontmatter(design), 'no se leyo el frontmatter').not.toBe('');
    expect(frontmatter(completo)).toBe(frontmatter(design));
  });

  it('el borde y el radio tambien coinciden', () => {
    expect(variable('borde')).toBe(`${BORDE}px`);
    expect(variable('radio')).toBe(`${RADIO}px`);
  });

  it('el trazo del arte es el mismo color que la tinta de la interfaz', () => {
    // Es la decision de fondo de §2.2: la interfaz deja de ignorar el arte.
    expect(TRAZO).toBe(TOKENS.tinta);
  });

  it('no queda ningun color a pelo en la hoja de estilos', () => {
    // Todo color debe salir de una variable. Los #rrggbb solo se declaran en :root.
    const raiz = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
    const fuera = css.replace(raiz, '');
    const sueltos = fuera.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    expect(sueltos, `colores sueltos: ${sueltos.join(', ')}`).toEqual([]);
  });
});
