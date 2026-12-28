/** Aviso de las peleas 1v1 que otros empezaron contra mis peleones mientras no estaba. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { avisoPeleasSchema } from '@camorra/shared';
import { buildApp } from './app.js';
import { AVISO_MAX } from './avisos.js';
import { prisma } from './db.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;

const DIA_MS = 24 * 60 * 60 * 1000;

async function luchador(browser: Browser): Promise<string> {
  const res = await browser.call('POST', '/api/brutes', { name: unique('p'), gender: 'male' });
  expect(res.status).toBe(201);
  return res.body.brute.slug;
}

/** Un jugador en su navegador, con un peleon. */
async function jugador(): Promise<{ browser: Browser; slug: string }> {
  const browser = new Browser(app);
  return { browser, slug: await luchador(browser) };
}

async function atacar(atacante: { browser: Browser; slug: string }, rival: string) {
  const res = await atacante.browser.call('POST', `/api/brutes/${atacante.slug}/fights`, {
    opponentSlug: rival,
  });
  expect(res.status).toBe(200);
  return res.body.fightId as string;
}

async function aviso(browser: Browser, ruta = '/api/avisos/peleas') {
  const res = await browser.call('GET', ruta);
  expect(res.status).toBe(200);
  return avisoPeleasSchema.parse(res.body);
}

const haceDias = (dias: number) => new Date(Date.now() - dias * DIA_MS);

beforeAll(async () => {
  app = await buildApp({ globalLimit: 100_000, createLimit: 100_000 });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

describe('GET /api/avisos/peleas', () => {
  it('sin cookie: lista vacia y no crea guardian', async () => {
    expect(await aviso(new Browser(app))).toEqual({ peleas: [], total: 0, hasta: null });
    expect(await prisma.keeper.count()).toBe(0);
  });

  it('solo las peleas donde me atacaron', async () => {
    const a = await jugador();
    const b = await jugador();
    const recibida = await atacar(a, b.slug);
    await atacar(b, a.slug);

    const res = await aviso(b.browser);
    expect(res.total).toBe(1);
    expect(res.peleas).toHaveLength(1);
    const [pelea] = res.peleas;
    const fight = await prisma.fight.findUniqueOrThrow({
      where: { id: recibida },
      include: { bruteB: true },
    });
    expect(pelea).toMatchObject({ id: recibida, mio: { slug: b.slug }, rival: { slug: a.slug } });
    expect(pelea?.gane).toBe(fight.winnerId === fight.bruteB.id);
    expect(res.hasta).toBe(fight.createdAt.toISOString());
  });

  it('avisa de la racha que le cortaron al defensor', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    const fight = await prisma.fight.findUniqueOrThrow({ where: { id } });
    const dePerdida = (antes: number) =>
      prisma.fight.update({
        where: { id },
        data: { winnerId: fight.bruteAId, rachaAntesB: antes },
      });

    await dePerdida(4);
    expect((await aviso(b.browser)).peleas[0]?.rachaCortada).toBe(4);
    await dePerdida(2);
    expect((await aviso(b.browser)).peleas[0]?.rachaCortada).toBeNull();
  });

  it('el defensor tres niveles arriba ve la pelea en su aviso', async () => {
    const a = await jugador();
    const b = await jugador();
    await prisma.brute.update({ where: { slug: b.slug }, data: { level: 4 } });
    const recibida = await atacar(a, b.slug);

    const res = await aviso(b.browser);
    expect(res.peleas.map((p) => p.id)).toEqual([recibida]);
  });

  it('no cuenta peleas entre luchadores propios', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    const otroDeB = await prisma.brute.findUniqueOrThrow({
      where: { slug: await luchador(b.browser) },
    });
    await prisma.fight.update({ where: { id }, data: { bruteAId: otroDeB.id } });

    expect((await aviso(b.browser)).total).toBe(0);
  });

  it('cuenta la pelea si el atacante no tiene guardian', async () => {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    await prisma.brute.update({ where: { slug: a.slug }, data: { keeperId: null } });

    expect((await aviso(b.browser)).total).toBe(1);
  });

  it('primera vez: solo los ultimos 7 dias', async () => {
    const a = await jugador();
    const b = await jugador();
    const vieja = await atacar(a, b.slug);
    const nueva = await atacar(a, b.slug);
    await prisma.fight.update({ where: { id: vieja }, data: { createdAt: haceDias(8) } });
    await prisma.fight.update({ where: { id: nueva }, data: { createdAt: haceDias(1) } });

    const res = await aviso(b.browser);
    expect(res.peleas.map((p) => p.id)).toEqual([nueva]);
  });

  it('limite de AVISO_MAX y total', async () => {
    const b = await jugador();
    for (let i = 0; i < AVISO_MAX + 2; i++) await atacar(await jugador(), b.slug);

    const res = await aviso(b.browser);
    expect(res.peleas).toHaveLength(AVISO_MAX);
    expect(res.total).toBe(AVISO_MAX + 2);
    const fechas = res.peleas.map((p) => p.createdAt);
    expect(fechas).toEqual([...fechas].sort().reverse());
    expect(res.hasta).toBe(fechas[0]);
  });
});

describe('GET /api/avisos/peleas?hoy=1 (la portada)', () => {
  const RUTA = '/api/avisos/peleas?hoy=1';

  async function verlas(browser: Browser) {
    const { hasta } = await aviso(browser);
    await browser.call('POST', '/api/avisos/peleas/vistas', { hasta });
  }

  it('siguen saliendo las de hoy ya vistas', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    await verlas(b.browser);

    expect((await aviso(b.browser)).total).toBe(0);
    expect((await aviso(b.browser, RUTA)).peleas.map((p) => p.id)).toEqual([id]);
  });

  it('no vuelven las de otro dia ya vistas', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    await prisma.fight.update({ where: { id }, data: { createdAt: haceDias(2) } });
    await verlas(b.browser);

    expect((await aviso(b.browser, RUTA)).total).toBe(0);
  });

  it('tambien salen las de otro dia sin ver', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    await prisma.fight.update({ where: { id }, data: { createdAt: haceDias(2) } });

    expect((await aviso(b.browser, RUTA)).total).toBe(1);
  });

  it('con desde, tampoco se van las de otro dia que ya se estaban viendo', async () => {
    const a = await jugador();
    const b = await jugador();
    const id = await atacar(a, b.slug);
    const muyVieja = await atacar(a, b.slug);
    await prisma.fight.update({ where: { id }, data: { createdAt: haceDias(2) } });
    await prisma.fight.update({ where: { id: muyVieja }, data: { createdAt: haceDias(9) } });
    await verlas(b.browser);

    const desde = (dias: number) => `${RUTA}&desde=${haceDias(dias).toISOString()}`;
    expect((await aviso(b.browser, desde(3))).peleas.map((p) => p.id)).toEqual([id]);
    // Como mucho, los siete dias de la primera vez: no abre el historial entero.
    expect((await aviso(b.browser, desde(30))).total).toBe(1);
  });

  it('la revancha ganada queda cobrada; la perdida, no', async () => {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    expect((await aviso(b.browser, RUTA)).peleas[0]?.cobrada).toBe(false);

    const vuelta = await atacar(b, a.slug);
    const { bruteAId, bruteBId } = await prisma.fight.findUniqueOrThrow({ where: { id: vuelta } });
    const gana = (winnerId: string) =>
      prisma.fight.update({ where: { id: vuelta }, data: { winnerId } });
    await gana(bruteBId);
    expect((await aviso(b.browser, RUTA)).peleas[0]).toMatchObject({
      cobrada: false,
      vencidoHoy: false,
    });
    await gana(bruteAId);
    expect((await aviso(b.browser, RUTA)).peleas[0]).toMatchObject({
      cobrada: true,
      vencidoHoy: true,
    });
  });

  it('dice con que cara te atacaron y si aun puedes devolversela', async () => {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    const [antes] = (await aviso(b.browser, RUTA)).peleas;
    expect(antes).toMatchObject({ atacable: true, rival: { appearance: { gender: 'male' } } });

    // Tres niveles por encima del rival: ya no es de su rango.
    await prisma.brute.update({ where: { slug: b.slug }, data: { level: 4 } });
    expect((await aviso(b.browser, RUTA)).peleas[0]?.atacable).toBe(false);
  });
});

describe('POST /api/avisos/peleas/vistas', () => {
  it('corta, no retrocede y respeta hasta', async () => {
    const a = await jugador();
    const b = await jugador();
    // A nivel 10 tres peleas no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.updateMany({ data: { level: 10 } });
    const primera = await atacar(a, b.slug);
    await atacar(a, b.slug);
    await prisma.fight.update({ where: { id: primera }, data: { createdAt: haceDias(2) } });

    const antes = await aviso(b.browser);
    expect(antes.total).toBe(2);
    const vistas = await b.browser.call('POST', '/api/avisos/peleas/vistas', {
      hasta: antes.hasta,
    });
    expect(vistas.status).toBe(200);
    expect(vistas.body).toEqual({ ok: true });
    expect((await aviso(b.browser)).total).toBe(0);

    // Una que llega despues de abrir el aviso no queda tapada por el corte.
    await atacar(a, b.slug);
    expect((await aviso(b.browser)).total).toBe(1);

    // Un corte mas antiguo no hace volver lo ya visto.
    await b.browser.call('POST', '/api/avisos/peleas/vistas', {
      hasta: haceDias(3).toISOString(),
    });
    expect((await aviso(b.browser)).total).toBe(1);
  });

  it('sin cookie: ok y no crea guardian', async () => {
    const res = await new Browser(app).call('POST', '/api/avisos/peleas/vistas', {
      hasta: new Date().toISOString(),
    });
    expect(res.status).toBe(200);
    expect(await prisma.keeper.count()).toBe(0);
  });

  it('con un cuerpo malo: 400', async () => {
    const b = await jugador();
    const res = await b.browser.call('POST', '/api/avisos/peleas/vistas', { hasta: 'ayer' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/avisos/peleas/descartadas', () => {
  const RUTA = '/api/avisos/peleas?hoy=1';

  const descartar = (browser: Browser, hasta: string | null) =>
    browser.call('POST', '/api/avisos/peleas/descartadas', { hasta });

  /** Un ataque de hoy, ya descartado en la portada de quien lo recibio. */
  async function descartado() {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    const { hasta } = await aviso(b.browser, RUTA);
    const res = await descartar(b.browser, hasta);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    return { a, b };
  }

  it('quita las de hoy de la portada y solo vuelven las nuevas', async () => {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    const { hasta } = await aviso(b.browser, RUTA);
    // Entra con la portada abierta, antes de pulsar: no se la lleva el descarte.
    const segunda = await atacar(a, b.slug);
    expect((await descartar(b.browser, hasta)).status).toBe(200);

    expect((await aviso(b.browser, RUTA)).peleas.map((p) => p.id)).toEqual([segunda]);
  });

  it('desde no resucita lo descartado', async () => {
    const { b } = await descartado();
    const desde = haceDias(3).toISOString();
    expect((await aviso(b.browser, `${RUTA}&desde=${desde}`)).total).toBe(0);
  });

  it('tampoco salen en el modal, aunque no constaran como vistas', async () => {
    const { b } = await descartado();
    expect((await aviso(b.browser)).total).toBe(0);
  });

  it('no retrocede', async () => {
    const { b } = await descartado();
    expect((await descartar(b.browser, haceDias(3).toISOString())).status).toBe(200);
    expect((await aviso(b.browser, RUTA)).total).toBe(0);
  });

  it('marcar vistas no descarta', async () => {
    const a = await jugador();
    const b = await jugador();
    await atacar(a, b.slug);
    const { hasta } = await aviso(b.browser);
    await b.browser.call('POST', '/api/avisos/peleas/vistas', { hasta });
    expect((await aviso(b.browser, RUTA)).total).toBe(1);
  });

  it('sin cookie: ok y no crea guardian', async () => {
    const res = await descartar(new Browser(app), new Date().toISOString());
    expect(res.status).toBe(200);
    expect(await prisma.keeper.count()).toBe(0);
  });

  it('con un cuerpo malo: 400', async () => {
    const b = await jugador();
    expect((await descartar(b.browser, 'ayer')).status).toBe(400);
  });
});
