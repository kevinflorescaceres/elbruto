import { expect, test } from '@playwright/test';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

test('una página nueva se abre arriba, y «atrás» deja la lista donde estaba', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  // De uno en uno: el primero trae la cookie que hace tuyos a los demas.
  for (let i = 0; i < 6; i++) {
    const r = await page.request.post('/api/brutes', {
      data: { name: `Baja ${aleatorio()}`, gender: 'male' },
    });
    expect(r.ok(), await r.text()).toBe(true);
  }

  const altura = () => page.evaluate(() => Math.round(window.scrollY));
  await page.goto('/mis-peleones');
  const ultimo = page.locator('.peleon-propio .enlace-ficha').nth(5);
  await ultimo.scrollIntoViewIfNeeded();
  const enLaLista = await altura();
  expect(enLaLista).toBeGreaterThan(200);

  await ultimo.click();
  await expect(page).toHaveURL(/\/b\/baja/);
  await expect(page.getByRole('heading', { level: 1, name: /^Baja/ })).toBeVisible();
  await expect.poll(altura).toBe(0);

  await page.goBack();
  await expect(ultimo).toBeVisible();
  await expect.poll(altura).toBe(enLaLista);
});
