/**
 * Avisos push de «tus peleas han vuelto», del lado del navegador. Todo pasa por
 * un `EntornoPush` para poder probarlo sin navegador; en la app es el real.
 */
import type { PushSubscriptionBody } from '@camorra/shared';
import { api } from './api.js';

/** `sin-servidor`: el servidor no tiene claves VAPID. No se ofrece ni se explica nada. */
export type EstadoPush =
  'sin-servidor' | 'sin-soporte' | 'instalar' | 'apagado' | 'denegado' | 'activo';

interface Suscripcion {
  endpoint: string;
  toJSON(): unknown;
  unsubscribe(): Promise<boolean>;
}
interface Registro {
  pushManager: {
    getSubscription(): Promise<Suscripcion | null>;
    subscribe(opciones: {
      userVisibleOnly: boolean;
      applicationServerKey: Uint8Array<ArrayBuffer>;
    }): Promise<Suscripcion>;
  };
}

export interface EntornoPush {
  ventana: {
    PushManager?: unknown;
    Notification?: {
      permission: NotificationPermission;
      requestPermission(): Promise<NotificationPermission>;
    };
  };
  navegador: {
    userAgent: string;
    standalone?: boolean;
    serviceWorker?: {
      register(url: string): Promise<Registro>;
      getRegistration(): Promise<Registro | undefined>;
      /** El registro con el worker ya activo: `subscribe` falla antes. */
      ready: Promise<Registro>;
    };
  };
  api: {
    clavePush(): Promise<{ clave: string | null }>;
    suscribirPush(sub: PushSubscriptionBody): Promise<unknown>;
    bajaPush(endpoint: string): Promise<unknown>;
  };
}

const real = (): EntornoPush => ({
  ventana: window as unknown as EntornoPush['ventana'],
  navegador: navigator as unknown as EntornoPush['navegador'],
  api,
});

/** En iOS solo hay push con la app instalada en la pantalla de inicio (16.4+). */
export function soportePush(e: EntornoPush = real()): 'sin-soporte' | 'instalar' | 'ok' {
  if (/iPhone|iPad|iPod/.test(e.navegador.userAgent) && e.navegador.standalone !== true) {
    return 'instalar';
  }
  if (!('PushManager' in e.ventana) || !e.ventana.Notification || !e.navegador.serviceWorker) {
    return 'sin-soporte';
  }
  return 'ok';
}

async function suscripcionActual(e: EntornoPush): Promise<Suscripcion | null> {
  const registro = await e.navegador.serviceWorker!.getRegistration();
  return (await registro?.pushManager.getSubscription()) ?? null;
}

export async function estadoPush(e: EntornoPush = real()): Promise<EstadoPush> {
  // Sin claves en el servidor no se ofrece nada, tampoco las explicaciones.
  if ((await e.api.clavePush()).clave === null) return 'sin-servidor';
  const soporte = soportePush(e);
  if (soporte !== 'ok') return soporte;

  const permiso = e.ventana.Notification!.permission;
  if (permiso === 'denied') return 'denegado';
  if (permiso !== 'granted') return 'apagado';
  return (await suscripcionActual(e)) === null ? 'apagado' : 'activo';
}

/** Por que no se puede activar, en una linea. Nulo: no hay nada que explicar. */
export function explicacionPush(estado: EstadoPush): string | null {
  switch (estado) {
    case 'sin-soporte':
      return 'Este navegador no admite avisos. Prueba con Chrome, Firefox o Edge.';
    case 'denegado':
      return 'Tu navegador tiene bloqueados los avisos de Camorra; puedes permitirlos en los ajustes del sitio.';
    case 'instalar':
      return 'En iPhone, añade Camorra a la pantalla de inicio para recibir avisos.';
    default:
      return null;
  }
}

/** Clave VAPID en base64url -> bytes, como la pide `subscribe`. */
function bytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

/** Tras un clic del jugador. El permiso se pide lo primero, mientras dura el gesto. */
export async function activarPush(e: EntornoPush = real()): Promise<EstadoPush> {
  if (soportePush(e) !== 'ok') return estadoPush(e);
  const permiso = await e.ventana.Notification!.requestPermission();
  if (permiso === 'denied') return 'denegado';
  if (permiso !== 'granted') return 'apagado';

  const { clave } = await e.api.clavePush();
  if (clave === null) return 'sin-servidor';
  await e.navegador.serviceWorker!.register('/sw.js');
  const registro = await e.navegador.serviceWorker!.ready;
  const sub = await registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes(clave),
  });
  await e.api.suscribirPush(sub.toJSON() as PushSubscriptionBody);
  return 'activo';
}

export async function desactivarPush(e: EntornoPush = real()): Promise<void> {
  const sub = await suscripcionActual(e);
  if (sub === null) return;
  await e.api.bajaPush(sub.endpoint);
  await sub.unsubscribe();
}

/** Entornos ya resincronizados: el real es uno solo, asi que es una vez por carga. */
const resincronizados = new WeakSet<EntornoPush>();
let entornoReal: EntornoPush | undefined;

/**
 * Vuelve a mandar la suscripcion de este navegador, en silencio: la liga al guardian
 * de ahora (entro en otra cuenta, adopto, cerro sesion) y la repone si el servidor
 * la borro. Sin permiso concedido no hace nada.
 */
export async function resincronizarPush(e?: EntornoPush): Promise<void> {
  const entorno = e ?? (entornoReal ??= real());
  if (resincronizados.has(entorno)) return;
  resincronizados.add(entorno);
  try {
    if (soportePush(entorno) !== 'ok') return;
    if (entorno.ventana.Notification!.permission !== 'granted') return;
    const sub = await suscripcionActual(entorno);
    if (sub !== null) await entorno.api.suscribirPush(sub.toJSON() as PushSubscriptionBody);
  } catch {
    // Sin red o sin avisos en el servidor: la proxima carga lo intenta otra vez.
  }
}
