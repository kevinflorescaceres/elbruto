import { describe, expect, it } from 'vitest';
import { ApiError } from './api.js';
import { mensajeDeError, modoDesdeUrl, textoAdopcion } from './cuenta.js';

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

describe('aviso de que los peleones del navegador pasan a la cuenta', () => {
  it('nada sin peleones o con cuenta ya abierta', () => {
    expect(textoAdopcion(undefined)).toBeNull();
    expect(textoAdopcion({ brutes: [], account: null })).toBeNull();
    expect(textoAdopcion({ brutes: [peleon('Ana')], account: { email: 'k@x.cl' } })).toBeNull();
  });

  it('nombra al unico y cuenta a varios', () => {
    expect(textoAdopcion({ brutes: [peleon('Ana')], account: null })).toBe(
      'Pasar a Ana, que está en este navegador, a esta cuenta',
    );
    expect(textoAdopcion({ brutes: [peleon('Ana'), peleon('Leo')], account: null })).toBe(
      'Pasar a esta cuenta los 2 peleones de este navegador',
    );
  });
});
