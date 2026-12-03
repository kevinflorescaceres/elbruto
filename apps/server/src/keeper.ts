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

export const COOKIE = 'camorra';

export const newToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
} as const;

/** Sesion de la cookie, si existe. */
async function sessionOf(request: FastifyRequest) {
  const token = request.cookies[COOKIE];
  if (token === undefined) return null;
  return prisma.session.findUnique({ where: { tokenHash: hashToken(token) } });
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
  reply.setCookie(COOKIE, token, cookieOptions);
  return keeper.id;
}

/** Abre una sesion nueva de ese guardian en este navegador. */
export async function startSession(reply: FastifyReply, keeperId: string): Promise<void> {
  const token = newToken();
  await prisma.session.create({ data: { tokenHash: hashToken(token), keeperId } });
  reply.setCookie(COOKIE, token, cookieOptions);
}

/** Cierra la sesion de este navegador. Sin sesion no hace nada. */
export async function endSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[COOKIE];
  if (token !== undefined) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  reply.clearCookie(COOKIE, { path: '/' });
}
