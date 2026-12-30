/**
 * Cuentas opcionales (PLAN.md §4). Una cuenta es un guardian con correo y
 * contrasena; cada dispositivo donde se entra es una Session suya.
 *
 * Esto es identidad, no reglas de juego: por eso vive en el servidor.
 */
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  loginBody,
  loginLinkBody,
  passwordBody,
  registerBody,
  useLoginLinkBody,
} from '@camorra/shared';
import { bruteInclude, gameDay, prisma } from './db.js';
import { perfilMio } from './podios.js';
import {
  currentKeeperId,
  sessionOf,
  endSession,
  hashToken,
  newToken,
  requireKeeperId,
  startSession,
} from './keeper.js';
import { fundirLogros, registrarLogros } from './logros.js';
import type { Mailer, TipoCorreo } from './mail.js';
import { soltarReclutasPropios } from './reclutas.js';
import { bloqueado, olvidarFallos, registrarFallo } from './intentos.js';
import { hashPassword, necesitaRehash, verifyPassword } from './password.js';
import { HttpError } from './routes.js';
import { diasDe, SIN_DIAS } from './diasSeguidos.js';

export const LOGIN_LINK_TTL_MS = 30 * 60 * 1000;

/**
 * Abrir el enlace de confirmacion: ahora si, el guardian que pidio la cuenta pasa
 * a tenerla. Quien llegue tarde (el correo ya tiene cuenta, o ese guardian ya es
 * otra cuenta) no se queda con nada.
 */
async function confirmarCuenta(link: {
  keeperId: string;
  email: string | null;
  passwordHash: string | null;
}): Promise<void> {
  const { email, passwordHash } = link;
  if (email === null || passwordHash === null) throw new HttpError(404, 'Ese enlace no vale');
  const yaTiene = await prisma.keeper.findUnique({ where: { email } });
  if (yaTiene !== null) throw new HttpError(409, 'Ese correo ya tiene cuenta. Entra con él.');
  const keeper = await prisma.keeper.findUnique({ where: { id: link.keeperId } });
  if (keeper === null) throw new HttpError(404, 'Ese enlace no vale');
  if (keeper.email !== null) throw new HttpError(409, 'Ese navegador ya tiene otra cuenta');
  try {
    await prisma.$transaction([
      prisma.keeper.update({ where: { id: keeper.id }, data: { email, passwordHash } }),
      // Otras peticiones de cuenta con este correo, de quien fuera, ya no valen.
      prisma.loginLink.updateMany({
        where: { email, purpose: 'verify', usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'Ese correo ya tiene cuenta. Entra con él.');
    }
    throw error;
  }
}
/** Enlaces vivos (sin usar ni caducar) por direccion; ademas, como mucho uno por minuto. */
const LINKS_VIVOS = 5;

/** Lo que devuelve /me: los peleones del guardian y su cuenta, si la tiene. */
/** Tras entrar con un enlace, cuanto tiempo se puede cambiar la clave sin la actual. */
export const CAMBIO_SIN_CLAVE_MS = 15 * 60 * 1000;

const cambiarSinClave = (session: { porEnlace: boolean; createdAt: Date } | null): boolean =>
  session !== null &&
  session.porEnlace &&
  session.createdAt.getTime() > Date.now() - CAMBIO_SIN_CLAVE_MS;

async function meDe(
  keeperId: string | null,
  session: { porEnlace: boolean; createdAt: Date } | null = null,
) {
  if (keeperId === null) return { brutes: [], account: null, dias: SIN_DIAS };
  const keeper = await prisma.keeper.findUnique({
    where: { id: keeperId },
    include: { brutes: { include: bruteInclude, orderBy: { createdAt: 'asc' } } },
  });
  if (keeper === null) return { brutes: [], account: null, dias: SIN_DIAS };
  return {
    brutes: await Promise.all(keeper.brutes.map(perfilMio)),
    account:
      keeper.email === null
        ? null
        : { email: keeper.email, cambiarSinClave: cambiarSinClave(session) },
    dias: diasDe(keeper),
  };
}

/** /me de quien hace la peticion. Lo usa tambien web.ts para mandarlo dentro del HTML. */
export async function meDeLaPeticion(request: FastifyRequest) {
  const session = await sessionOf(request);
  return meDe(session?.keeperId ?? null, session);
}

/**
 * Este navegador pasa a ser de la cuenta `keeperId`. Si era de un guardian
 * anonimo, sus peleones se van con la cuenta y el guardian desaparece; si era de
 * otra cuenta, esa cuenta se queda con lo suyo y aqui solo se cambia de sesion.
 */
async function entrar(
  request: FastifyRequest,
  reply: FastifyReply,
  keeperId: string,
  { porEnlace = false, adoptar = false }: { porEnlace?: boolean; adoptar?: boolean } = {},
) {
  const anterior = await currentKeeperId(request);
  // Sin adoptar, el guardian anonimo se queda como esta: sus peleones vuelven con
  // su enlace de recuperacion.
  if (adoptar && anterior !== null && anterior !== keeperId) {
    const nuevos = await prisma.$transaction(async (tx) => {
      // Bloqueado hasta terminar: dos entradas a la vez no adoptan dos veces, y
      // crear un peleon en ese guardian espera en vez de quedarse sin dueno.
      const [previo] = await tx.$queryRaw<{ email: string | null }[]>`
        SELECT "email" FROM "Keeper" WHERE "id" = ${anterior} FOR UPDATE`;
      if (previo === undefined || previo.email !== null) return [];
      // Los peleones que se tocan, bloqueados por id como hace una pelea: si no, una
      // pelea entre un peleon de cada guardian puede interbloquearse con esto.
      await tx.$queryRaw`
        SELECT "id" FROM "Brute" WHERE "keeperId" IN (${anterior}, ${keeperId})
        ORDER BY "id" FOR UPDATE`;
      await tx.brute.updateMany({ where: { keeperId: anterior }, data: { keeperId } });
      await soltarReclutasPropios(tx, keeperId);
      // Se lleva por delante su sesion (en cascada).
      await tx.keeper.deleteMany({ where: { id: anterior } });
      return fundirLogros(tx, anterior, keeperId, gameDay());
    });
    registrarLogros(nuevos);
  }
  await endSession(request, reply);
  return meDe(keeperId, await startSession(reply, keeperId, porEnlace));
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
  app.get('/api/me', meDeLaPeticion);

  /**
   * Crea el enlace y lo manda, sin esperar al envio: tardar mas (o fallar) solo
   * cuando la cuenta existe diria quien tiene cuenta. Como mucho uno por minuto y
   * LINKS_VIVOS a la vez a cada direccion, la pida quien la pida: repartir
   * peticiones entre IPs no llena el buzon de nadie ni se come el cupo de envios.
   */
  async function enviarEnlace(
    request: FastifyRequest,
    enviar: Mailer,
    datos: {
      email: string;
      keeperId: string;
      tipo: TipoCorreo;
      passwordHash?: string;
    },
  ): Promise<void> {
    const base = baseUrl(request);
    const ahora = Date.now();
    // Cuenta los vivos (sin usar ni caducar), no los de la ultima hora: quien pide
    // enlaces a nombre de otro solo consigue que a su buzon lleguen enlaces que
    // valen, y en cuanto caducan se pueden pedir mas. Con un tope por hora, se
    // quedaria sin poder entrar media hora de cada hora.
    const vivos = await prisma.loginLink.findMany({
      where: { email: datos.email, usedAt: null, expiresAt: { gt: new Date(ahora) } },
      select: { createdAt: true },
    });
    const ultimoMinuto = vivos.some((l) => l.createdAt.getTime() > ahora - 60 * 1000);
    if (ultimoMinuto || vivos.length >= LINKS_VIVOS) return;

    const token = newToken();
    await prisma.loginLink.create({
      data: {
        tokenHash: hashToken(token),
        keeperId: datos.keeperId,
        email: datos.email,
        purpose: datos.tipo === 'confirmar' ? 'verify' : 'login',
        passwordHash: datos.passwordHash ?? null,
        expiresAt: new Date(ahora + LOGIN_LINK_TTL_MS),
      },
    });
    enviar(datos.email, new URL(`/entrar/${token}`, base).toString(), datos.tipo).catch(
      (error: unknown) => {
        request.log.error({ err: error }, 'No se ha podido enviar el correo');
      },
    );
  }

  /**
   * La cuenta no existe hasta que se abre el enlace que llega a ese correo: si no,
   * cualquiera podria crearla con el correo de otro y quedarse con lo que el dueno
   * metiera despues. Responde igual exista o no ya una cuenta con ese correo; si
   * existe, a su dueno le llega un enlace para entrar.
   */
  app.post('/api/account/register', limit, async (request, reply) => {
    const { email, password } = registerBody.parse(request.body);
    if (mailer === null) throw new HttpError(503, 'Ahora mismo no podemos enviar correos');
    const keeperId = await requireKeeperId(request, reply);
    const keeper = await prisma.keeper.findUniqueOrThrow({ where: { id: keeperId } });
    if (keeper.email !== null) throw new HttpError(409, 'Ya has entrado con una cuenta');

    const existente = await prisma.keeper.findUnique({ where: { email } });
    if (existente !== null) {
      await enviarEnlace(request, mailer, {
        email,
        keeperId: existente.id,
        tipo: 'ya-tienes-cuenta',
      });
    } else {
      await enviarEnlace(request, mailer, {
        email,
        keeperId,
        tipo: 'confirmar',
        passwordHash: await hashPassword(password),
      });
    }
    return reply.code(202).send({ ok: true as const });
  });

  app.post('/api/account/login', limit, async (request, reply) => {
    const { email, password, adoptar } = loginBody.parse(request.body);
    if (bloqueado(email)) {
      throw new HttpError(
        429,
        'Demasiados intentos con este correo. Espera 15 minutos o entra con un enlace.',
      );
    }
    const keeper = await prisma.keeper.findUnique({ where: { email } });
    const ok = await verifyPassword(password, keeper?.passwordHash ?? (await relleno()));
    if (keeper === null || keeper.passwordHash === null || !ok) {
      registrarFallo(email);
      throw new HttpError(401, 'Correo o contraseña incorrectos');
    }
    olvidarFallos(email);
    if (necesitaRehash(keeper.passwordHash)) {
      await prisma.keeper.update({
        where: { id: keeper.id },
        data: { passwordHash: await hashPassword(password) },
      });
    }
    return entrar(request, reply, keeper.id, { adoptar });
  });

  app.post('/api/account/link', limit, async (request) => {
    const { email } = loginLinkBody.parse(request.body);
    if (mailer === null) throw new HttpError(503, 'Ahora mismo no podemos enviar correos');
    // Exista o no la cuenta, la respuesta es la misma.
    const keeper = await prisma.keeper.findUnique({ where: { email } });
    if (keeper !== null) {
      await enviarEnlace(request, mailer, { email, keeperId: keeper.id, tipo: 'acceso' });
    }
    return { ok: true as const };
  });

  app.get('/api/account/link/:token', async (request) => {
    const actual = await currentKeeperId(request);
    const { token } = z.object({ token: z.string().min(1) }).parse(request.params);
    const link = await prisma.loginLink.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { keeper: { select: { email: true } } },
    });
    if (link === null) throw new HttpError(404, 'Ese enlace no vale');
    if (link.usedAt !== null || link.expiresAt <= new Date()) {
      throw new HttpError(410, 'Ese enlace ha caducado o ya se usó. Pide otro.');
    }
    const crea = link.purpose === 'verify';
    const email = crea ? link.email : link.keeper.email;
    if (email === null) throw new HttpError(404, 'Ese enlace no vale');
    // Tuyo: el guardian de este navegador ya es el del enlace, no hay nada que adoptar.
    return { email, crea, tuyo: actual === link.keeperId };
  });

  app.post('/api/account/link/use', async (request, reply) => {
    const { token, adoptar } = useLoginLinkBody.parse(request.body);
    const link = await prisma.loginLink.findUnique({ where: { tokenHash: hashToken(token) } });
    if (link === null) throw new HttpError(404, 'Ese enlace no vale');

    // Condicionado: con dos pestanas a la vez, solo una lo gasta.
    const { count } = await prisma.loginLink.updateMany({
      where: { id: link.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) throw new HttpError(410, 'Ese enlace ha caducado o ya se usó. Pide otro.');
    if (link.purpose === 'verify') await confirmarCuenta(link);
    return entrar(request, reply, link.keeperId, { porEnlace: true, adoptar });
  });

  app.post('/api/account/password', async (request) => {
    const { password, actual } = passwordBody.parse(request.body);
    const session = await sessionOf(request);
    const keeper =
      session === null ? null : await prisma.keeper.findUnique({ where: { id: session.keeperId } });
    if (keeper === null || keeper.email === null) {
      throw new HttpError(401, 'Entra en tu cuenta primero');
    }
    // Con la sesion abierta en un ordenador ajeno no basta para quedarse la cuenta.
    // Recien entrado con un enlace del correo no se pide: asi se recupera una
    // clave olvidada.
    if (actual === undefined || actual === '') {
      if (!cambiarSinClave(session)) throw new HttpError(400, 'Escribe tu contraseña actual');
    } else {
      if (bloqueado(keeper.email)) {
        throw new HttpError(429, 'Demasiados intentos. Espera 15 minutos o entra con un enlace.');
      }
      if (!(await verifyPassword(actual, keeper.passwordHash ?? (await relleno())))) {
        registrarFallo(keeper.email);
        throw new HttpError(401, 'La contraseña actual no es esa');
      }
    }

    const sessionId = session?.id;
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
