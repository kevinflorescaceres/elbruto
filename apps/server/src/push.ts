/**
 * Avisos push: «Tus peleas han vuelto» y las rondas del torneo (relojTorneo.ts). Las claves
 * VAPID son secretas (la publica tambien va como secreto por comodidad: viajan juntas).
 * Sin ellas no hay avisos.
 */
import type { PushSubscription } from '@prisma/client';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { sendNotification, setVapidDetails } from 'web-push';
import {
  okResponse,
  pushBajaBody,
  pushClaveResponse,
  pushSubscriptionBody,
  type PushSubscriptionBody,
} from '@camorra/shared';
import { gameDay, nextReset, prisma } from './db.js';
import { requireKeeperId } from './keeper.js';

/** Dispositivos por guardian. Cada uno es un navegador; mas de 10 no es jugar. */
export const MAX_POR_GUARDIAN = 10;
/** Envios a la vez: el servicio push de cada navegador, no el nuestro, marca el ritmo. */
const LOTE = 20;
/** Un servicio push que no contesta no puede parar el resto del envio. */
const ESPERA_MAX_MS = 10_000;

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
    // Tope por guardian: sobran las mas viejas.
    const sobran = await prisma.pushSubscription.findMany({
      where: { keeperId },
      orderBy: { createdAt: 'desc' },
      skip: MAX_POR_GUARDIAN,
      select: { id: true },
    });
    if (sobran.length > 0) {
      await prisma.pushSubscription.deleteMany({ where: { id: { in: sobran.map((s) => s.id) } } });
    }
    return okResponse.parse({ ok: true });
  });

  // Por endpoint, sea de quien sea: solo lo conoce el navegador que se suscribio, y
  // tras cerrar sesion ese navegador ya no es del guardian que lo dio de alta.
  app.post('/api/push/baja', async (request) => {
    const { endpoint } = pushBajaBody.parse(request.body);
    await prisma.pushSubscription.deleteMany({ where: { endpoint } });
    return okResponse.parse({ ok: true });
  });
}

const HORA_MS = 60 * 60 * 1000;

/** El dia de juego que acaba de terminar, aunque el temporizador se adelante o se retrase un poco. */
export const diaTerminado = (ahora: Date): string => gameDay(new Date(ahora.getTime() - HORA_MS));

export type EnviarPush = (
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
) => Promise<void>;

const PAYLOAD = JSON.stringify({
  titulo: 'Tus peleas han vuelto',
  cuerpo: 'Tus peleones tienen sus peleas del día listas',
  url: '/',
});

const caducada = (error: unknown): boolean => {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return status === 404 || status === 410;
};

/** Por lotes. Las suscripciones caducadas (404/410) se borran; otros fallos, al log. */
export async function enviarAvisos(
  envios: { sub: PushSubscription; payload: string }[],
  enviar: EnviarPush,
  log?: FastifyBaseLogger,
  esperaMaxMs = ESPERA_MAX_MS,
): Promise<{ enviados: number; borrados: number }> {
  const conTope = (envio: Promise<void>): Promise<void> => {
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const tope = new Promise<never>((_, rechazar) => {
      reloj = setTimeout(() => rechazar(new Error('Sin respuesta del servicio push')), esperaMaxMs);
    });
    return Promise.race([envio, tope]).finally(() => clearTimeout(reloj));
  };
  const resultados: PromiseSettledResult<void>[] = [];
  for (let i = 0; i < envios.length; i += LOTE) {
    const lote = envios.slice(i, i + LOTE);
    resultados.push(
      ...(await Promise.allSettled(
        lote.map(({ sub: { endpoint, p256dh, auth }, payload }) =>
          conTope(enviar({ endpoint, keys: { p256dh, auth } }, payload)),
        ),
      )),
    );
  }

  const borrar: string[] = [];
  let enviados = 0;
  resultados.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      enviados += 1;
      return;
    }
    if (caducada(r.reason)) {
      borrar.push(envios[i]!.sub.id);
      return;
    }
    // Sin el endpoint: identifica al dispositivo.
    const razon = r.reason as { statusCode?: unknown; code?: unknown; message?: unknown } | null;
    log?.warn(
      { status: razon?.statusCode, code: razon?.code, motivo: razon?.message },
      'Aviso push fallido',
    );
  });
  if (borrar.length > 0)
    await prisma.pushSubscription.deleteMany({ where: { id: { in: borrar } } });
  return { enviados, borrados: borrar.length };
}

/**
 * Un aviso por suscripcion de cada guardian con algun peleon que peleo el dia que
 * acaba de terminar.
 */
export async function avisarPeleasDeVuelta(
  ahora: Date,
  enviar: EnviarPush,
  log?: FastifyBaseLogger,
  esperaMaxMs = ESPERA_MAX_MS,
): Promise<{ enviados: number; borrados: number }> {
  const dia = diaTerminado(ahora);
  const subs = await prisma.pushSubscription.findMany({
    where: { keeper: { brutes: { some: { lastFightDay: dia } } } },
  });
  const envios = subs.map((sub) => ({ sub, payload: PAYLOAD }));
  return enviarAvisos(envios, enviar, log, esperaMaxMs);
}

let clavesFijadas = false;

/**
 * Quien envia de verdad, o nulo sin claves VAPID. `ttlSegundos`: cuanto espera el aviso a un
 * dispositivo apagado; de serie, 6 horas: un «han vuelto» del dia anterior ya no sirve.
 */
export function prepararPush(ttlSegundos = 6 * 60 * 60): EnviarPush | null {
  if (!hayPush()) return null;
  if (!clavesFijadas) {
    setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:camorra@florescaceres.cl',
      clavePublica()!,
      process.env.VAPID_PRIVATE_KEY!,
    );
    clavesFijadas = true;
  }
  return async (sub, payload) => {
    await sendNotification(sub, payload, { timeout: ESPERA_MAX_MS, TTL: ttlSegundos });
  };
}

/**
 * Programa el aviso para cada medianoche del juego. Vive en memoria del proceso:
 * si un despliegue cae justo a medianoche, el aviso de ese dia se pierde.
 */
export function programarAvisoPeleas(log: FastifyBaseLogger): void {
  const enviar = prepararPush();
  if (enviar === null) return;

  const programar = (desde: Date): void => {
    const espera = Math.max(0, nextReset(desde).getTime() - Date.now());
    setTimeout(() => {
      // La siguiente antes de enviar: si este envio se atasca, la de manana sigue en pie.
      // Un minuto por delante: si el temporizador se adelanto, no vuelve a esta medianoche.
      programar(new Date(Date.now() + 60_000));
      avisarPeleasDeVuelta(new Date(), enviar, log)
        .then((r) => log.info(r, 'Aviso de peleas enviado'))
        .catch((error: unknown) => log.error({ err: error }, 'Aviso de peleas fallido'));
    }, espera).unref();
  };
  programar(new Date());
}
