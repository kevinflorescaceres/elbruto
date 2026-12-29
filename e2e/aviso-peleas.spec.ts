import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, prisma } from '../apps/server/src/db.js';
import { BASE } from './servidor.js';
import { SALUDO_VISTO, VISTA_VIEJA } from './vista.js';

const nombre = (prefijo: string): string => `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;

/**
 * Un guardian con un peleon, y su cookie en ese navegador. Directo a la base,
 * como en `duos.spec.ts`: crear por la API gasta el cupo de creaciones por hora.
 */
async function jugador(contexto: BrowserContext, prefijo: string) {
  const token = randomBytes(32).toString('base64url');
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } } },
  });
  await contexto.addCookies([{ name: 'camorra', value: token, url: BASE }]);
  const b = createBrute(nombre(prefijo), 'male');
  await prisma.brute.create({
    data: {
      name: b.name,
      slug: b.slug,
      keeperId: keeper.id,
      level: 1,
      xp: 0,
      endurance: b.endurance,
      strength: b.strength,
      agility: b.agility,
      speed: b.speed,
      weapons: b.weapons,
      skills: b.skills,
      pets: b.pets,
      appearance: asJson(b.appearance),
    },
  });
  return { name: b.name, slug: b.slug };
}

/** El otro ataca por la API, como lo haria su pagina. */
async function atacar(contexto: BrowserContext, atacante: string, rival: string) {
  const res = await contexto.request.post(`/api/brutes/${atacante}/fights`, {
    data: { opponentSlug: rival },
  });
  expect(res.status()).toBe(200);
}

/**
 * Sin las opciones del config (que apagan las novedades): aqui la fila se prueba
 * entera. Con la vista vieja, que en la primera visita no hay novedades.
 */
const SIN_OPCIONES = {
  storageState: {
    cookies: [],
    origins: [{ origin: BASE, localStorage: [VISTA_VIEJA, SALUDO_VISTO] }],
  },
};

const aviso = (pagina: Page) => pagina.getByRole('dialog', { name: 'Mientras no estabas' });
const novedades = (pagina: Page) => pagina.getByRole('dialog', { name: 'Novedades' });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('al entrar salen las peleas recibidas, y despues las novedades', async ({ browser }) => {
  const mio = await browser.newContext(SIN_OPCIONES);
  const suyo = await browser.newContext();
  const yo = await jugador(mio, 'Atacado');
  const el = await jugador(suyo, 'Atacante');
  await atacar(suyo, el.slug, yo.slug);

  const pagina = await mio.newPage();
  await pagina.goto('/ranking');
  await expect(aviso(pagina)).toBeVisible();
  await expect(aviso(pagina).getByText(`${yo.name} contra ${el.name}`)).toBeVisible();
  // Las novedades esperan su turno: nunca dos ventanas a la vez.
  await expect(novedades(pagina)).toHaveCount(0);

  await aviso(pagina).getByRole('button', { name: 'Entendido' }).click();
  await expect(aviso(pagina)).toHaveCount(0);
  await expect(novedades(pagina)).toBeVisible();
  await novedades(pagina).getByRole('button', { name: 'Entendido' }).click();

  // Vistas: al volver no sale nada.
  const pedido = pagina.waitForResponse('**/api/avisos/peleas');
  await pagina.reload();
  expect((await (await pedido).json()).total).toBe(0);
  await expect(aviso(pagina)).toHaveCount(0);

  await mio.close();
  await suyo.close();
});

test('en la portada van en su seccion, sin ventana, y no se van al recargar', async ({
  browser,
}) => {
  const mio = await browser.newContext();
  const suyo = await browser.newContext();
  const yo = await jugador(mio, 'Atacado');
  const el = await jugador(suyo, 'Atacante');
  await atacar(suyo, el.slug, yo.slug);
  // Perdida, salga lo que salga: la revancha solo se ofrece si perdiste. Y con una racha que cortar.
  const pelea = await prisma.fight.findFirstOrThrow({ where: { bruteB: { slug: yo.slug } } });
  await prisma.fight.update({
    where: { id: pelea.id },
    data: { winnerId: pelea.bruteAId, rachaAntesB: 4 },
  });

  const pagina = await mio.newPage();
  const seccion = pagina.getByRole('region', { name: 'Mientras no estabas' });
  const vistas = pagina.waitForResponse('**/api/avisos/peleas/vistas');
  await pagina.goto('/');
  await expect(seccion).toContainText(`${el.name} atacó a ${yo.name}`);
  await expect(seccion).toContainText('Perdiste');
  await expect(aviso(pagina)).toHaveCount(0);
  await vistas;

  await pagina.reload();
  await expect(seccion).toBeVisible();

  // En el telefono la racha cortada son palotes y una cifra: se explica al tocarla.
  await pagina.setViewportSize({ width: 390, height: 844 });
  const texto = `${yo.name} llevaba 4 victorias seguidas. Se cortó en esta pelea.`;
  await seccion.getByRole('button', { name: texto }).click();
  const pista = seccion.locator('.pista-toque:popover-open');
  await expect(pista).toHaveText(texto);
  await expect(pista).toBeInViewport({ ratio: 1 });
  await pagina.screenshot({ path: 'test-results/portada-pista-racha.png' });
  // Tocar fuera la cierra.
  await pagina.mouse.click(5, 400);
  await expect(pista).toHaveCount(0);

  const pedido = pagina.waitForResponse('**/api/avisos/peleas');
  await pagina.goto('/ranking');
  expect((await (await pedido).json()).total).toBe(0);
  await expect(aviso(pagina)).toHaveCount(0);

  await pagina.goto('/');
  await seccion.getByRole('button', { name: `Revancha de ${yo.name} contra ${el.name}` }).click();
  await expect(pagina).toHaveURL(/\/fight\//);

  await mio.close();
  await suyo.close();
});

test('«Ya lo vi» quita la sección hasta que llega un ataque nuevo', async ({ browser }) => {
  const mio = await browser.newContext();
  const suyo = await browser.newContext();
  const otro = await browser.newContext();
  const yo = await jugador(mio, 'Atacado');
  const el = await jugador(suyo, 'Atacante');
  const nuevo = await jugador(otro, 'Nuevo');
  await atacar(suyo, el.slug, yo.slug);

  const pagina = await mio.newPage();
  const seccion = pagina.getByRole('region', { name: 'Mientras no estabas' });
  const boton = seccion.getByRole('button', { name: 'Ya lo vi' });
  const recargar = async () => {
    const lista = pagina.waitForResponse('**/api/avisos/peleas?hoy=1*');
    await pagina.reload();
    await lista;
    await expect(pagina.locator('#hoy-pelear')).toBeVisible();
  };
  await pagina.goto('/');

  // Sin red no se pierde: se queda y lo dice.
  await pagina.route('**/api/avisos/peleas/descartadas', (ruta) => ruta.abort(), { times: 1 });
  await boton.click();
  await expect(seccion.getByRole('alert')).toContainText('No se ha podido quitar');
  await expect(boton).toBeFocused();

  await boton.click();
  await expect(seccion).toHaveCount(0);
  await expect(pagina.locator('#hoy-pelear')).toBeFocused();
  await recargar();
  await expect(seccion).toHaveCount(0);

  await atacar(otro, nuevo.slug, yo.slug);
  await recargar();
  await expect(seccion).toContainText(nuevo.name);
  await expect(seccion).not.toContainText(el.name);

  await mio.close();
  await suyo.close();
  await otro.close();
});

test('«Ver más» deja el foco en el primer ataque que aparece', async ({ browser }) => {
  const mio = await browser.newContext();
  const suyo = await browser.newContext();
  const yo = await jugador(mio, 'Atacado');
  const el = await jugador(suyo, 'Atacante');
  await atacar(suyo, el.slug, yo.slug);
  // La misma pelea, repetida: por la API, una mejora pendiente cortaria la serie.
  const { id: _, ...pelea } = await prisma.fight.findFirstOrThrow({
    where: { bruteB: { slug: yo.slug } },
  });
  await prisma.fight.createMany({
    data: Array.from({ length: 4 }, (_, i) => ({
      ...pelea,
      snapshotA: asJson(pelea.snapshotA),
      snapshotB: asJson(pelea.snapshotB),
      log: asJson(pelea.log),
      createdAt: new Date(pelea.createdAt.getTime() - (i + 1) * 1000),
    })),
  });

  const pagina = await mio.newPage();
  await pagina.goto('/');
  const seccion = pagina.getByRole('region', { name: 'Mientras no estabas' });
  const filas = seccion.locator('.ataque');
  const verMas = seccion.getByRole('button', { name: /^Ver \d+ más$/ });
  await expect(verMas).toBeVisible();
  const visibles = await filas.count();
  await verMas.focus();
  await pagina.keyboard.press('Enter');
  await expect(filas).toHaveCount(5);
  await expect(filas.nth(visibles).getByRole('link').first()).toBeFocused();

  await mio.close();
  await suyo.close();
});

test('un enlace del aviso no se come las novedades', async ({ browser }) => {
  const mio = await browser.newContext(SIN_OPCIONES);
  const suyo = await browser.newContext();
  const yo = await jugador(mio, 'Curioso');
  const el = await jugador(suyo, 'Matón');
  await atacar(suyo, el.slug, yo.slug);

  const pagina = await mio.newPage();
  await pagina.goto('/ranking');
  await aviso(pagina).getByRole('link', { name: 'Opciones' }).click();
  await expect(pagina).toHaveURL(/\/opciones$/);
  await expect(aviso(pagina)).toHaveCount(0);
  // Las novedades esperan a que se cierren las opciones, no salen a medio camino.
  await expect(novedades(pagina)).toHaveCount(0);
  await pagina.getByRole('button', { name: 'Listo' }).click();
  await expect(novedades(pagina)).toBeVisible();

  await mio.close();
  await suyo.close();
});

test('«No volver a mostrar» lo apaga y Opciones lo reactiva', async ({ browser }) => {
  const mio = await browser.newContext(SIN_OPCIONES);
  const suyo = await browser.newContext();
  const yo = await jugador(mio, 'Callado');
  const el = await jugador(suyo, 'Pesado');
  await atacar(suyo, el.slug, yo.slug);

  const pagina = await mio.newPage();
  await pagina.goto('/ranking');
  await aviso(pagina).getByLabel('No volver a mostrar').check();
  await aviso(pagina).getByRole('button', { name: 'Entendido' }).click();
  await novedades(pagina).getByRole('button', { name: 'Entendido' }).click();

  await atacar(suyo, el.slug, yo.slug);
  await pagina.reload();
  await expect(pagina.getByRole('button', { name: /^Ayuda/ })).toBeVisible();
  await expect(aviso(pagina)).toHaveCount(0);

  await pagina.goto('/opciones');
  const opcion = pagina.getByLabel(/Avisarme de las peleas/);
  await expect(opcion).not.toBeChecked();
  await opcion.check();
  await pagina.goto('/ranking');
  await expect(aviso(pagina)).toBeVisible();
  await expect(aviso(pagina).locator('.historial li')).toHaveCount(1);

  await mio.close();
  await suyo.close();
});
