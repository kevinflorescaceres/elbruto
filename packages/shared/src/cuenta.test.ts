import { describe, expect, it } from 'vitest';
import { emailSchema, meSchema, passwordSchema } from './api.js';

describe('esquemas de cuenta', () => {
  it('normaliza el correo', () => {
    expect(emailSchema.parse('  Kevin@Ejemplo.CL ')).toBe('kevin@ejemplo.cl');
  });

  it('rechaza correos mal formados', () => {
    expect(emailSchema.safeParse('kevin@').success).toBe(false);
  });

  it('limita la contrasena', () => {
    expect(passwordSchema.safeParse('1234567').success).toBe(false);
    expect(passwordSchema.safeParse('x'.repeat(129)).success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(true);
  });

  it('/me trae la cuenta o null', () => {
    const dias = { seguidos: 0, mejor: 0, jugoHoy: false };
    expect(meSchema.parse({ brutes: [], account: null, dias }).account).toBeNull();
    expect(
      meSchema.parse({
        brutes: [],
        account: { email: 'k@x.cl', cambiarSinClave: false },
        dias,
      }).account?.email,
    ).toBe('k@x.cl');
  });
});
