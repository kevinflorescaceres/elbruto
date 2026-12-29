import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Abrir una pelea o una ficha desde un enlace. Cada viaje al servidor son unos 0,4 s: lo que hace falta para
 * verla viene en el HTML o se anuncia ahi (apps/server/src/web.ts) y baja a la vez. Si un cambio
 * mete otro viaje en cadena, la pelea se ve igual pero tarda mas, y solo lo nota esta prueba.
 */

async function crear(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: /^Crear a / }).click();
  await expect(page.getByRole('heading', { name: /^Aquí está / })).toBeVisible();
  const { brutes } = (await (await page.request.get('/api/me')).json()) as {
    brutes: { slug: string }[];
  };
  return brutes[0]!.slug;
}

async function pelear(browser: Browser): Promise<string> {
  const [uno, otro] = [await browser.newContext(), await browser.newContext()];
  // Alguien con quien pelear.
  await crear(await otro.newPage());
  const pagina = await uno.newPage();
  await pagina.goto(`/b/${await crear(pagina)}/arena`);
  await pagina.locator('.rejilla .tarjeta-boton').first().click();
  await pagina.getByRole('button', { name: /^Pelear contra / }).click();
  await pagina.waitForURL(/\/fight\//);
  const ruta = new URL(pagina.url()).pathname;
  await uno.close();
  await otro.close();
  return ruta;
}

test('al abrir una pelea, todo lo que necesita viene en el HTML o anunciado', async ({
  browser,
  page,
}) => {
  const ruta = await pelear(browser);
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(new URL(r.url()).pathname));

  const html = (await (await page.goto(ruta))?.text()) ?? '';
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeEnabled();
  await expect(page.locator('.lienzo-combate canvas')).toBeVisible();

  const js = pedidos.filter((p) => /^\/assets\/.*\.js$/.test(p));
  expect(js.some((p) => p.includes('FightPlayer'))).toBe(true);
  expect(js.filter((p) => !html.includes(`"${p}"`))).toEqual([]);
  // La pelea viene dentro del HTML: no se pide.
  expect(pedidos).not.toContain(`/api${ruta.replace('/fight/', '/fights/')}`);
});

test('la ficha viene en el HTML y no se vuelve a pedir', async ({ page }) => {
  const slug = await crear(page);
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(new URL(r.url()).pathname));

  await page.goto(`/b/${slug}`);
  await expect(page.getByRole('button', { name: /^Buscar pelea/ }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(pedidos).not.toContain(`/api/brutes/${slug}`);
  expect(pedidos).not.toContain(`/api/brutes/${slug}/fights`);

  const js = pedidos.filter((p) => /^\/assets\/.*\.js$/.test(p));
  expect(js.some((p) => p.includes('Brute'))).toBe(true);
});
