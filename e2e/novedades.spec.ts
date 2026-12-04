import { expect, test } from '@playwright/test';

// Sin las opciones del config: aqui el modal tiene que salir.
test.use({ storageState: { cookies: [], origins: [] } });

test('las novedades salen al entrar, se cierran y no vuelven', async ({ page }) => {
  await page.goto('/');
  const modal = page.getByRole('dialog', { name: 'Novedades' });
  await expect(modal).toBeVisible();
  // El foco va al titulo, no al primer enlace.
  await expect(modal.getByRole('heading', { name: 'Novedades' })).toBeFocused();
  await expect(modal.getByText('En qué anda el juego.')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  // Cerrarlo las da por vistas: el punto de la barra se apaga.
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('link', { name: /Novedades/ })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Novedades' })).toBeHidden();
});

test('desde Opciones se dejan de ver al entrar', async ({ page }) => {
  await page.goto('/opciones');
  // /opciones tambien es una pagina: el modal sale primero.
  await page
    .getByRole('dialog', { name: 'Novedades' })
    .getByRole('button', { name: 'Entendido' })
    .click();

  const opcion = page.getByRole('checkbox', { name: /Mostrar las novedades al entrar/ });
  await expect(opcion).toBeChecked();
  await opcion.uncheck();

  // Aunque haya otra sin ver, ya no sale.
  await page.evaluate(() => window.localStorage.removeItem('camorra:novedades-vista'));
  await page.goto('/');
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(1);
  await expect(page.getByRole('dialog', { name: 'Novedades' })).toBeHidden();
});
