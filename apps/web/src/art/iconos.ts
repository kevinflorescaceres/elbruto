/**
 * Iconos de app: todos salen de `public/favicon.svg`, el unico emblema que hay.
 * `pnpm --filter @camorra/web art <dir>` escribe sus SVG y se rasterizan a mano,
 * como `og.png` (ver .claude/rules/arte-imagenes.md). Puro: recibe el favicon como texto.
 */

export interface Icono {
  /** Nombre del PNG en `public/`. */
  archivo: string;
  px: number;
  /** Esquinas del fondo, en unidades del viewBox de 64. 0 es a sangre. */
  rx: number;
  /** Escala del dibujo alrededor del centro. */
  escala: number;
}

export const ICONOS: readonly Icono[] = [
  // iOS redondea por su cuenta: a sangre, sin esquinas propias.
  { archivo: 'apple-touch-icon.png', px: 180, rx: 0, escala: 1 },
  { archivo: 'icon-192.png', px: 192, rx: 12, escala: 1 },
  { archivo: 'icon-512.png', px: 512, rx: 12, escala: 1 },
  // Android recorta el maskable hasta un circulo del 80% del lado. Al 82%, la punta
  // mas alejada queda al 72% del radio: dentro, y el dibujo no se ve encogido.
  { archivo: 'icon-maskable-512.png', px: 512, rx: 0, escala: 0.82 },
];

/** Tamaños que lleva `favicon.ico`, para lo que todavia pide `/favicon.ico` a pelo. */
export const ICO_PX = [16, 32, 48] as const;

/** El SVG de un icono: el fondo del favicon con otras esquinas, y su dibujo escalado. */
export function iconoSvg(favicon: string, { rx, escala }: Pick<Icono, 'rx' | 'escala'>): string {
  const rect = /<rect[^>]*\/>/.exec(favicon)?.[0];
  const fondo = rect === undefined ? undefined : /fill="(#[0-9a-fA-F]{3,8})"/.exec(rect)?.[1];
  if (rect === undefined || fondo === undefined) {
    throw new Error('favicon.svg sin <rect> de fondo con fill: no se puede derivar el icono');
  }
  const dentro = favicon.slice(favicon.indexOf('>') + 1, favicon.lastIndexOf('</svg>'));
  const dibujo = dentro
    .replace(rect, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const t = (64 * (1 - escala)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${rx}" fill="${fondo}"/>
  <g transform="translate(${t} ${t}) scale(${escala})">${dibujo}</g>
</svg>`;
}
