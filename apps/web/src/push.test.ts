import { describe, expect, it, vi } from 'vitest';
import {
  activarPush,
  estadoPush,
  resincronizarPush,
  soportePush,
  type EntornoPush,
} from './push.js';

const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';

function entorno({
  ua = CHROME,
  push = true,
  permiso = 'default' as NotificationPermission,
  respuesta = 'granted' as NotificationPermission,
  suscrito = false,
  standalone = false,
} = {}) {
  const sub = {
    endpoint: 'https://push.example.com/1',
    toJSON: () => ({ endpoint: 'https://push.example.com/1', keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(async () => true),
  };
  const pushManager = {
    getSubscription: vi.fn(async () => (suscrito ? sub : null)),
    subscribe: vi.fn(async () => sub),
  };
  const api = {
    clavePush: vi.fn(async () => ({ clave: 'BAAA' })),
    suscribirPush: vi.fn(async () => ({ ok: true as const })),
    bajaPush: vi.fn(async () => ({ ok: true as const })),
  };
  const notificacion = {
    permission: permiso,
    requestPermission: vi.fn(async () => {
      notificacion.permission = respuesta;
      return respuesta;
    }),
  };
  const e: EntornoPush = {
    ventana: push ? { PushManager: {}, Notification: notificacion } : {},
    navegador: {
      userAgent: ua,
      standalone,
      serviceWorker: {
        register: vi.fn(async () => ({ pushManager })),
        getRegistration: vi.fn(async () => ({ pushManager })),
      },
    },
    api,
  };
  return { e, api, pushManager, sub, notificacion };
}

describe('soportePush', () => {
  it('sin PushManager no hay avisos', () => {
    expect(soportePush(entorno({ push: false }).e)).toBe('sin-soporte');
  });

  it('en iPhone sin instalar hay que anadirla a la pantalla de inicio', () => {
    expect(soportePush(entorno({ ua: IPHONE, push: false }).e)).toBe('instalar');
    expect(soportePush(entorno({ ua: IPHONE, standalone: true }).e)).toBe('ok');
  });

  it('Chrome con PushManager sirve', () => {
    expect(soportePush(entorno().e)).toBe('ok');
  });
});

describe('estadoPush', () => {
  it('sin clave en el servidor no se ofrece', async () => {
    const { e, api } = entorno();
    api.clavePush.mockResolvedValueOnce({ clave: null } as never);
    expect(await estadoPush(e)).toBe('sin-soporte');
  });

  it('activo solo con permiso y suscripcion', async () => {
    expect(await estadoPush(entorno({ permiso: 'granted', suscrito: true }).e)).toBe('activo');
    expect(await estadoPush(entorno({ permiso: 'granted' }).e)).toBe('apagado');
    expect(await estadoPush(entorno({ permiso: 'denied' }).e)).toBe('denegado');
  });
});

describe('activarPush', () => {
  it('si el jugador deniega el permiso no se suscribe a medias', async () => {
    const { e, api, pushManager } = entorno({ respuesta: 'denied' });
    expect(await activarPush(e)).toBe('denegado');
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(api.suscribirPush).not.toHaveBeenCalled();
  });

  it('con permiso manda la suscripcion al servidor', async () => {
    const { e, api, pushManager, sub } = entorno();
    expect(await activarPush(e)).toBe('activo');
    expect(pushManager.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ userVisibleOnly: true }),
    );
    expect(api.suscribirPush).toHaveBeenCalledWith(sub.toJSON());
  });
});

describe('resincronizarPush', () => {
  it('sin permiso concedido no manda nada', async () => {
    const { e, api } = entorno({ permiso: 'default', suscrito: true });
    await resincronizarPush(e);
    expect(api.suscribirPush).not.toHaveBeenCalled();
  });

  it('con permiso y suscripcion la manda una sola vez por carga', async () => {
    const { e, api } = entorno({ permiso: 'granted', suscrito: true });
    await resincronizarPush(e);
    await resincronizarPush(e);
    expect(api.suscribirPush).toHaveBeenCalledTimes(1);
  });

  it('un fallo de red no sale de aqui', async () => {
    const { e, api } = entorno({ permiso: 'granted', suscrito: true });
    api.suscribirPush.mockRejectedValueOnce(new Error('sin red'));
    await expect(resincronizarPush(e)).resolves.toBeUndefined();
  });
});
