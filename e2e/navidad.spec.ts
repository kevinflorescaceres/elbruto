import { expect, test } from '@playwright/test';
import { BASE } from './servidor.js';
import { VISTA_VIEJA } from './vista.js';

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(2026, 11, 26, 12)));

const saludo = { name: '¡Feliz Navidad!' };

test.describe('quien ya jugaba', () => {
  test.use({
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [VISTA_VIEJA] }] },
  });

  test('ve el saludo, despues las novedades, y no vuelve a salir', async ({ page }) => {
    await page.goto('/');
    const modal = page.getByRole('dialog', saludo);
    await expect(modal).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Novedades' })).toHaveCount(0);
    await modal.getByRole('button', { name: 'Ver qué cambió' }).click();

    const novedades = page.getByRole('dialog', { name: 'Novedades' });
    await expect(novedades).toBeVisible();
    await expect(modal).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(novedades).toBeHidden();

    // Una novedad pendiente hace de testigo: si el saludo volviera, saldria antes que ella.
    await page.evaluate(({ name, value }) => window.localStorage.setItem(name, value), VISTA_VIEJA);
    await page.reload();
    await expect(novedades).toBeVisible();
    await expect(modal).toHaveCount(0);
  });

  test('con las novedades vistas, el boton lleva a su pagina', async ({ page }) => {
    // La ultima fecha la pone la propia web al cerrar el modal.
    await page.goto('/');
    await page.getByRole('dialog', saludo).getByRole('button', { name: 'Ver qué cambió' }).click();
    await page.getByRole('button', { name: 'Entendido' }).click();
    await expect(page.getByRole('dialog', { name: 'Novedades' })).toBeHidden();
    await page.evaluate(() => window.localStorage.removeItem('camorra:saludo-navidad-2026'));

    await page.goto('/');
    await page.getByRole('dialog', saludo).getByRole('link', { name: 'Ver qué cambió' }).click();
    await expect(page).toHaveURL(/\/novedades$/);
    await expect(page.getByRole('dialog', saludo)).toHaveCount(0);
  });
});

test.describe('quien llega por primera vez', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('ve las luces, pero no el saludo, ni al volver', async ({ page }) => {
    const aviso = page.waitForResponse('**/api/avisos/peleas');
    await page.goto('/');
    await aviso;
    await expect(page.locator('.luces')).toHaveCount(1);
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('camorra:saludo-navidad-2026')))
      .toBe('1');
    await expect(page.getByRole('dialog', saludo)).toHaveCount(0);
  });
});
