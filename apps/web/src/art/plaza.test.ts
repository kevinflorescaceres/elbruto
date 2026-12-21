import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CIELO } from './pelea.js';
import { plazaSvg } from './plaza.js';

it('plaza.svg es la plaza de escenarios.ts: si cambia, se copia de `pnpm art`', () => {
  expect(readFileSync(new URL('./plaza.svg', import.meta.url), 'utf8')).toBe(plazaSvg());
});

it('el cielo del hero es el del dibujo', () => {
  expect(/fill="(#[0-9a-f]{6})"/.exec(plazaSvg())?.[1]).toBe(CIELO);
});
