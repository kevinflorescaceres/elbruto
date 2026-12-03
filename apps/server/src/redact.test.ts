import { describe, expect, it } from 'vitest';
import { redactarTokens } from './redact.js';

describe('redactarTokens', () => {
  it('tapa el token de /claim y de /entrar, con o sin /api', () => {
    expect(redactarTokens('/claim/secreto123?x=1')).toBe('/claim/…?x=1');
    expect(redactarTokens('/entrar/abc')).toBe('/entrar/…');
    expect(redactarTokens('/api/claim/secreto123')).toBe('/api/claim/…');
  });

  it('deja lo demas igual', () => {
    expect(redactarTokens('/b/ana/arena')).toBe('/b/ana/arena');
    expect(redactarTokens('/api/account/link/use')).toBe('/api/account/link/use');
  });
});
