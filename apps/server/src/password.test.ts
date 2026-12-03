import { describe, expect, it } from 'vitest';
import { hashPassword, necesitaRehash, verifyPassword } from './password.js';

describe('contrasenas', () => {
  it('verifica la buena y rechaza la mala', async () => {
    const h = await hashPassword('correcta1');
    // OWASP: con N=2^14 y r=8 (16 MiB), p=5.
    expect(h.startsWith('scrypt$16384$8$5$')).toBe(true);
    expect(await verifyPassword('correcta1', h)).toBe(true);
    expect(await verifyPassword('incorrecta', h)).toBe(false);
  });

  it('dos hashes de la misma clave difieren (sal)', async () => {
    expect(await hashPassword('x'.repeat(8))).not.toBe(await hashPassword('x'.repeat(8)));
  });

  it('un hash corrupto es falso, no una excepcion', async () => {
    expect(await verifyPassword('loquesea', 'basura')).toBe(false);
    expect(await verifyPassword('loquesea', 'scrypt$16384$8$1$aaa$')).toBe(false);
  });

  it('pide rehacer los hashes con un coste menor que el actual', async () => {
    expect(necesitaRehash(await hashPassword('correcta1'))).toBe(false);
    expect(necesitaRehash('scrypt$16384$8$1$c2Fs$aGFzaA')).toBe(true);
  });
});
