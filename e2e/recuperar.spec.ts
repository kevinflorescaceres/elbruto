import { expect, test } from '@playwright/test';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** El enlace de recuperacion que la web guarda hasta que el jugador lo da por guardado. */
async function enlacePendiente(page: import('@playwright/test').Page): Promise<string> {
  const crudo = await page.evaluate(() => localStorage.getItem('camorra:enlaces-pendientes'));
  return new URL((JSON.parse(crudo!) as { url: string }[])[0]!.url).pathname;
}

test('recuperar un peleon cambia su enlace y ensena el nuevo', async ({ browser }) => {
  const viejo = await (await browser.newContext()).newPage();
  const nuevo = await (await browser.newContext()).newPage();
  const nombre = `Errante ${aleatorio()}`;

  await viejo.goto('/');
  await viejo.getByLabel('Nombre del peleón').fill(nombre);
  await viejo.getByRole('radio', { name: 'Hombre' }).click();
  await viejo.getByRole('button', { name: 'Crear' }).click();
  await expect(viejo.getByText('Guarda este enlace')).toBeVisible();
  const enlace = await enlacePendiente(viejo);

  await nuevo.goto(enlace);
  // La llave sale de la barra y del historial en cuanto se abre.
  await expect(nuevo).toHaveURL(/\/claim$/);
  await nuevo.reload();
  await nuevo.getByRole('button', { name: 'Traerlo aquí' }).click();
  await expect(nuevo).toHaveURL(/\/b\//);
  // El enlace es otro y hay que guardarlo de nuevo.
  await nuevo.goto('/');
  await expect(nuevo.getByText('Guarda este enlace')).toBeVisible();
  expect(await enlacePendiente(nuevo)).not.toBe(enlace);

  // El viejo ya no vale.
  await viejo.goto(enlace);
  await expect(viejo.getByRole('heading', { name: 'Ese enlace no vale' })).toBeVisible();
});
