import { expect, test, type Page } from '@playwright/test';

/** Los controles de la pelea: el hilo de avance, pausar tocando o con el espacio, y la velocidad. */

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

/** Pelea con el primero que salga y devuelve mi peleon y uno que no pelea. */
async function pelear(page: Page): Promise<{ mio: string; otra: Page }> {
  const otra = await (await page.context().browser()!.newContext()).newPage();
  await crear(otra);
  const mio = await crear(page);
  await page.goto(`/b/${mio}/arena`);
  await page.locator('.rejilla .tarjeta-boton').first().click();
  await page.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(page).toHaveURL(/\/fight\//);
  return { mio, otra };
}

const hilo = (page: Page) => page.getByRole('slider', { name: 'Avance de la pelea' });
const segundo = async (page: Page): Promise<number> => Number(await hilo(page).inputValue());

test('la pelea se pausa al tocarla y con el espacio', async ({ page }) => {
  await pelear(page);
  const pausa = page.getByRole('button', { name: 'Pausa' });
  const seguir = page.getByRole('button', { name: 'Seguir' });
  await expect(pausa).toBeEnabled();

  await page.locator('.lienzo-combate').click();
  await expect(seguir).toBeVisible();
  const parada = await segundo(page);
  await page.waitForTimeout(300);
  expect(await segundo(page)).toBe(parada);

  // El foco sigue en el titulo, al que va al llegar: el espacio no desplaza la pagina.
  await page.keyboard.press('Space');
  await expect(pausa).toBeVisible();
  await expect.poll(() => segundo(page)).toBeGreaterThan(parada);

  // Sobre un boton, el espacio es del boton.
  await page.getByRole('button', { name: 'En texto' }).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#combate-texto')).toBeVisible();
  await expect(pausa).toBeVisible();
});

test('el hilo vuelve atrás, sigue al soltarlo y llega al final', async ({ page }) => {
  await pelear(page);
  await page.getByRole('button', { name: 'Ir al final' }).click();
  const final = page.getByRole('dialog', { name: /^(Ganaste|Perdiste)/ });
  await expect(final).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(final).toBeHidden();
  const total = await segundo(page);

  // Del final hacia atras, soltando fuera del hilo.
  const caja = (await hilo(page).boundingBox())!;
  const y = caja.y + caja.height - 7;
  await page.mouse.move(caja.x + caja.width - 7, y);
  await page.mouse.down();
  await page.mouse.move(caja.x + caja.width * 0.3, y, { steps: 5 });
  await expect(page.getByRole('button', { name: 'Ir al final' })).toBeVisible();
  const cogido = await segundo(page);
  expect(cogido).toBeGreaterThan(total * 0.2);
  expect(cogido).toBeLessThan(total * 0.4);
  await page.waitForTimeout(300);
  expect(await segundo(page)).toBe(cogido);
  await page.mouse.move(caja.x + caja.width * 0.3, y - 80);
  await page.mouse.up();
  await expect.poll(() => segundo(page)).toBeGreaterThan(cogido);

  // En pausa, una flecha salta y se queda ahi.
  await page.getByRole('button', { name: 'Pausa' }).click();
  const antes = await segundo(page);
  await hilo(page).focus();
  await page.keyboard.press('ArrowLeft');
  const despues = await segundo(page);
  expect(despues).toBeCloseTo(Math.max(0, antes - 5), 0);
  await expect(page.getByRole('button', { name: 'Seguir' })).toBeVisible();

  // Y hasta el canto de la derecha acaba la pelea.
  await page.keyboard.press('End');
  await expect(final).toBeVisible();
});

test('la velocidad se recuerda y la flecha lleva a cada uno a lo suyo', async ({ page }) => {
  const { mio, otra } = await pelear(page);
  await page.getByRole('button', { name: /^Velocidad por 1/ }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Velocidad por 2/ })).toBeVisible();
  await expect(page.locator('.volver a')).toHaveAttribute('href', `/b/${mio}`);

  // Un tercero, que no pelea en ella.
  await otra.context().clearCookies();
  await otra.goto(page.url());
  await expect(otra.getByRole('group', { name: 'Controles del combate' })).toBeVisible();
  await expect(otra.locator('.volver a')).toHaveAttribute('href', '/');
  await otra.context().close();
});

test('la primera vez, el hilo no adelanta cuánto falta', async ({ page }) => {
  await pelear(page);
  const linea = () =>
    hilo(page).evaluate((campo) => getComputedStyle(campo).getPropertyValue('--linea').trim());
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeEnabled();
  await page.mouse.move(0, 0);
  await expect.poll(linea).toBe('transparent');
  // Tampoco sale Opina, que distrae.
  const opina = page.locator('.opinar-barra');
  await expect(opina).toBeHidden();

  // Con el raton encima, sale.
  const caja = (await hilo(page).boundingBox())!;
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height - 7);
  await expect.poll(linea).not.toBe('transparent');
  await page.mouse.move(0, 0);
  await expect.poll(linea).toBe('transparent');

  // Y en pausa; al seguir se esconde.
  await page.keyboard.press('Space');
  await expect.poll(linea).not.toBe('transparent');
  await page.keyboard.press('Space');
  await expect.poll(linea).toBe('transparent');

  // Vista entera, ya no hay nada que esconder.
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await expect(page.getByRole('dialog', { name: /^(Ganaste|Perdiste)/ })).toBeVisible();
  await expect(opina).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  // Cerrado el final, llega Opina, y ya no se va.
  await expect(opina).toBeVisible();
  // Con su grupo: el modal, al cerrarse, tiene otro igual.
  const controles = page.getByRole('group', { name: 'Controles del combate' });
  await controles.getByRole('button', { name: 'Ver otra vez' }).click();
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeVisible();
  await expect(opina).toBeVisible();
  await page.mouse.move(0, 0);
  await expect.poll(linea).not.toBe('transparent');
});
