import { expect, it } from 'vitest';
import { enlaceDelCombate } from './FinCombate.js';

it('el enlace del combate es su ruta, sin lo que lleve la barra detras', () => {
  // Nada de ?query o #fragmento de la barra: lo que se comparte es el combate.
  expect(enlaceDelCombate('https://camorra.florescaceres.cl', 'abc123')).toBe(
    'https://camorra.florescaceres.cl/fight/abc123',
  );
});
