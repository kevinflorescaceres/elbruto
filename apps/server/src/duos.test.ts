/** El 2v2 de punta a punta: requisito, rivales, combate, historial y repeticion. */
import type { FastifyInstance, InjectOptions } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { duoListSchema, duoMeSchema, duoReplaySchema, duoRivalsSchema } from '@camorra/shared';
import { validateLog } from '@camorra/engine';
import { buildApp } from './app.js';
import { prisma } from './db.js';

let app: FastifyInstance;

/** Un "navegador": conserva su cookie entre peticiones. */
class Browser {
  private cookie: string | undefined;

  async call(
    method: 'GET' | 'POST',
    url: string,
    payload?: object,
    target: FastifyInstance = app,
  ): Promise<{ status: number; body: any }> {
    const options: InjectOptions = {
      method,
      url,
      headers: this.cookie === undefined ? {} : { cookie: this.cookie },
    };
    if (payload !== undefined) options.payload = payload;

    const res = await target.inject(options);
    const setCookie = res.headers['set-cookie'];
    const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    if (raw !== undefined) this.cookie = raw.split(';')[0];
    return { status: res.statusCode, body: res.body === '' ? null : res.json() };
  }
}

const unique = (prefix: string): string => `${prefix}${Math.random().toString(36).slice(2, 8)}`;

/** Un peleon nuevo en ese navegador, puesto directamente al nivel pedido. */
async function peleon(browser: Browser, level: number): Promise<string> {
  const res = await browser.call('POST', '/api/brutes', { name: unique('p'), gender: 'male' });
  expect(res.status).toBe(201);
  const slug: string = res.body.brute.slug;
  await prisma.brute.update({ where: { slug }, data: { level } });
  return slug;
}

/** Un jugador con varios peleones de esos niveles. */
async function jugador(...niveles: number[]): Promise<{ browser: Browser; slugs: string[] }> {
  const browser = new Browser();
  const slugs: string[] = [];
  for (const level of niveles) slugs.push(await peleon(browser, level));
  return { browser, slugs };
}

/** Un bot de la casa: sin dueno. */
async function bot(level: number): Promise<string> {
  const slug = await peleon(new Browser(), level);
  await prisma.brute.update({ where: { slug }, data: { isBot: true, keeperId: null } });
  return slug;
}

beforeAll(async () => {
  app = await buildApp({ globalLimit: 100_000, createLimit: 100_000, duoLimit: 100_000 });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "TeamFightMember", "TeamFight", "Feedback", "Report", "Fight", "LevelUpChoice", "Brute", "Keeper" RESTART IDENTITY CASCADE',
  );
});

describe('2v2: requisito', () => {
  it('sin cookie no es elegible y no crea guardian', async () => {
    const res = await new Browser().call('GET', '/api/2v2/me');
    expect(res.status).toBe(200);
    expect(duoMeSchema.parse(res.body)).toMatchObject({ elegible: false, faltan: 2 });
    expect(await prisma.keeper.count()).toBe(0);
  });

  it('cuenta los peleones de nivel 3 sin mejora pendiente', async () => {
    const { browser, slugs } = await jugador(3, 2, 5);
    let me = duoMeSchema.parse((await browser.call('GET', '/api/2v2/me')).body);
    expect(me).toMatchObject({ elegible: true, faltan: 0, nivelMinimo: 3 });
    expect(me.peleones.map((p) => p.elegible)).toEqual([true, false, true]);

    const tercero = await prisma.brute.findUniqueOrThrow({ where: { slug: slugs[2] } });
    await prisma.levelUpChoice.create({
      data: { bruteId: tercero.id, level: 6, options: [] },
    });
    me = duoMeSchema.parse((await browser.call('GET', '/api/2v2/me')).body);
    expect(me).toMatchObject({ elegible: false, faltan: 1 });
  });
});

describe('2v2: rivales y combate', () => {
  it('ofrece jugadores de nivel parejo antes que bots, y nunca a uno mismo', async () => {
    const yo = await jugador(3, 4);
    const parejo = await jugador(4, 4, 20);
    await jugador(15, 15); // fuera de rango
    await jugador(3); // un solo peleon
    await bot(3);
    await bot(4);

    const res = await yo.browser.call('GET', `/api/2v2/rivals?team=${yo.slugs.join(',')}`);
    expect(res.status).toBe(200);
    const { rivals } = duoRivalsSchema.parse(res.body);
    expect(rivals[0]).toMatchObject({ bots: false, rival: { ref: parejo.slugs[0] } });
    // Solo ensena sus elegibles, el de nivel 20 tambien: la pareja sale al pelear.
    expect(rivals[0]?.peleones).toHaveLength(3);
    expect(rivals.filter((r) => !r.bots)).toHaveLength(1);
    expect(rivals.filter((r) => r.bots)).toHaveLength(1);
  });

  it('pelea contra un jugador sin tocar XP, record ni peleas del dia', async () => {
    const yo = await jugador(3, 4);
    const rival = await jugador(4, 4);
    const antes = await prisma.brute.findMany({ orderBy: { slug: 'asc' } });

    const res = await yo.browser.call('POST', '/api/2v2', {
      team: yo.slugs,
      rival: { ref: rival.slugs[1] },
    });
    expect(res.status).toBe(200);
    expect(typeof res.body.won).toBe('boolean');

    const despues = await prisma.brute.findMany({ orderBy: { slug: 'asc' } });
    expect(despues).toEqual(antes);
    expect(await prisma.levelUpChoice.count()).toBe(0);
    expect(await prisma.fight.count()).toBe(0);

    // La repeticion es publica y su log es valido.
    const replay = duoReplaySchema.parse(
      (await new Browser().call('GET', `/api/2v2/${res.body.id}`)).body,
    );
    expect(replay.teamA.map((b) => b.slug)).toEqual(yo.slugs);
    expect(replay.teamB.map((b) => b.slug).sort()).toEqual([...rival.slugs].sort());
    expect(validateLog({ ...replay, turns: 1 })).toEqual([]);
    expect(replay.winner === 'A').toBe(res.body.won);

    // No sale en la ficha de ninguno.
    for (const slug of [...yo.slugs, ...rival.slugs]) {
      const fichas = await yo.browser.call('GET', `/api/brutes/${slug}/fights`);
      expect(fichas.body.fights).toEqual([]);
    }

    // Sale en el historial de los dos guardianes, cada uno desde su lado.
    const mio = duoListSchema.parse((await yo.browser.call('GET', '/api/2v2')).body);
    const suyo = duoListSchema.parse((await rival.browser.call('GET', '/api/2v2')).body);
    expect(mio.fights).toHaveLength(1);
    expect(mio.fights[0]).toMatchObject({ retado: false, won: res.body.won });
    expect(suyo.fights[0]).toMatchObject({ retado: true, won: !res.body.won });
    expect(suyo.fights[0]?.mios.map((m) => m.slug).sort()).toEqual([...rival.slugs].sort());
  });

  it('pelea contra bots, sin limite diario', async () => {
    const yo = await jugador(5, 5);
    const [a, b] = [await bot(5), await bot(5)];
    await prisma.brute.updateMany({ data: { fightsToday: 99, lastFightDay: '2999-01-01' } });

    for (let i = 0; i < 8; i++) {
      const res = await yo.browser.call('POST', '/api/2v2', {
        team: yo.slugs,
        rival: { bots: [a, b] },
      });
      expect(res.status).toBe(200);
    }
    const historial = duoListSchema.parse((await yo.browser.call('GET', '/api/2v2?limit=5')).body);
    expect(historial.fights).toHaveLength(5);
    expect(historial.nextCursor).not.toBeNull();
    const resto = duoListSchema.parse(
      (await yo.browser.call('GET', `/api/2v2?limit=5&cursor=${historial.nextCursor}`)).body,
    );
    expect(resto.fights).toHaveLength(3);
    expect(resto.nextCursor).toBeNull();
  });

  it('rechaza lo que no vale', async () => {
    const yo = await jugador(3, 4, 2);
    const otro = await jugador(4, 3);
    const [ba, bb] = [await bot(4), await bot(20)];
    const reta = (body: object) => yo.browser.call('POST', '/api/2v2', body);
    const [s0, s1, flojo] = yo.slugs as [string, string, string];

    expect((await reta({ team: [s0, flojo], rival: { ref: otro.slugs[0] } })).status).toBe(400);
    expect((await reta({ team: [s0, s0], rival: { ref: otro.slugs[0] } })).status).toBe(400);
    expect((await reta({ team: [s0, otro.slugs[0]], rival: { ref: s1 } })).status).toBe(403);
    expect((await reta({ team: [s0, s1], rival: { ref: s1 } })).status).toBe(400);
    expect((await reta({ team: [s0, s1], rival: { bots: [ba, bb] } })).status).toBe(400);
    expect((await reta({ team: [s0, s1], rival: { bots: [ba, s1] } })).status).toBe(404);

    const mio = await prisma.brute.findUniqueOrThrow({ where: { slug: s1 } });
    await prisma.levelUpChoice.create({ data: { bruteId: mio.id, level: 5, options: [] } });
    expect((await reta({ team: [s0, s1], rival: { ref: otro.slugs[0] } })).status).toBe(409);
    expect(await prisma.teamFight.count()).toBe(0);
  });

  it('el retado con subida pendiente no puede salir elegido', async () => {
    const yo = await jugador(3, 3);
    const rival = await jugador(3, 3, 3);
    const uno = await prisma.brute.findUniqueOrThrow({ where: { slug: rival.slugs[0] } });
    await prisma.levelUpChoice.create({ data: { bruteId: uno.id, level: 4, options: [] } });

    for (let i = 0; i < 5; i++) {
      const res = await yo.browser.call('POST', '/api/2v2', {
        team: yo.slugs,
        rival: { ref: rival.slugs[1] },
      });
      const replay = duoReplaySchema.parse(
        (await yo.browser.call('GET', `/api/2v2/${res.body.id}`)).body,
      );
      expect(replay.teamB.map((b) => b.slug)).not.toContain(rival.slugs[0]);
    }
  });

  it('frena a quien dispara demasiados 2v2 por minuto', async () => {
    const limitada = await buildApp({ globalLimit: 100_000, createLimit: 100_000, duoLimit: 2 });
    try {
      const yo = await jugador(3, 3);
      const [a, b] = [await bot(3), await bot(3)];
      const body = { team: yo.slugs, rival: { bots: [a, b] } };
      const estados: number[] = [];
      for (let i = 0; i < 3; i++) {
        estados.push((await yo.browser.call('POST', '/api/2v2', body, limitada)).status);
      }
      expect(estados).toEqual([200, 200, 429]);
    } finally {
      await limitada.close();
    }
  });

  it('una repeticion que no existe da 404', async () => {
    expect((await new Browser().call('GET', '/api/2v2/nada')).status).toBe(404);
  });
});
