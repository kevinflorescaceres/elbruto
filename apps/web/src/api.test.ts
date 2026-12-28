import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, AVISO_TIMEOUT_MS, datosDelHtml } from './api.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('el aviso de peleas se rinde si la red no contesta', async () => {
    // Un fetch que solo acaba cuando lo abortan, como una red colgada.
    const fetch = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    vi.stubGlobal('fetch', fetch);
    vi.useFakeTimers();
    try {
      const aviso = api.avisoPeleas();
      const fallo = expect(aviso).rejects.toThrow();
      await vi.advanceTimersByTimeAsync(AVISO_TIMEOUT_MS + 1);
      await fallo;
    } finally {
      vi.useRealTimers();
    }
  });

  it('el resto de llamadas no lleva tope', async () => {
    const fetch = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response('{"ok":true}', { status: 200 })),
    );
    vi.stubGlobal('fetch', fetch);
    await api.marcarPeleasVistas(new Date(0).toISOString());
    expect(fetch.mock.calls[0]?.[1]).not.toHaveProperty('signal');
  });
});

describe('datosDelHtml', () => {
  const me = { brutes: [], account: null, dias: { seguidos: 0, mejor: 0, jugoHoy: false } };
  const con = (textContent: string) => {
    const remove = vi.fn();
    vi.stubGlobal('document', { getElementById: () => ({ textContent, remove }) });
    return remove;
  };

  it('saca quien eres, y se lee una sola vez', () => {
    const remove = con(JSON.stringify({ me }));
    expect(datosDelHtml().map(([clave]) => clave)).toEqual([['me']]);
    expect(remove).toHaveBeenCalledOnce();
  });

  it('una pelea que no encaja no sale, y no se lleva por delante lo demas', () => {
    con(JSON.stringify({ me, pelea: { tipo: 'fight', id: 'x', datos: { log: 'roto' } } }));
    expect(datosDelHtml().map(([clave]) => clave)).toEqual([['me']]);
  });

  it('de la ficha sale cada parte por su lado: las peleas, como primera tanda', () => {
    const fights = { fights: [], nextCursor: null };
    con(JSON.stringify({ me, ficha: { slug: 'el-tila', brute: { name: 'roto' }, fights } }));
    expect(datosDelHtml()).toEqual([
      [['me'], me],
      [['fights', 'el-tila'], { pages: [fights], pageParams: [undefined] }],
    ]);
  });

  it('sin bloque o con uno roto, la web lo pide todo como siempre', () => {
    con('{');
    expect(datosDelHtml()).toEqual([]);
    vi.stubGlobal('document', { getElementById: () => null });
    expect(datosDelHtml()).toEqual([]);
  });
});
