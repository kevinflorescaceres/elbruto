/**
 * Avisos push: «Tus peleas han vuelto». Las claves VAPID son secretas (la publica
 * tambien va como secreto por comodidad: viajan juntas). Sin ellas no hay avisos.
 */
import type { FastifyInstance } from 'fastify';
import {
  okResponse,
  pushBajaBody,
  pushClaveResponse,
  pushSubscriptionBody,
  type PushSubscriptionBody,
} from '@camorra/shared';
import { prisma } from './db.js';
import { currentKeeperId, requireKeeperId } from './keeper.js';

const clavePublica = (): string | null => process.env.VAPID_PUBLIC_KEY || null;
const hayPush = (): boolean => clavePublica() !== null && !!process.env.VAPID_PRIVATE_KEY;

export function registerPush(app: FastifyInstance): void {
  app.get('/api/push/clave', async () =>
    pushClaveResponse.parse({ clave: hayPush() ? clavePublica() : null }),
  );

  app.post('/api/push/suscripcion', async (request, reply) => {
    if (!hayPush()) return reply.code(404).send({ error: 'Sin avisos push' });
    const { endpoint, keys }: PushSubscriptionBody = pushSubscriptionBody.parse(request.body);
    const keeperId = await requireKeeperId(request, reply);
    const datos = { p256dh: keys.p256dh, auth: keys.auth, keeperId };
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...datos },
      update: datos,
    });
    return okResponse.parse({ ok: true });
  });

  app.post('/api/push/baja', async (request) => {
    const { endpoint } = pushBajaBody.parse(request.body);
    const keeperId = await currentKeeperId(request);
    if (keeperId !== null)
      await prisma.pushSubscription.deleteMany({ where: { endpoint, keeperId } });
    return okResponse.parse({ ok: true });
  });
}
