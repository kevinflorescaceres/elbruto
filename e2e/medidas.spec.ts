import { expect, test, type Page } from '@playwright/test';

/** Cada pelea vista manda una medida (medida.ts), y sin nada de quien la ve: lo dice la pagina legal. */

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

test('al dejar una pelea se manda una sola medida, y el servidor la acepta', async ({
  browser,
  page,
}) => {
  const otro = await browser.newContext();
  await crear(await otro.newPage());
  await otro.close();
  await page.goto(`/b/${await crear(page)}/arena`);
  await page.locator('.rejilla .tarjeta-boton').first().click();
  await page.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeEnabled();

  // Entrar de nuevo por el enlace: la espera se cuenta desde que se pide la pagina.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeEnabled();
  const estados: number[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('/api/medidas')) estados.push(r.status());
  });
  // Lo minimo que cuenta son 2 s de pelea.
  await page.waitForTimeout(3500);
  await page.locator('a.marca').click();
  await expect(page).toHaveURL('/');
  await expect.poll(() => estados).toEqual([204]);
});
