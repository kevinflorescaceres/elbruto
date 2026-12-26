import { expect, test, type Page } from '@playwright/test';

/** Al girar el telefono se rehace la escena (FightPlayer.tsx): los botones tienen que mandar sobre la nueva. */

const VERTICAL = { width: 390, height: 844 };
const TUMBADO = { width: 844, height: 390 };

test.use({ viewport: VERTICAL });

async function crear(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: /^Crear a / }).click();
  await expect(page.getByRole('heading', { name: /^Aquí está / })).toBeVisible();
}

/** Cuanto llena cada barra de vida, de 0 a 1. */
const vidas = (page: Page): Promise<number[]> =>
  page
    .locator('.vida-relleno')
    .evaluateAll((barras) => barras.map((b) => new DOMMatrix(getComputedStyle(b).transform).a));

test('girar el teléfono en pausa o al acabar no deja los botones sin pelea', async ({
  browser,
  page,
}) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  // Alguien con quien pelear.
  const otro = await browser.newContext();
  await crear(await otro.newPage());
  await otro.close();
  await crear(page);
  const { brutes } = (await (await page.request.get('/api/me')).json()) as {
    brutes: { slug: string }[];
  };
  await page.goto(`/b/${brutes[0]!.slug}/arena`);
  await page.locator('.rejilla .tarjeta-boton').first().click();
  await page.getByRole('button', { name: /^Pelear contra / }).click();

  // En pausa: gira, y «Seguir» lleva la pelea hasta el final sin tocar nada mas.
  // La velocidad, antes de girar: despues repintaria la barra y taparia el fallo.
  await page.getByRole('button', { name: /^Velocidad/ }).click();
  await page.getByRole('button', { name: /^Velocidad/ }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.setViewportSize(TUMBADO);
  await page.getByRole('button', { name: 'Seguir' }).click();
  const final = page.getByRole('dialog', { name: /^(Ganaste|Perdiste)/ });
  await expect(final).toBeVisible({ timeout: 25_000 });
  expect(Math.min(...(await vidas(page)))).toBe(0);

  // Al acabar: gira, y el primer toque en «Ver otra vez» la empieza de nuevo.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.setViewportSize(VERTICAL);
  await page.getByRole('button', { name: 'Ver otra vez' }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await expect.poll(async () => Math.min(...(await vidas(page)))).toBeGreaterThan(0.3);

  // Y en pausa, «Ir al final» salta en la pelea que se ve.
  await page.setViewportSize(TUMBADO);
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await expect(final).toBeVisible();
  await expect.poll(async () => Math.min(...(await vidas(page)))).toBe(0);
  expect(errores).toEqual([]);
});
