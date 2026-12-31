import { expect, type Page, test } from '@playwright/test';
import { createBrute, RANGOS_APARIENCIA } from '../packages/engine/src/index.js';
import { prisma } from '../apps/server/src/db.js';

const unico = (prefijo: string) => `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;
const guardado = (slug: string) =>
  prisma.brute.findUniqueOrThrow({
    where: { slug },
    select: { appearance: true, cambioAspecto: true },
  });

async function llenar(page: Page, nombre: string): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
}

async function crear(page: Page, nombre: string): Promise<string> {
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  return createBrute(nombre).slug;
}

const editor = (page: Page) => page.getByRole('dialog', { name: 'Su aspecto' });
const pregunta = (page: Page) => page.getByRole('dialog', { name: '¿Queda así?' });

test('al crear se elige el aspecto, y sobrevive a cambiar de nombre', async ({ page }) => {
  await page.goto('/');
  // Sin nombre no hay de quien partir: lo dice y lleva alli.
  await page.getByRole('button', { name: 'Personalizar aspecto' }).click();
  await expect(page.getByText('Ponle un nombre primero.')).toBeVisible();
  await expect(page.getByLabel('Nombre del peleón')).toBeFocused();

  await llenar(page, unico('Antes'));
  await page.getByRole('button', { name: 'Personalizar aspecto' }).click();
  await editor(page).getByRole('button', { name: 'Pelo' }).click();
  await editor(page).getByRole('radio', { name: 'Calvo' }).check();
  await editor(page).getByRole('radio', { name: 'Barba larga' }).check();
  await editor(page).getByRole('button', { name: 'Cuerpo' }).click();
  await editor(page).getByRole('radio', { name: 'Mujer' }).check();
  // Sin barba para ella, y al volver sigue la suya.
  await editor(page).getByRole('button', { name: 'Pelo' }).click();
  await expect(editor(page).getByRole('radio', { name: 'Coleta alta' })).toBeChecked();
  await expect(editor(page).getByRole('radio', { name: 'Barba larga' })).toHaveCount(0);
  await editor(page).getByRole('button', { name: 'Cuerpo' }).click();
  await editor(page).getByRole('radio', { name: 'Hombre' }).check();
  await editor(page).getByRole('button', { name: 'Listo' }).click();
  await expect(editor(page)).toHaveCount(0);

  const nombre = unico('Elegido');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  const slug = await crear(page, nombre);
  expect(await guardado(slug)).toMatchObject({
    appearance: { hair: 5, beard: 5, gender: 'male' },
    cambioAspecto: false,
  });

  await page.goto(`/b/${slug}`);
  await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cambiar aspecto' })).toHaveCount(0);
});

test('lo elegido se conserva aunque se vea igual que el del primer nombre', async ({ page }) => {
  const parecido = (() => {
    for (;;) {
      const nombre = unico('Igual');
      const { appearance } = createBrute(nombre, 'male');
      if (appearance.hair === 5 && appearance.beard === 5) return nombre;
    }
  })();
  await llenar(page, parecido);
  await page.getByRole('button', { name: 'Personalizar aspecto' }).click();
  await editor(page).getByRole('button', { name: 'Pelo' }).click();
  await editor(page).getByRole('radio', { name: 'Rapado' }).check();
  await editor(page).getByRole('radio', { name: 'Calvo' }).check();
  await editor(page).getByRole('button', { name: 'Listo' }).click();
  await expect(editor(page)).toHaveCount(0);

  const nombre = (() => {
    for (;;) {
      const otro = unico('Otro');
      if (createBrute(otro, 'male').appearance.hair !== 5) return otro;
    }
  })();
  await page.getByLabel('Nombre del peleón').fill(nombre);
  expect(await guardado(await crear(page, nombre))).toMatchObject({
    appearance: { hair: 5, beard: 5 },
    cambioAspecto: false,
  });
});

test('volver al del nombre, o cerrar sin «Listo», no gasta el cambio', async ({ page }) => {
  const nombre = unico('Suyo');
  await llenar(page, nombre);
  const abrir = page.getByRole('button', { name: 'Personalizar aspecto' });
  await abrir.click();
  await editor(page).getByRole('button', { name: 'Todo al azar' }).click();
  await editor(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(abrir).toBeFocused();
  await expect(page.getByRole('button', { name: 'Volver al del nombre' })).toHaveCount(0);

  await abrir.click();
  await editor(page).getByRole('button', { name: 'Todo al azar' }).click();
  await editor(page).getByRole('button', { name: 'Listo' }).click();
  await expect(editor(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Volver al del nombre' }).click();

  const slug = await crear(page, nombre);
  expect(await guardado(slug)).toEqual({
    appearance: createBrute(nombre).appearance,
    cambioAspecto: true,
  });
});

test('la ficha pinta el aspecto nuevo sin recargar', async ({ page }) => {
  // Quieto: el lienzo no respira y se puede comparar.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const nombre = unico('Pinta');
  await llenar(page, nombre);
  const slug = await crear(page, nombre);
  await page.goto(`/b/${slug}`);
  const lienzo = page.locator('.ficha-escena .escena-lienzo.listo canvas');
  await expect(lienzo).toBeVisible();
  await page.waitForTimeout(300);
  const antes = await lienzo.screenshot();

  await page.getByRole('button', { name: 'Cambiar aspecto' }).click();
  await editor(page).getByRole('radio', { name: 'Mujer' }).check();
  await editor(page).getByRole('button', { name: 'Guardar' }).click();
  await page.waitForTimeout(600);
  await pregunta(page).getByRole('button', { name: 'Que quede así' }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect.poll(async () => (await lienzo.screenshot()).equals(antes)).toBe(false);
  const cambiado = await lienzo.screenshot();

  await page.reload();
  await expect(lienzo).toBeVisible();
  await expect.poll(async () => (await lienzo.screenshot()).equals(cambiado)).toBe(true);
});

test('desde la ficha, su dueno lo cambia una sola vez', async ({ page, browser }) => {
  const nombre = unico('Ficha');
  await llenar(page, nombre);
  const slug = await crear(page, nombre);

  const ajeno = await (await browser.newContext()).newPage();
  await ajeno.goto(`/b/${slug}`);
  await expect(ajeno.getByRole('heading', { name: nombre })).toBeVisible();
  await expect(ajeno.getByRole('button', { name: 'Cambiar aspecto' })).toHaveCount(0);
  await ajeno.context().close();

  await page.goto(`/b/${slug}`);
  const abrir = page.getByRole('button', { name: 'Cambiar aspecto' });
  await abrir.click();
  await expect(editor(page).getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await editor(page).getByRole('button', { name: 'Todo al azar' }).click();
  await editor(page).getByRole('button', { name: 'Cara' }).click();
  await editor(page).getByRole('radio', { name: 'Parche' }).check();
  // «Al azar» puede haber sacado ya la mellada, que se marca despues.
  await editor(page).getByRole('radio', { name: 'Seria' }).check();
  // Un doble toque no lo confirma de golpe.
  await editor(page).getByRole('button', { name: 'Guardar' }).dblclick();
  await page.waitForTimeout(700);
  await expect(pregunta(page).getByText('Solo puedes cambiarlo esta vez.')).toBeVisible();
  expect((await guardado(slug)).cambioAspecto).toBe(true);
  // Esc cierra solo la pregunta, y el foco vuelve a «Guardar».
  await page.keyboard.press('Escape');
  await expect(pregunta(page)).toHaveCount(0);
  await expect(editor(page).getByRole('button', { name: 'Guardar' })).toBeFocused();
  await editor(page).getByRole('radio', { name: 'Mellada' }).check();
  await editor(page).getByRole('button', { name: 'Guardar' }).click();
  await page.waitForTimeout(600);
  await pregunta(page).getByRole('button', { name: 'Que quede así' }).click();

  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByText(`Listo, ${nombre} se queda así.`)).toBeFocused();
  expect(await guardado(slug)).toMatchObject({
    appearance: { mark: 4, mouth: 3, gender: 'male' },
    cambioAspecto: false,
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
  await expect(abrir).toHaveCount(0);
});

test('si ya se gasto en otra pestaña, lo dice', async ({ page }) => {
  const nombre = unico('Doble');
  await llenar(page, nombre);
  const slug = await crear(page, nombre);
  await page.goto(`/b/${slug}`);
  await page.getByRole('button', { name: 'Cambiar aspecto' }).click();
  await editor(page).getByRole('button', { name: 'Todo al azar' }).click();
  await page.request.post(`/api/brutes/${slug}/appearance`, {
    data: { ...RANGOS_APARIENCIA, gender: 'female' },
  });
  await editor(page).getByRole('button', { name: 'Guardar' }).click();
  await page.waitForTimeout(600);
  await pregunta(page).getByRole('button', { name: 'Que quede así' }).click();
  await expect(pregunta(page).getByRole('alert')).toHaveText('Este peleón ya cambió de aspecto');
});

test('mientras guarda no se cierra ni se cambia nada', async ({ page }) => {
  const nombre = unico('Lento');
  await llenar(page, nombre);
  const slug = await crear(page, nombre);
  await page.goto(`/b/${slug}`);
  await page.getByRole('button', { name: 'Cambiar aspecto' }).click();
  await editor(page).getByRole('button', { name: 'Todo al azar' }).click();
  let falla = true;
  await page.route('**/api/brutes/*/appearance', async (ruta) => {
    await new Promise((r) => setTimeout(r, 800));
    if (falla) await ruta.abort();
    else await ruta.continue();
  });
  const guardar = async () => {
    await editor(page).getByRole('button', { name: 'Guardar' }).click();
    // El reloj del equipo puede retroceder entre los dos toques: no cuenta como doble toque.
    await page.evaluate(() => {
      const ahora = Date.now;
      Date.now = () => ahora() - 5000;
    });
    await page.waitForTimeout(600);
    await pregunta(page).getByRole('button', { name: 'Que quede así' }).click();
    await expect(pregunta(page).getByRole('button', { name: 'Guardando…' })).toBeFocused();
  };

  await guardar();
  await page.keyboard.press('Escape');
  await expect(pregunta(page).getByRole('alert')).toContainText('No se ha podido guardar');
  await pregunta(page).getByRole('button', { name: 'Seguir cambiando' }).click();
  await expect(editor(page).getByRole('button', { name: 'Guardar' })).toBeFocused();
  // El error de antes no vuelve con la pregunta.
  await editor(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(pregunta(page).getByRole('heading')).toBeFocused();
  await expect(pregunta(page).getByRole('alert')).toHaveCount(0);
  // Arrepentirse vale desde el primer momento.
  await pregunta(page).getByRole('button', { name: 'Seguir cambiando' }).click();

  falla = false;
  await guardar();
  await pregunta(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(editor(page)).toBeVisible();
  await expect(page.getByText(`Listo, ${nombre} se queda así.`)).toBeFocused();
});

test('tumbado y con zoom se ve al menos una fila de muestras', async ({ page }) => {
  await llenar(page, unico('Bajo'));
  await page.getByRole('button', { name: 'Personalizar aspecto' }).click();
  for (const [width, height] of [
    [740, 360],
    [640, 400],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [solapa, opcion] of [
      ['Cuerpo', 'Mujer'],
      ['Cara', 'Ancha'],
      ['Ropa', 'Mandil'],
    ] as const) {
      await editor(page).getByRole('button', { name: solapa }).click();
      await expect(
        editor(page).getByRole('radio', { name: opcion }).first(),
        `${solapa} a ${width}x${height}`,
      ).toBeInViewport({ ratio: 1 });
    }
  }
});

test('cada fila dice lo que lleva puesto y se sortea sola', async ({ page }) => {
  await llenar(page, unico('Fila'));
  await page.getByRole('button', { name: 'Personalizar aspecto' }).click();
  await editor(page).getByRole('button', { name: 'Pelo', exact: true }).click();
  const peinado = editor(page).getByRole('group', { name: 'Peinado' });
  const color = editor(page).getByRole('group', { name: 'Color' });
  const puesto = (fila: typeof peinado) => fila.getByRole('radio', { checked: true });
  const antes = await puesto(peinado).getAttribute('aria-label');
  const colorAntes = await puesto(color).getAttribute('aria-label');

  await editor(page).getByRole('button', { name: 'Peinado al azar' }).click();
  await expect(puesto(peinado)).not.toHaveAttribute('aria-label', antes ?? '');
  const ahora = await puesto(peinado).getAttribute('aria-label');
  await expect(peinado.getByText(ahora ?? '', { exact: true })).toBeVisible();
  // Lo demas no se mueve.
  await expect(puesto(color)).toHaveAttribute('aria-label', colorAntes ?? '');
});
