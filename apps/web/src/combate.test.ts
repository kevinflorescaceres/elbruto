import { expect, it } from 'vitest';
import { unirNombres } from './combate.js';

it('une los nombres con "y", o con "e" delante de un sonido de i', () => {
  expect(unirNombres([])).toBe('');
  expect(unirNombres(['Rufo'])).toBe('Rufo');
  expect(unirNombres(['Rufo', 'Pepa'])).toBe('Rufo y Pepa');
  expect(unirNombres(['Rufo', 'Isidro'])).toBe('Rufo e Isidro');
  expect(unirNombres(['Rufo', 'Hilario'])).toBe('Rufo e Hilario');
  // "Hie-" suena a "ye": va con "y".
  expect(unirNombres(['Rufo', 'Hierro'])).toBe('Rufo y Hierro');
  expect(unirNombres(['Rufo', 'Pepa', 'Íñigo'])).toBe('Rufo, Pepa e Íñigo');
});
