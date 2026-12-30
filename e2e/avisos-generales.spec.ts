import { expect, test } from '@playwright/test';
import { publicarAviso, quitarAviso } from '../apps/server/src/avisoGeneral.js';
import { prisma } from '../apps/server/src/db.js';

// Desde hace un rato: si el reloj salta un poco hacia atras, el aviso ya habia empezado.
const publicar = (texto: string) =>
  publicarAviso(texto, {
    desde: new Date(Date.now() - 60_000),
    hasta: new Date(Date.now() + 3_600_000),
  });

test.afterEach(() => prisma.aviso.deleteMany());
test.afterAll(() => prisma.$disconnect());

test('el aviso viene con la pagina, se cierra y no vuelve; uno nuevo si sale', async ({ page }) => {
  const texto = 'A medianoche cambia la competencia.';
  const primero = await publicar(texto);
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(new URL(r.url()).pathname));

  await page.goto('/ranking');
  const franja = page.locator('.franja');
  await expect(franja).toHaveText(texto);
  // Venia en el HTML: no hizo falta pedirlo.
  expect(pedidos).not.toContain('/api/aviso');

  await page.getByRole('button', { name: 'Cerrar el aviso' }).click();
  await expect(franja).toHaveCount(0);
  await expect(page.locator('#contenido')).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(franja).toHaveCount(0);

  await quitarAviso(primero.id);
  await publicar('Otro aviso.');
  await page.reload();
  await expect(franja).toHaveText('Otro aviso.');
});

test('con el juego abierto, el mantenimiento se dice y la pagina se arregla sola', async ({
  page,
}) => {
  // Una pagina que no pide la competencia: al ir a ella, falla.
  await page.goto('/legal');
  await page.route('**/api/**', (ruta) =>
    ruta.fulfill({ status: 503, contentType: 'text/html', body: '<!doctype html><p>Cerrado</p>' }),
  );
  await page.getByRole('link', { name: 'Competencia', exact: true }).click();
  const franja = page.locator('.franja');
  await expect(franja).toContainText('Estamos de mantenimiento');
  // No se puede cerrar: mientras dure, nada va a funcionar.
  await expect(franja.getByRole('button')).toHaveCount(0);

  const fallo = page.getByText('No se ha podido cargar la competencia de hoy.');
  await expect(fallo).toBeVisible();

  await page.unroute('**/api/**');
  await expect(franja).toHaveCount(0, { timeout: 15_000 });
  await expect(fallo).toHaveCount(0);
});

test('una direccion inventada da un 404 con su pagina', async ({ page }) => {
  const respuesta = await page.goto('/esto/no/existe');
  expect(respuesta?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Por aquí no hay nadie');
  await expect(page).toHaveTitle('Página no encontrada · Camorra');
  // El dibujo se mueve, salvo con menos movimiento.
  const dibujo = page.locator('.perdido img');
  const cuadro = async () => (await dibujo.screenshot()).toString('base64');
  const cargado = () =>
    expect.poll(() => dibujo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(600);
  await cargado();
  const primero = await cuadro();
  await expect.poll(cuadro).not.toBe(primero);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await cargado();
  const quieto = await cuadro();
  // Rascarse empieza nada mas cargar: en un segundo ya se habria movido.
  await page.waitForTimeout(1000);
  expect(await cuadro()).toBe(quieto);

  await page.getByRole('link', { name: 'Volver al principio' }).click();
  await expect(page).toHaveURL('/');
});
