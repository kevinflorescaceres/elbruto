/**
 * Cuentas opcionales (PLAN.md §4). Una cuenta es un guardian con correo y
 * contrasena; cada dispositivo donde se entra es una Session suya.
 *
 * Esto es identidad, no reglas de juego: por eso vive en el servidor.
 */
import { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  loginBody,
  loginLinkBody,
  passwordBody,
  registerBody,
  useLoginLinkBody,
} from '@camorra/shared';
import { prisma, rowToProfile } from './db.js';
import {
  currentKeeperId,
  currentSessionId,
  endSession,
  hashToken,
  newToken,
  requireKeeperId,
  startSession,
} from './keeper.js';
import type { Mailer } from './mail.js';
import { hashPassword, verifyPassword } from './password.js';
import { bruteInclude, HttpError } from './routes.js';

export const LOGIN_LINK_TTL_MS = 30 * 60 * 1000;
/** Enlaces por cuenta y hora; ademas, como mucho uno por minuto. */
const LINKS_PER_HOUR = 5;

/** Lo que devuelve /me: los peleones del guardian y su cuenta, si la tiene. */
async function meDe(keeperId: string | null) {
  if (keeperId === null) return { brutes: [], account: null };
  const keeper = await prisma.keeper.findUnique({
    where: { id: keeperId },
    include: { brutes: { include: bruteInclude, orderBy: { createdAt: 'asc' } } },
  });
  if (keeper === null) return { brutes: [], account: null };
  return {
    brutes: keeper.brutes.map((row) => rowToProfile(row)),
    account: keeper.email === null ? null : { email: keeper.email },
  };
}

/**
 * Este navegador pasa a ser de la cuenta `keeperId`. Si era de un guardian
 * anonimo, sus peleones se van con la cuenta y el guardian desaparece; si era de
 * otra cuenta, esa cuenta se queda con lo suyo y aqui solo se cambia de sesion.
 */
async function entrar(request: FastifyRequest, reply: FastifyReply, keeperId: string) {
  const anterior = await currentKeeperId(request);
  if (anterior !== null && anterior !== keeperId) {
    await prisma.$transaction(async (tx) => {
      // Bloqueado hasta terminar: dos entradas a la vez no adoptan dos veces, y
      // crear un peleon en ese guardian espera en vez de quedarse sin dueno.
      const [previo] = await tx.$queryRaw<{ email: string | null }[]>`
        SELECT "email" FROM "Keeper" WHERE "id" = ${anterior} FOR UPDATE`;
      if (previo === undefined || previo.email !== null) return;
      await tx.brute.updateMany({ where: { keeperId: anterior }, data: { keeperId } });
      // Se lleva por delante su sesion (en cascada).
      await tx.keeper.deleteMany({ where: { id: anterior } });
    });
  }
  await endSession(request, reply);
  await startSession(reply, keeperId);
  return meDe(keeperId);
}

/**
 * Para no delatar por el tiempo de respuesta si un correo tiene cuenta: sin
 * cuenta se verifica igual, contra un hash que nunca coincide.
 */
let hashDeRelleno: Promise<string> | undefined;
const relleno = (): Promise<string> => (hashDeRelleno ??= hashPassword(newToken()));

/**
 * El enlace sale de PUBLIC_URL, nunca de la cabecera Host: si no, quien pidiera
 * un enlace para otro con un Host falso recibiria el token en su dominio.
 */
function baseUrl(request: FastifyRequest): string {
  const base = process.env.PUBLIC_URL;
  if (base !== undefined && base !== '') return base;
  if (process.env.NODE_ENV === 'production') {
    throw new HttpError(503, 'Ahora mismo no podemos enviar correos');
  }
  return `${request.protocol}://${request.host}`;
}

export function registerAccountRoutes(
  app: FastifyInstance,
  { authLimit, mailer }: { authLimit: number; mailer: Mailer | null },
): void {
  const limit = { config: { rateLimit: { max: authLimit, timeWindow: '1 hour' } } };

  /**
   * NO crea guardian: crear identidad como efecto de una lectura es una carrera
   * (React monta dos veces y salen dos GET sin cookie a la vez). La identidad se
   * crea en la primera ESCRITURA, que es cuando hace falta.
   */
  app.get('/api/me', async (request) => meDe(await currentKeeperId(request)));

  app.post('/api/account/register', limit, async (request, reply) => {
    const { email, password } = registerBody.parse(request.body);
    const keeperId = await requireKeeperId(request, reply);
    const keeper = await prisma.keeper.findUniqueOrThrow({ where: { id: keeperId } });
    if (keeper.email !== null) throw new HttpError(409, 'Ya has entrado con una cuenta');

    try {
      await prisma.keeper.update({
        where: { id: keeperId },
        data: { email, passwordHash: await hashPassword(password) },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new HttpError(409, 'Ese correo ya tiene cuenta. Entra con él.');
      }
      throw error;
    }
    // Token nuevo al pasar a cuenta: una cookie puesta por otro (otro subdominio del
    // mismo dominio, por ejemplo) no debe quedarse compartiendo la cuenta.
    await endSession(request, reply);
    await startSession(reply, keeperId);
    return reply.code(201).send(await meDe(keeperId));
  });

  app.post('/api/account/login', limit, async (request, reply) => {
    const { email, password } = loginBody.parse(request.body);
    const keeper = await prisma.keeper.findUnique({ where: { email } });
    const ok = await verifyPassword(password, keeper?.passwordHash ?? (await relleno()));
    if (keeper === null || !ok) throw new HttpError(401, 'Correo o contraseña incorrectos');
    return entrar(request, reply, keeper.id);
  });

  app.post('/api/account/link', limit, async (request) => {
    const { email } = loginLinkBody.parse(request.body);
    if (mailer === null) throw new HttpError(503, 'Ahora mismo no podemos enviar correos');
    const base = baseUrl(request);

    // Exista o no la cuenta, la respuesta es la misma.
    const keeper = await prisma.keeper.findUnique({ where: { email } });
    if (keeper === null) return { ok: true as const };

    // Por correo, no solo por IP: que repartir peticiones entre IPs no llene el
    // buzon de nadie ni se coma el cupo de envios.
    const ahora = Date.now();
    const recientes = await prisma.loginLink.findMany({
      where: { keeperId: keeper.id, createdAt: { gt: new Date(ahora - 60 * 60 * 1000) } },
      select: { createdAt: true },
    });
    const ultimoMinuto = recientes.some((l) => l.createdAt.getTime() > ahora - 60 * 1000);
    if (ultimoMinuto || recientes.length >= LINKS_PER_HOUR) return { ok: true as const };

    const token = newToken();
    await prisma.loginLink.create({
      data: {
        tokenHash: hashToken(token),
        keeperId: keeper.id,
        expiresAt: new Date(Date.now() + LOGIN_LINK_TTL_MS),
      },
    });
    // Sin esperar al envio: tardar mas cuando la cuenta existe (o fallar solo
    // entonces) diria quien tiene cuenta.
    mailer(email, new URL(`/entrar/${token}`, base).toString()).catch((error: unknown) => {
      request.log.error({ err: error }, 'No se ha podido enviar el enlace de acceso');
    });
    return { ok: true as const };
  });

  app.post('/api/account/link/use', async (request, reply) => {
    const { token } = useLoginLinkBody.parse(request.body);
    const link = await prisma.loginLink.findUnique({ where: { tokenHash: hashToken(token) } });
    if (link === null) throw new HttpError(404, 'Ese enlace no vale');

    // Condicionado: con dos pestanas a la vez, solo una lo gasta.
    const { count } = await prisma.loginLink.updateMany({
      where: { id: link.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) throw new HttpError(410, 'Ese enlace ha caducado o ya se usó. Pide otro.');
    return entrar(request, reply, link.keeperId);
  });

  app.post('/api/account/password', async (request) => {
    const { password } = passwordBody.parse(request.body);
    const keeperId = await currentKeeperId(request);
    const keeper =
      keeperId === null ? null : await prisma.keeper.findUnique({ where: { id: keeperId } });
    if (keeper === null || keeper.email === null) {
      throw new HttpError(401, 'Entra en tu cuenta primero');
    }

    const sessionId = await currentSessionId(request);
    await prisma.$transaction([
      prisma.keeper.update({
        where: { id: keeper.id },
        data: { passwordHash: await hashPassword(password) },
      }),
      // Un enlace pedido antes del cambio ya no vale.
      prisma.loginLink.updateMany({
        where: { keeperId: keeper.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      // Quien tuviera la clave vieja abierta en otro sitio, fuera.
      prisma.session.deleteMany({
        where: { keeperId: keeper.id, id: { not: sessionId ?? '' } },
      }),
    ]);
    return { ok: true as const };
  });

  app.post('/api/account/logout', async (request, reply) => {
    // Sin cuenta no hay de que salir: borrar la sesion dejaria sus peleones sin dueno.
    const keeperId = await currentKeeperId(request);
    const keeper =
      keeperId === null ? null : await prisma.keeper.findUnique({ where: { id: keeperId } });
    if (keeper !== null && keeper.email === null) return { ok: true as const };
    await endSession(request, reply);
    return { ok: true as const };
  });
}
