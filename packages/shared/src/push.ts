import { z } from 'zod/mini';

/**
 * Servicios push de los navegadores: Chrome/Android/Opera (FCM), Firefox, Safari y Edge.
 * Solo a estos manda el servidor; cualquier otro host seria mandar peticiones a donde
 * diga un jugador.
 */
const SERVICIOS_PUSH = [
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

const esServicioPush = (endpoint: string): boolean => {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && SERVICIOS_PUSH.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
};

/** Alta de un navegador en los avisos push: la forma de `PushSubscription.toJSON()`. */
export const pushSubscriptionBody = z.object({
  endpoint: z
    .url()
    .check(z.maxLength(1000), z.refine(esServicioPush, 'No es un servicio push conocido')),
  keys: z.object({
    p256dh: z.string().check(z.minLength(1), z.maxLength(200)),
    auth: z.string().check(z.minLength(1), z.maxLength(100)),
  }),
});
export type PushSubscriptionBody = z.infer<typeof pushSubscriptionBody>;

export const pushBajaBody = z.object({ endpoint: z.string().check(z.maxLength(1000)) });

/** Clave publica VAPID. Nula: el servidor no tiene avisos push. */
export const pushClaveResponse = z.object({ clave: z.nullable(z.string()) });
