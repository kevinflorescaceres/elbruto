import { expect, test, type Page } from '@playwright/test';

/** El combate cuando algo no va: sin lienzo, sin reproductor o con el movimiento reducido. */

async function crear(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: /^Crear a / }).click();
  await expect(page.getByRole('heading', { name: /^Aquí está / })).toBeVisible();
}

const mio = async (page: Page): Promise<string> => {
  const { brutes } = (await (await page.request.get('/api/me')).json()) as {
    brutes: { slug: string }[];
  };
  return brutes[0]!.slug;
};

/** Pelea con el primero que salga, tras asegurarse de que hay alguien. */
async function pelear(page: Page): Promise<void> {
  const otro = await page.context().browser()!.newContext();
  await crear(await otro.newPage());
  await otro.close();
  await crear(page);
  await page.goto(`/b/${await mio(page)}/arena`);
  await page.locator('.rejilla .tarjeta-boton').first().click();
  await page.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(page).toHaveURL(/\/fight\//);
}

/** El texto a la vista, sin controles muertos, y el final a un toque. */
async function comprobarSinEscena(page: Page): Promise<void> {
  const barra = page.getByRole('group', { name: 'Controles del combate' });
  await expect(page.locator('#combate-texto')).toBeVisible();
  await expect(page.locator('.lienzo-combate')).toHaveCount(0);
  await expect(barra.getByRole('button')).toHaveText([/Resultado/, /En texto/]);
  // No se abre solo: taparia el texto, que aqui es la pelea.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Algo fallo: Opina ya esta, sin esperar al final.
  await expect(page.locator('.opinar-barra')).toBeVisible();

  await barra.getByRole('button', { name: 'Resultado' }).click();
  const final = page.getByRole('dialog', { name: /^(Ganaste|Perdiste)/ });
  await expect(final).toBeVisible();
  await expect(final.getByText(/de experiencia/)).toBeVisible();
  await expect(final.getByRole('button', { name: 'Ver otra vez' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(barra.getByRole('button', { name: 'Resultado' })).toBeFocused();
}

test('si el navegador no dibuja, la pelea va en texto y tiene final', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
    OffscreenCanvas.prototype.getContext = () => null;
  });
  await pelear(page);
  await expect(page.getByRole('alert')).toContainText('no puede dibujar');
  await comprobarSinEscena(page);
});

test('si no se puede bajar el reproductor, la pelea va en texto y tiene final', async ({
  page,
}) => {
  await pelear(page);
  // Entrando directo: al venir de la ficha ya estaba bajado, que su escena usa el mismo archivo.
  await page.route(/\/FightPlayer-[^/]*\.js/, (ruta) => ruta.abort());
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  await comprobarSinEscena(page);
});

test('con movimiento reducido, el botón invita a ver la pelea y no a seguirla', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pelear(page);
  await page.getByRole('button', { name: 'Ver la pelea' }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await expect(page.getByRole('button', { name: 'Seguir' })).toBeVisible();
});

test('con el teclado, el estreno del final no deja un foco invisible', async ({ page }) => {
  await pelear(page);
  // Hasta el final sin saltar, que es cuando hay estreno.
  await page.getByRole('button', { name: /^Velocidad/ }).click();
  await page.getByRole('button', { name: /^Velocidad/ }).click();
  const final = page.locator('.fin-modal[open]');
  await expect(final).toBeVisible({ timeout: 45_000 });
  await expect(final).toHaveClass(/fin-estreno/);
  // «Cerrar» y el primero de abajo, que a medio estreno aun no se veia.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(final.locator('.modal-pie :focus')).toHaveCount(1);
  expect(await final.evaluate((modal) => getComputedStyle(modal).clipPath)).toBe('none');
});

test('pulsar un botón mientras el final entra no lo mueve de sitio', async ({ page }) => {
  await pelear(page);
  await page.getByRole('button', { name: 'Ir al final' }).click();
  const final = page.locator('.fin-modal[open]');
  const boton = final.getByRole('button', { name: 'Ver otra vez' });
  await boton.waitFor();
  // La entrada, parada casi al empezar: el toque cae siempre a medias.
  const paradas = await final.evaluate((modal) => {
    const entradas = modal.getAnimations();
    for (const entrada of entradas) {
      entrada.pause();
      entrada.currentTime = 20;
    }
    return entradas.length;
  });
  expect(paradas).toBeGreaterThan(0);
  const antes = (await boton.boundingBox())!;
  await page.mouse.move(antes.x + antes.width / 2, antes.y + 3);
  await page.mouse.down();
  await expect(boton).toBeFocused();
  expect((await boton.boundingBox())!.y).toBeCloseTo(antes.y, 0);
  await page.mouse.up();
  await expect(final).toBeHidden();
});
