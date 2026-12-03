import { describe, expect, it } from 'vitest';
import { tokenDe } from './tokenOculto.js';

describe('token fuera de la URL', () => {
  it('lo toma de la ruta si viene en ella, y si no del estado del historial', () => {
    expect(tokenDe('de-ruta', { token: 'de-estado' })).toBe('de-ruta');
    expect(tokenDe(undefined, { token: 'de-estado' })).toBe('de-estado');
  });

  it('sin ninguno de los dos, vacio', () => {
    expect(tokenDe(undefined, null)).toBe('');
    expect(tokenDe(undefined, { otra: 1 })).toBe('');
    expect(tokenDe(undefined, { token: 3 })).toBe('');
  });
});
