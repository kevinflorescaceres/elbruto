/**
 * Contrasenas de las cuentas, con scrypt de node:crypto: sin dependencias.
 * Formato guardado: scrypt$N$r$p$sal$hash (base64url), para poder subir el coste
 * algun dia sin invalidar las que ya existen.
 */
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/** OWASP para scrypt: con N=2^14 y r=8 (16 MiB por hash), p=5. */
const COSTE = { N: 16384, r: 8, p: 5 } as const;
const KEY_LENGTH = 64;

function derive(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, options, (error, key) =>
      error === null ? resolve(key) : reject(error),
    );
  });
}

/** `coste` solo para los tests, que necesitan hashes como los de antes. */
export async function hashPassword(
  password: string,
  coste: { N: number; r: number; p: number } = COSTE,
): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, coste);
  return [
    'scrypt',
    coste.N,
    coste.r,
    coste.p,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join('$');
}

/** Hecho con un coste distinto del actual: se rehace al entrar con la clave buena. */
export function necesitaRehash(stored: string): boolean {
  const [, n, r, p] = stored.split('$');
  return Number(n) !== COSTE.N || Number(r) !== COSTE.r || Number(p) !== COSTE.p;
}

/** Falso, nunca una excepcion, si lo guardado no tiene el formato esperado. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || salt === undefined || hash === undefined) return false;
  const expected = Buffer.from(hash, 'base64url');
  if (expected.length !== KEY_LENGTH) return false;
  try {
    const key = await derive(password, Buffer.from(salt, 'base64url'), {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}
