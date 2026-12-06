import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

/**
 * Como en produccion: 127.0.0.1 hace de kamal-proxy y 173.245.48.0/20 es un borde
 * de Cloudflare. kamal-proxy anade a X-Forwarded-For la IP que le habla: por
 * Cloudflare es un borde; directo a la IP del VPS, la del que llama.
 */
describe('EXIGIR_PROXY', () => {
  const antes = { trust: process.env.TRUST_PROXY, exigir: process.env.EXIGIR_PROXY };
  beforeEach(() => {
    process.env.TRUST_PROXY = '127.0.0.1,173.245.48.0/20,2400:cb00::/32';
  });
  // Asignar undefined a process.env deja la cadena "undefined": se borra.
  const volver = (clave: string, valor: string | undefined) => {
    if (valor === undefined) delete process.env[clave];
    else process.env[clave] = valor;
  };
  afterEach(() => {
    volver('TRUST_PROXY', antes.trust);
    volver('EXIGIR_PROXY', antes.exigir);
  });

  const pedir = async (cadena: string | null, url = '/api/no-existe') => {
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url,
      ...(cadena === null ? {} : { headers: { 'x-forwarded-for': cadena } }),
    });
    await app.close();
    return res;
  };

  it('por Cloudflare pasa; directo a la IP del VPS, 403', async () => {
    process.env.EXIGIR_PROXY = 'true';
    // Por un borde (v4 y v6): llega a la ruta, que no existe.
    expect((await pedir('9.9.9.9, 173.245.48.1')).statusCode).toBe(404);
    expect((await pedir('9.9.9.9, 2400:cb00::1')).statusCode).toBe(404);
    // Directo: kamal-proxy anade la IP de quien llama.
    const directo = await pedir('9.9.9.9');
    expect(directo.statusCode).toBe(403);
    expect(directo.json()).toEqual({ error: expect.stringContaining('camorra') });
    // Directo, inventandose un borde delante: el ultimo salto sigue siendo el suyo.
    expect((await pedir('173.245.48.1, 9.9.9.9')).statusCode).toBe(403);
    // Sin cabecera ninguna (alguien dentro de la red de Docker que no es kamal-proxy).
    expect((await pedir(null)).statusCode).toBe(403);
  });

  it('el healthcheck de kamal-proxy llega sin pasar por Cloudflare y responde', async () => {
    process.env.EXIGIR_PROXY = 'true';
    expect((await pedir(null, '/api/health')).statusCode).toBe(200);
  });

  it('sin EXIGIR_PROXY no se cierra nada (desarrollo, e2e)', async () => {
    delete process.env.EXIGIR_PROXY;
    expect((await pedir('9.9.9.9')).statusCode).toBe(404);
  });
});
