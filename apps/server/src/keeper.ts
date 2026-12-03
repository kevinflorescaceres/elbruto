/**
 * Identidad (PLAN.md §4). El navegador guarda un token en una cookie httpOnly; en
 * la BD solo vive su SHA-256, en una Session. Un guardian puede tener varias: es
 * una cuenta abierta en varios dispositivos.
 */
import { createHash, randomBytes } from 'node:crypto';
// Necesario para que request.cookies y reply.setCookie existan en los tipos.
import '@fastify/cookie';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from './db.js';

/**
 * En produccion, con prefijo __Host-: el navegador solo la acepta con Secure,
 * Path=/ y sin Domain, asi que ningun subdominio hermano de florescaceres.cl
 * puede plantar una propia que tape la nuestra (cookie tossing). En desarrollo va
 * por http y el prefijo no se puede usar.
 */
const COOKIE_VIEJA = 'camorra';
const enProduccion = (): boolean => process.env.NODE_ENV === 'production';
export const cookieName = (): string => (enProduccion() ? '__Host-camorra' : COOKIE_VIEJA);

export const newToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const MAX_AGE_S = 60 * 60 * 24 * 365;
const cookieOptions = () =>
  ({
    httpOnly: true,
    sameSite: 'lax',
    secure: enProduccion(),
    path: '/',
    maxAge: MAX_AGE_S,
  }) as const;

/**
 * Las cookies puestas antes del prefijo se llaman `camorra`: valen, y en la primera
 * peticion pasan a llamarse `__Host-camorra` con el mismo token.
 */
export function migrarCookieVieja(request: FastifyRequest, reply: FastifyReply): void {
  const nombre = cookieName();
  if (nombre === COOKIE_VIEJA) return;
  const vieja = request.cookies[COOKIE_VIEJA];
  if (vieja === undefined) return;
  reply.clearCookie(COOKIE_VIEJA, { path: '/' });
  if (request.cookies[nombre] !== undefined) return;
  request.cookies[nombre] = vieja;
  reply.setCookie(nombre, vieja, cookieOptions());
}

/** Sesion de la cookie, si existe. */
export async function sessionOf(request: FastifyRequest) {
  const token = request.cookies[cookieName()];
  if (token === undefined) return null;
  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({ where: { tokenHash } });
  if (session !== null) return session;

  // Cookie de un guardian de antes de las sesiones: la migracion las copio, pero el
  // contenedor viejo pudo crear alguna mientras arrancaba el nuevo. Se pasa ahora.
  const viejo = await prisma.keeper.findUnique({ where: { tokenHash } });
  if (viejo === null) return null;
  return prisma.session.upsert({
    where: { tokenHash },
    create: { tokenHash, keeperId: viejo.id },
    update: {},
  });
}

/** Guardian de la cookie, si existe. No crea nada: las paginas publicas no deben. */
export async function currentKeeperId(request: FastifyRequest): Promise<string | null> {
  return (await sessionOf(request))?.keeperId ?? null;
}

export async function currentSessionId(request: FastifyRequest): Promise<string | null> {
  return (await sessionOf(request))?.id ?? null;
}

/** Guardian de la cookie, creandolo si hace falta. Solo en rutas que lo necesitan. */
export async function requireKeeperId(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string> {
  const existing = await currentKeeperId(request);
  if (existing !== null) return existing;

  const token = newToken();
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: hashToken(token) } } },
  });
  reply.setCookie(cookieName(), token, cookieOptions());
  return keeper.id;
}

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Borra enlaces de acceso caducados hace mas de un dia y sesiones mas viejas que
 * la cookie (un ano desde que se crea): ya nadie puede usarlos.
 */
export async function limpiarCaducados(ahora = Date.now()): Promise<void> {
  await prisma.loginLink.deleteMany({ where: { expiresAt: { lt: new Date(ahora - DIA_MS) } } });
  await prisma.session.deleteMany({
    where: { createdAt: { lt: new Date(ahora - MAX_AGE_S * 1000) } },
  });
}

/** Abre una sesion nueva de ese guardian en este navegador. */
export async function startSession(reply: FastifyReply, keeperId: string, porEnlace = false) {
  const token = newToken();
  const session = await prisma.session.create({
    data: { tokenHash: hashToken(token), keeperId, porEnlace },
  });
  reply.setCookie(cookieName(), token, cookieOptions());
  return session;
}

/** Cierra la sesion de este navegador. Sin sesion no hace nada. */
export async function endSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[cookieName()];
  if (token !== undefined) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  reply.clearCookie(cookieName(), { path: '/', secure: enProduccion() });
}
