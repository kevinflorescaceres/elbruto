import { expect, test } from '@playwright/test';
import { BASE } from './servidor.js';
import { SALUDO_VISTO, VISTA_VIEJA } from './vista.js';

test.describe('quien vuelve', () => {
  // Sin las opciones del config, y con una vista vieja: aqui el modal tiene que salir.
  test.use({
    storageState: {
      cookies: [],
      origins: [{ origin: BASE, localStorage: [VISTA_VIEJA, SALUDO_VISTO] }],
    },
  });

  test('las novedades salen al entrar, se cierran y no vuelven', async ({ page }) => {
    await page.goto('/ranking');
    const modal = page.getByRole('dialog', { name: 'Novedades' });
    await expect(modal).toBeVisible();
    // El foco va al titulo, no al primer enlace.
    await expect(modal.getByRole('heading', { name: 'Novedades' })).toBeFocused();
    await expect(modal.getByText('Lo que ha cambiado desde tu última visita.')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    // Cerrarlo las da por vistas: el punto de la barra se apaga.
    await expect(page.locator('.punto-novedad:visible')).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: /^Ayuda/ })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Novedades' })).toBeHidden();
  });

  test('desde Opciones se dejan de ver al entrar', async ({ page }) => {
    await page.goto('/legal');
    // El enlace del propio modal las abre encima de la misma pagina.
    await page
      .getByRole('dialog', { name: 'Novedades' })
      .getByRole('link', { name: 'Opciones' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Opciones' })).toBeVisible();

    const opcion = page.getByRole('checkbox', { name: /Mostrar las novedades al entrar/ });
    await expect(opcion).toBeChecked();
    await opcion.uncheck();

    // Aunque haya otra sin ver, ya no sale.
    await page.evaluate(({ name, value }) => window.localStorage.setItem(name, value), VISTA_VIEJA);
    await page.goto('/ranking');
    await expect(page.locator('.punto-novedad:visible')).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Novedades' })).toBeHidden();
  });
});

test.describe('quien llega por primera vez', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('no ve novedades, pero la siguiente si le llegara', async ({ page }) => {
    // Las novedades van tras el aviso de peleas: con su respuesta ya habrian salido.
    const aviso = page.waitForResponse('**/api/avisos/peleas');
    await page.goto('/ranking');
    await aviso;
    await expect(page.getByRole('button', { name: /^Ayuda/ })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Novedades' })).toHaveCount(0);
    await expect(page.locator('.punto-novedad:visible')).toHaveCount(0);
    // Queda marcada la ultima: lo que se publique despues ya es novedad.
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('camorra:novedades-vista')))
      .not.toBeNull();
  });
});
