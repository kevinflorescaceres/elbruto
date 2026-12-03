/** Sesiones: el paso desde la cookie de guardian antigua y la limpieza de caducados. */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from './db.js';
import { buildApp } from './app.js';
import { hashToken, limpiarCaducados } from './keeper.js';
import { TRUNCATE_ALL } from './testing.js';

const app = await buildApp({ globalLimit: 100_000 });

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

describe('cookies de antes de las sesiones', () => {
  it('un guardian creado por el codigo viejo (solo tokenHash) se reconoce y gana sesion', async () => {
    const keeper = await prisma.keeper.create({ data: { tokenHash: hashToken('viejo') } });
    const res = await app.inject({ url: '/api/me', headers: { cookie: 'camorra=viejo' } });
    expect(res.statusCode).toBe(200);
    expect(await prisma.session.count({ where: { keeperId: keeper.id } })).toBe(1);
  });
});

describe('limpiarCaducados', () => {
  it('borra enlaces caducados hace mas de un dia y sesiones de mas de un ano', async () => {
    const k = await prisma.keeper.create({ data: {} });
    const dia = 24 * 60 * 60 * 1000;
    await prisma.loginLink.createMany({
      data: [
        { tokenHash: 'viejo', keeperId: k.id, expiresAt: new Date(Date.now() - 2 * dia) },
        { tokenHash: 'nuevo', keeperId: k.id, expiresAt: new Date(Date.now() + dia) },
      ],
    });
    await prisma.session.createMany({
      data: [
        { tokenHash: 's-vieja', keeperId: k.id, createdAt: new Date(Date.now() - 400 * dia) },
        { tokenHash: 's-nueva', keeperId: k.id },
      ],
    });
    await limpiarCaducados();
    expect((await prisma.loginLink.findMany()).map((l) => l.tokenHash)).toEqual(['nuevo']);
    expect((await prisma.session.findMany()).map((s) => s.tokenHash)).toEqual(['s-nueva']);
  });
});
