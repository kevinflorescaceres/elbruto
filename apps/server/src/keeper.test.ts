/** Sesiones: las borradas no vuelven, la cookie __Host- y la limpieza de caducados. */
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

describe('sesiones borradas', () => {
  it('una cookie cuya sesion ya no existe no abre nada ni crea sesion', async () => {
    const keeper = await prisma.keeper.create({
      data: { sessions: { create: { tokenHash: hashToken('cerrada') } } },
    });
    await prisma.session.deleteMany({ where: { keeperId: keeper.id } });
    const res = await app.inject({ url: '/api/me', headers: { cookie: 'camorra=cerrada' } });
    expect(res.statusCode).toBe(200);
    expect(await prisma.session.count()).toBe(0);
  });
});

describe('cookie __Host- en produccion', () => {
  const enProduccion = async <T>(fn: () => Promise<T>): Promise<T> => {
    const antes = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      return await fn();
    } finally {
      process.env.NODE_ENV = antes;
    }
  };
  const cookies = (res: { headers: Record<string, unknown> }): string[] =>
    ([] as string[]).concat((res.headers['set-cookie'] as string | string[] | undefined) ?? []);

  it('la cookie nueva lleva el prefijo __Host-: ningun subdominio puede pisarla', async () => {
    const res = await enProduccion(() =>
      app.inject({
        method: 'POST',
        url: '/api/brutes',
        payload: { name: 'Prefijo', gender: 'male' },
      }),
    );
    expect(res.statusCode).toBe(201);
    const [cookie] = cookies(res);
    expect(cookie).toMatch(/^__Host-camorra=/);
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('Path=/');
    expect(cookie).not.toContain('Domain');
  });

  it('la cookie de antes sigue valiendo y se pasa a la nueva', async () => {
    // Creado fuera de produccion: su cookie se llama `camorra`, como las de antes.
    const creado = await app.inject({
      method: 'POST',
      url: '/api/brutes',
      payload: { name: 'Antiguo', gender: 'male' },
    });
    const vieja = cookies(creado)[0]!.split(';')[0]!;
    expect(vieja).toMatch(/^camorra=/);
    const token = vieja.split('=')[1]!;
    const res = await enProduccion(() =>
      app.inject({ url: '/api/me', headers: { cookie: vieja } }),
    );
    expect(res.json().brutes).toHaveLength(1);
    const puestas = cookies(res);
    expect(puestas.some((c) => c.startsWith(`__Host-camorra=${token};`))).toBe(true);
    expect(puestas.some((c) => /^camorra=;/.test(c))).toBe(true);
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
