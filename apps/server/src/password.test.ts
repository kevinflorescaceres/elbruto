import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('contrasenas', () => {
  it('verifica la buena y rechaza la mala', async () => {
    const h = await hashPassword('correcta1');
    expect(h.startsWith('scrypt$16384$8$1$')).toBe(true);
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
});
