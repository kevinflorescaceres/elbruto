import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, AVISO_TIMEOUT_MS } from './api.js';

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
