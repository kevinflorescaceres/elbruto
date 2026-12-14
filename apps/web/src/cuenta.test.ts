import { describe, expect, it } from 'vitest';
import { ApiError } from './api.js';
import { mensajeDeError, modoDesdeUrl, textosAdopcion } from './cuenta.js';

describe('modo de /cuenta desde la URL', () => {
  it('lee crear y enlace, y por defecto entrar', () => {
    expect(modoDesdeUrl('crear')).toBe('crear');
    expect(modoDesdeUrl('enlace')).toBe('enlace');
    expect(modoDesdeUrl(null)).toBe('entrar');
    expect(modoDesdeUrl('otra-cosa')).toBe('entrar');
  });
});

describe('mensajes de error de la cuenta', () => {
  it('el del servidor tal cual', () => {
    expect(mensajeDeError(new ApiError(401, 'Correo o contraseña incorrectos'))).toBe(
      'Correo o contraseña incorrectos',
    );
  });

  it('demasiados intentos, en espanol', () => {
    expect(mensajeDeError(new ApiError(429, 'Rate limit exceeded'))).toBe(
      'Demasiados intentos seguidos. Espera un rato y vuelve a probar.',
    );
  });

  it('sin red, nada de "Failed to fetch"', () => {
    expect(mensajeDeError(new TypeError('Failed to fetch'))).toBe(
      'No se ha podido contactar con el servidor. Revisa la conexión y vuelve a probar.',
    );
  });
});

const peleon = (name: string) => ({ name }) as { name: string };

describe('pregunta por los peleones del navegador al entrar', () => {
  it('nada sin peleones o con cuenta ya abierta', () => {
    expect(textosAdopcion(undefined)).toBeNull();
    expect(textosAdopcion({ brutes: [], account: null })).toBeNull();
    expect(textosAdopcion({ brutes: [peleon('Ana')], account: { email: 'k@x.cl' } })).toBeNull();
  });

  it('nombra al unico', () => {
    expect(textosAdopcion({ brutes: [peleon('Ana')], account: null })).toEqual({
      pregunta: 'Ana está en este navegador, fuera de cualquier cuenta.',
      pasar: 'Pasar a Ana a esta cuenta',
      dejar: 'Dejar a Ana fuera de la cuenta',
      ayuda: 'Fuera de la cuenta, solo vuelve con su enlace de recuperación.',
      falta: 'Elige qué hacer con Ana antes de entrar.',
    });
  });

  it('cuenta a varios', () => {
    expect(textosAdopcion({ brutes: [peleon('Ana'), peleon('Leo')], account: null })).toEqual({
      pregunta: 'Hay 2 peleones en este navegador, fuera de cualquier cuenta.',
      pasar: 'Pasar los 2 a esta cuenta',
      dejar: 'Dejarlos fuera de la cuenta',
      ayuda: 'Fuera de la cuenta, solo vuelven con su enlace de recuperación.',
      falta: 'Elige qué hacer con los 2 peleones antes de entrar.',
    });
  });
});
