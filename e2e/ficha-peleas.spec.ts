import { expect, test } from '@playwright/test';

test('la ficha enseña cinco peleas, y el resto en una lista que sigue abierta al volver', async ({
  page,
}) => {
  const creado = await page.request.post('/api/brutes', {
    data: { name: `Fichado ${Math.random().toString(36).slice(2, 7)}`, gender: 'male' },
  });
  const { brute } = (await creado.json()) as { brute: { slug: string } };
  // Dos paginas de historial inventadas: pelear de verdad da seis al dia.
  await page.route(`**/api/brutes/${brute.slug}/fights*`, async (ruta) => {
    const segunda = ruta.request().url().includes('cursor=');
    await ruta.fulfill({
      json: {
        fights: Array.from({ length: segunda ? 4 : 20 }, (_, i) => ({
          id: `${segunda ? 'b' : 'a'}${i}`,
          createdAt: new Date().toISOString(),
          opponent: { name: `Matasietesinespacioslargo${i}`, slug: `r${i}`, level: 3 },
          won: i % 2 === 0,
          atacaste: true,
          rachaCortada: null,
        })),
        nextCursor: segunda ? null : 'a19',
      },
    });
  });

  // Las de verdad vienen dentro del HTML: sin ellas, la web pide las inventadas.
  await page.route(`**/b/${brute.slug}`, async (ruta) => {
    const respuesta = await ruta.fetch();
    const html = await respuesta.text();
    await ruta.fulfill({ response: respuesta, body: html.replace('"ficha":', '"sin-ficha":') });
  });

  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(`/b/${brute.slug}`);
  const ficha = page.getByRole('region', { name: 'Peleas' });
  await expect(ficha.getByRole('listitem')).toHaveCount(5);
  // Un nombre largo no ensancha la pagina.
  const sobra = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await sobra()).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/ficha-360.png', fullPage: true });

  await ficha.getByRole('button', { name: 'Ver todas las peleas' }).click();
  const lista = page.getByRole('dialog', { name: /^Peleas de Fichado/ });
  await expect(lista.getByRole('listitem')).toHaveCount(20);
  await page.screenshot({ path: 'test-results/ficha-peleas-360.png' });
  await lista.getByRole('button', { name: 'Ver más peleas' }).click();
  await expect(lista.getByRole('listitem')).toHaveCount(24);
  await expect(lista.getByRole('link').nth(20)).toBeFocused();

  await lista.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/fight\/a0$/);
  await page.goBack();
  await expect(lista).toBeVisible();
  await lista.getByRole('button', { name: 'Cerrar' }).click();
  await expect(lista).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/b/${brute.slug}$`));

  await page.getByRole('button', { name: /pelea diaria por recluta/ }).click();
  await expect(page.getByRole('dialog', { name: 'Recluta gente' })).toBeVisible();
  await page.screenshot({ path: 'test-results/ficha-reclutar-360.png' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: 'test-results/ficha-1280.png', fullPage: true });
});
