import { expect, test, type Locator, type Page } from '@playwright/test';

const ALT = 'Rosca la Brava y Matías Puñetas se pegan en la plaza';

test('en el móvil, la pelea y «Crear» caben en la primera pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('img', { name: ALT })).toBeVisible();
  const caja = await page.getByRole('button', { name: 'Crear' }).boundingBox();
  if (caja === null) throw new Error('El boton no se ve');
  // 698 px es donde empezaba con el formulario fuera del cartel.
  expect(caja.y).toBeLessThan(698);
  expect(caja.y + caja.height).toBeLessThanOrEqual(844);
});

/** La pose de los dos: cambia mientras se pegan. */
const pose = (page: Page) =>
  page
    .locator('[data-parte="torso"]')
    .evaluateAll((t) => t.map((x) => x.getAttribute('transform')));

test('se pegan hasta que se para, y al borrar el nombre vuelven los de la casa', async ({
  page,
}) => {
  await page.goto('/');
  const pelea = page.getByRole('img', { name: ALT });
  await expect(pelea).toBeVisible();
  const antes = await pose(page);
  await expect.poll(() => pose(page)).not.toEqual(antes);
  await page.getByRole('button', { name: 'Parar la pelea' }).click();
  const quieta = await pose(page);
  await page.waitForTimeout(400);
  expect(await pose(page)).toEqual(quieta);
  await expect(page.getByRole('button', { name: 'Reanudar la pelea' })).toBeVisible();

  const campo = page.getByLabel('Nombre del peleón');
  await campo.fill('Chirlo');
  await expect(pelea).toHaveCount(0);
  await campo.fill('');
  await expect(pelea).toBeVisible();
});

test('con menos movimiento, la pelea sale quieta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Reanudar la pelea' })).toBeVisible();
  const antes = await pose(page);
  await page.waitForTimeout(400);
  expect(await pose(page)).toEqual(antes);
});

test('en anchos de escritorio, los dos caben a la derecha del cartel', async ({ page }) => {
  for (const width of [960, 1057, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const papel = await page.locator('.hero-cartel').boundingBox();
    const [uno, otro] = await Promise.all(
      [0, 1].map((i) => page.locator('.hero-nombre').nth(i).boundingBox()),
    );
    if (papel == null || uno == null || otro == null) throw new Error('No se ven');
    expect(uno.x).toBeGreaterThan(papel.x + papel.width);
    expect(otro.x + otro.width).toBeLessThan(width);
  }
});

test('debajo: la mejora se prueba, las dudas se abren y el final lleva al nombre', async ({
  page,
}) => {
  await page.goto('/');
  const mejora = page.getByRole('group', { name: 'Ejemplo de mejora' }).getByRole('button');
  await expect(mejora).toHaveCount(2);
  // El arma dice tambien los puntos que trae.
  await expect(mejora.last()).toContainText(/ · \+1 de (Fuerza|Reflejos|Ritmo|Aguante)/);
  await mejora.first().click();
  await expect(mejora.first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByText('¿Hace falta cuenta?').click();
  await expect(page.getByText('La cuenta es opcional')).toBeVisible();
  await page.getByRole('button', { name: 'Ponerle nombre' }).click();
  await expect(page.getByLabel('Nombre del peleón')).toBeFocused();
});

test('con un enlace de reclutamiento sale quien recluta, no la pelea', async ({
  page,
  browser,
}) => {
  const maestro = `Maestro ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(maestro);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: 'Crear' }).click();
  const ficha = await page.getByRole('link', { name: 'Ver su ficha' }).getAttribute('href');
  const slug = ficha?.split('/').at(-1) ?? '';

  const recluta = await (await browser.newContext()).newPage();
  // Mientras llega quien recluta tampoco asoma la pelea.
  let soltar = (): void => undefined;
  const espera = new Promise<void>((listo) => {
    soltar = listo;
  });
  await recluta.route(`**/api/brutes/${slug}`, async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await recluta.goto(`/reclutar/${slug}`);
  await expect(recluta.getByText('Buscando a quien te recluta…')).toBeVisible();
  await expect(recluta.locator('.hero-escena')).toBeVisible();
  await expect(recluta.getByRole('img', { name: ALT })).toHaveCount(0);
  soltar();
  await expect(recluta.getByRole('heading', { level: 1 })).toHaveText(`Te recluta ${maestro}`);
  await expect(recluta.locator('.hero-nombre').first()).toHaveText(maestro);
  await expect(recluta.getByRole('img', { name: ALT })).toHaveCount(0);
});

test('en un móvil corto, lo que falta se dice junto al campo y a la vista', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  const campo = page.getByLabel('Nombre del peleón');
  const sexo = page.getByRole('radiogroup', { name: 'Sexo' });
  const caja = async (que: Locator) => {
    const c = await que.boundingBox();
    if (c === null) throw new Error('No se ve');
    return { arriba: c.y, abajo: c.y + c.height };
  };
  await campo.fill("O'Brien");
  await page.getByRole('button', { name: 'Crear' }).click();
  const malo = await caja(page.getByText(/no vale/));
  expect(malo.arriba).toBeGreaterThanOrEqual((await caja(campo)).abajo);
  expect(malo.abajo).toBeLessThanOrEqual((await caja(sexo)).arriba);
  expect(malo.abajo).toBeLessThanOrEqual(640);

  await campo.fill('Chirlo');
  await page.getByRole('button', { name: 'Crear' }).click();
  const falta = await caja(page.getByText('Elige si es hombre o mujer.'));
  expect(falta.arriba).toBeGreaterThanOrEqual((await caja(sexo)).abajo);
  expect(falta.abajo).toBeLessThanOrEqual(640);
});
