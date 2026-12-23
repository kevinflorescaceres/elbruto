import { expect, test } from '@playwright/test';

test('mientras llega el ranking se ve su forma, con el titulo puesto', async ({ page }) => {
  let soltar = (): void => undefined;
  const retenida = new Promise<void>((seguir) => (soltar = seguir));
  await page.route('**/api/ranking', async (ruta) => {
    await retenida;
    await ruta.continue();
  });
  await page.goto('/ranking?ver=siempre');

  await expect(page.getByRole('heading', { name: 'Los más temidos' })).toBeVisible();
  await expect(page.locator('.esqueleto .rk-fila').first()).toBeVisible();

  soltar();
  await expect(page.locator('.esqueleto')).toHaveCount(0);
});

test('las tablas de hoy tambien esperan con su forma', async ({ page }) => {
  let soltar = (): void => undefined;
  const retenida = new Promise<void>((seguir) => (soltar = seguir));
  await page.route('**/api/rankings', async (ruta) => {
    await retenida;
    await ruta.continue();
  });
  await page.goto('/ranking');

  await expect(page.getByRole('heading', { name: 'Los que más pegan hoy' })).toBeVisible();
  await expect(page.locator('.esqueleto .rk-fila').first()).toBeVisible();

  soltar();
  await expect(page.locator('.esqueleto')).toHaveCount(0);
});

test.describe('sin JS', () => {
  test.use({ javaScriptEnabled: false });

  test('antes de que arranque la app ya esta la barra', async ({ page }) => {
    await page.goto('/ranking');
    await expect(page.getByRole('link', { name: 'Camorra' })).toBeVisible();
  });

  // Con DevTools o una extension pidiendo medidas, Firefox pinta antes de que llegue el CSS.
  test('sin el CSS la barra no se ve a medio vestir', async ({ page }) => {
    await page.route('**/*.css', (ruta) => ruta.abort());
    await page.goto('/ranking');
    await expect(page.locator('.arranque')).toBeHidden();
  });
});
