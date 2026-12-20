import { expect, test, type Browser, type Page } from '@playwright/test';

/** Un peleon con su enlace ya guardado, que es lo que deja pelear. */
async function crear(page: Page, prefijo: string): Promise<void> {
  await page.goto('/');
  const nombre = `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: 'Crear' }).click();
  await page.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Buscar pelea' })).toBeVisible();
}

/** Tres rivales de otros duenos y uno propio, ya en la arena. */
async function enLaArena(browser: Browser, width: number, height: number): Promise<Page> {
  const permissions = ['clipboard-read', 'clipboard-write'];
  for (let i = 0; i < 3; i++) {
    const otro = await browser.newContext({ permissions });
    await crear(await otro.newPage(), 'Rival');
    await otro.close();
  }
  const mio = await browser.newContext({ permissions, viewport: { width, height } });
  const page = await mio.newPage();
  await crear(page, 'Arena');
  await page.getByRole('link', { name: 'Buscar pelea' }).click();
  await expect(page.locator('.rivales .tarjeta-boton').nth(2)).toBeAttached();
  return page;
}

test('en el móvil, deslizar elige rival y solo el botón pelea', async ({ browser }) => {
  const page = await enLaArena(browser, 390, 844);
  const peleas: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST') peleas.push(r.url());
  });
  const nombres = await page.locator('.rivales .rival-nombre').allInnerTexts();
  const tarjetas = page.locator('.rivales .tarjeta-boton');
  const confirmar = (i: number) =>
    page.getByRole('button', { name: `Pelear contra ${nombres[i]}`, exact: true });

  // El primero ya viene elegido.
  await expect(confirmar(0)).toBeEnabled();
  await expect(tarjetas.nth(0)).toHaveAttribute('aria-pressed', 'true');

  await page.locator('.rivales').hover();
  await page.mouse.wheel(330, 0);
  await expect(confirmar(1)).toBeEnabled();
  await expect(tarjetas.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(tarjetas.nth(0)).toHaveAttribute('aria-pressed', 'false');

  // Con el teclado: las flechas cambian de rival y el Tab siguiente es el boton de pelear.
  await tarjetas.nth(1).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tarjetas.nth(2)).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: '3 de ' })).toHaveText(
    new RegExp(`^${nombres[2]}, `),
  );
  await page.keyboard.press('Tab');
  await expect(confirmar(2)).toBeFocused();

  expect(peleas).toEqual([]);
  await expect(page).toHaveURL(/\/arena$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fight\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(nombres[2] ?? '');
});

test('en el móvil el rival cabe entero, y «Mostrar más» sigue por el primero nuevo', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 360, 640);
  // Tandas completas a partir de un rival de verdad: crear doce costaria un minuto.
  let tanda = 0;
  let molde: object | undefined;
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const respuesta = await ruta.fetch();
    const json = (await respuesta.json()) as { opponents: object[] };
    // En la base de los e2e no hay gigantes: se copian del primer rival.
    molde ??= json.opponents[0];
    const t = ++tanda;
    const gigantes = ruta.request().url().includes('solo=gigantes');
    json.opponents = Array.from({ length: 6 }, (_, i) => ({
      ...molde,
      slug: `t${t}-${i}`,
      name: `${gigantes ? 'Gigante' : `Tanda${t}`} ${i + 1}`,
      // El caso mas alto: con sello de racha y marca de gigante.
      racha: 7,
      level: 4,
    }));
    await ruta.fulfill({ response: respuesta, json });
  });
  await page.reload();
  const tarjetas = page.locator('.rivales .tarjeta-boton');
  await expect(tarjetas).toHaveCount(6);
  await expect(tarjetas.first().locator('.marca-gigante')).toBeVisible();
  await expect(tarjetas.first().locator('.sello-racha')).toBeVisible();
  for (const [width, height] of [
    [667, 375],
    [390, 844],
    [360, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    const abajo = await tarjetas.first().evaluate((t) => t.getBoundingClientRect().bottom);
    const barra = await page.locator('.confirmar').evaluate((b) => b.getBoundingClientRect().top);
    expect.soft(abajo, `${width}x${height}`).toBeLessThanOrEqual(barra);
  }

  await page.getByRole('button', { name: 'Mostrar más' }).focus();
  await expect(page.getByRole('button', { name: 'Elige rival' })).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(tarjetas).toHaveCount(12);
  await expect(tarjetas.nth(6)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Pelear contra Tanda2 1' })).toBeEnabled();
  await expect(page.locator('.rivales-cuenta')).toHaveText('7 de 12');

  // Otra pestana empieza por el primero, y las tres caben con la cuenta en una linea.
  await page.getByRole('button', { name: 'Gigantes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pelear contra Gigante 1' })).toBeEnabled();
  await expect(page.locator('.rivales-cuenta')).toHaveText('1 de 6');
  const sobra = await page.locator('.pestanas').evaluate((p) => p.scrollWidth - p.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});

test('mientras buscan rival, la página ya ocupa su sitio, y el «?» explica las pestañas', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 390, 844);
  let soltar = () => {};
  const espera = new Promise<void>((listo) => (soltar = listo));
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await page.reload();
  await expect(page.locator('.rival-espera').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buscando…' })).toBeDisabled();
  // Medidas de la caja y no de la pantalla: la elegida baja 2 px sobre su canto.
  const caja = () =>
    page
      .locator('.rivales > .tarjeta')
      .first()
      .evaluate((t: HTMLElement) => [t.offsetTop, t.offsetLeft, t.offsetHeight]);
  const antes = await caja();

  await page.getByRole('button', { name: 'Qué es cada tipo de pelea' }).click();
  const ayuda = page.getByRole('dialog', { name: 'Tipos de pelea' });
  await expect(ayuda.getByRole('term')).toHaveText(['Rivales', 'Bots', 'Gigantes']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Qué es cada tipo de pelea' })).toBeFocused();

  soltar();
  await expect(page.getByRole('button', { name: /^Pelear contra / })).toBeEnabled();
  await expect(page.locator('.rival-espera')).toHaveCount(0);
  const despues = await caja();
  // Un par de pixeles de margen: las lineas sin texto no redondean igual.
  for (const [i, medida] of despues.entries())
    expect(Math.abs(medida - (antes[i] ?? 0)), `${antes} → ${despues}`).toBeLessThanOrEqual(2);
});

test('en escritorio sigue la rejilla, sin nadie elegido de entrada', async ({ browser }) => {
  const page = await enLaArena(browser, 1280, 800);
  const pelear = page.getByRole('button', { name: /^Pelear contra / });
  await expect(pelear).toHaveCount(0);
  await page.locator('.rivales .tarjeta-boton').nth(1).click();
  await expect(pelear).toBeEnabled();
});
