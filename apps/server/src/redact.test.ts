import { describe, expect, it } from 'vitest';
import { redactarEnTexto, redactarTokens } from './redact.js';

describe('redactarTokens', () => {
  it('tapa el token de /claim y de /entrar, con o sin /api', () => {
    expect(redactarTokens('/claim/secreto123?x=1')).toBe('/claim/…?x=1');
    expect(redactarTokens('/entrar/abc')).toBe('/entrar/…');
    expect(redactarTokens('/api/claim/secreto123')).toBe('/api/claim/…');
    expect(redactarTokens('/api/account/link/secreto123')).toBe('/api/account/link/…');
  });

  it('deja lo demas igual', () => {
    expect(redactarTokens('/b/ana/arena')).toBe('/b/ana/arena');
    expect(redactarTokens('/api/account/link/use')).toBe('/api/account/link/use');
  });
});

describe('redactarEnTexto', () => {
  it('tapa los tokens de enlaces pegados en cualquier parte del texto', () => {
    expect(
      redactarEnTexto('Me pasa con https://camorra.florescaceres.cl/claim/AbC-12_xyzT y ya'),
    ).toBe('Me pasa con https://camorra.florescaceres.cl/claim/… y ya');
    expect(redactarEnTexto('/entrar/tok3n_largo1 y /entrar/otro-token-2')).toBe(
      '/entrar/… y /entrar/…',
    );
  });

  it('deja lo demas igual', () => {
    expect(redactarEnTexto('La arena de /b/ana no carga')).toBe('La arena de /b/ana no carga');
  });
});
