import { expect, test, type Page } from '@playwright/test';
import { BASE } from './servidor.js';
import { SALUDO_VISTO, VISTA_VIEJA } from './vista.js';

/** Abre «Opina», lo cierra con la equis y cuenta los cuadros en que se ve a medio desvanecer. */
async function cerrarOpina(page: Page): Promise<{ aMedias: number; abierto: boolean }> {
  await page.getByRole('button', { name: 'Opina' }).first().click();
  const modal = page.getByRole('dialog', { name: '¿Qué te parece Camorra?' });
  await expect(modal).toBeVisible();
  await expect.poll(() => modal.evaluate((d) => d.getAnimations().length)).toBe(0);
  return modal.evaluate(async (d: HTMLDialogElement) => {
    d.querySelector<HTMLElement>('.modal-cerrar')!.click();
    let aMedias = 0;
    let abierto = true;
    const fin = performance.now() + 1000;
    while (performance.now() < fin && getComputedStyle(d).display !== 'none') {
      const opacidad = Number(getComputedStyle(d).opacity);
      if (opacidad > 0.02 && opacidad < 0.98) {
        aMedias++;
        abierto &&= d.open;
      }
      await new Promise(requestAnimationFrame);
    }
    return { aMedias, abierto };
  });
}

async function crear(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: /^Crear a / }).click();
  await expect(page.getByRole('heading', { name: /^Aquí está / })).toBeVisible();
}

test('un modal se desvanece antes de cerrarse', async ({ page }) => {
  await page.goto('/legal');
  const { aMedias, abierto } = await cerrarOpina(page);
  // Basta un cuadro a medias: cuantos salen depende de lo rapida que sea la maquina (en CI, 2).
  expect(aMedias).toBeGreaterThan(0);
  // Abierto hasta el final: cerrado, solo Chromium lo deja a la vista, y Firefox lo quita de golpe.
  expect(abierto).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // El foco vuelve a quien lo abrio.
  await expect(page.getByRole('button', { name: 'Opina' }).first()).toBeFocused();
});

test('con menos movimiento se cierra en el acto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/legal');
  expect((await cerrarOpina(page)).aMedias).toBe(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('ver la pelea otra vez la empieza con el foco en la barra', async ({ browser, page }) => {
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
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ver otra vez' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.reproductor button:not(:disabled)').first()).toBeFocused();
});

test.describe('con novedades sin ver', () => {
  test.use({
    storageState: {
      cookies: [],
      origins: [{ origin: BASE, localStorage: [VISTA_VIEJA, SALUDO_VISTO] }],
    },
  });

  test('recargar a medio cerrar no pierde el aviso', async ({ page }) => {
    await page.goto('/legal');
    const modal = page.getByRole('dialog', { name: 'Novedades' });
    await expect(modal).toBeVisible();
    const recarga = page.waitForEvent('load');
    await modal.evaluate((d) => {
      d.querySelector<HTMLElement>('.modal-cerrar')!.click();
      window.location.reload();
    });
    await recarga;
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('camorra:novedades-vista')))
      .not.toBe(VISTA_VIEJA.value);
  });
});
