import { z } from 'zod';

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
  endpoint: z.url().max(1000).refine(esServicioPush, 'No es un servicio push conocido'),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});
export type PushSubscriptionBody = z.infer<typeof pushSubscriptionBody>;

export const pushBajaBody = z.object({ endpoint: z.string().max(1000) });

/** Clave publica VAPID. Nula: el servidor no tiene avisos push. */
export const pushClaveResponse = z.object({ clave: z.string().nullable() });
