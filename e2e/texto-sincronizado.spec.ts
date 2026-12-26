import { expect, test, type Page } from '@playwright/test';

/** La pelea en texto va con la escena: destaca el turno que se ve y salta al que se toca. */

async function crear(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: /^Crear a / }).click();
  await expect(page.getByRole('heading', { name: /^Aquí está / })).toBeVisible();
}

test.use({ viewport: { width: 390, height: 844 } });

test('el texto destaca el turno que se ve y, al tocar otro, la pelea va a él', async ({
  browser,
  page,
}) => {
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

  // Abierto en cuanto se puede, a menudo con la escena aun montandose: sigue abierto al llegar.
  await page.getByRole('button', { name: 'En texto' }).click();
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeEnabled();
  const texto = page.locator('#combate-texto');
  await expect(texto).toBeVisible();
  const actual = texto.locator('[aria-current]');
  await expect(actual).toHaveCount(1);

  // La escena y la lista, a la vez en la pantalla.
  await expect(page.locator('.lienzo-combate')).toBeInViewport({ ratio: 0.8 });
  await expect(texto.locator('.log')).toBeInViewport({ ratio: 0.9 });

  await page.getByRole('button', { name: 'Pausa' }).click();
  const turnos = texto.locator('.transcripcion li');
  const cuantos = await turnos.count();
  const hilo = page.getByRole('slider', { name: 'Avance de la pelea' });
  const segundo = async (): Promise<number> => Number(await hilo.inputValue());

  // Hacia delante y hacia atras: en pausa, se queda en ese turno.
  await turnos
    .nth(cuantos - 2)
    .getByRole('button')
    .click();
  await expect(turnos.nth(cuantos - 2)).toHaveAttribute('aria-current', 'step');
  const tarde = await segundo();
  await expect(page.getByRole('button', { name: 'Seguir' })).toBeVisible();
  await turnos.first().getByRole('button').click();
  await expect(turnos.first()).toHaveAttribute('aria-current', 'step');
  await expect(actual).toHaveCount(1);
  expect(await segundo()).toBeLessThan(tarde);
  await expect(turnos.first()).toBeInViewport();

  // Al seguir, el destacado avanza solo.
  await page.getByRole('button', { name: 'Seguir' }).click();
  await expect(turnos.first()).not.toHaveAttribute('aria-current', 'step', { timeout: 10_000 });
});
