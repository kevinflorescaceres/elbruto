import { expect, test, type Page } from '@playwright/test';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

async function crear(pagina: Page, ruta: string, nombre: string): Promise<void> {
  await pagina.goto(ruta);
  await pagina.getByLabel('Nombre del peleón').fill(nombre);
  await pagina.getByRole('radio', { name: 'Hombre' }).click();
  await pagina.getByRole('button', { name: 'Crear' }).click();
  await expect(pagina.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
}

test('mis peleones: se ve el unico que tienes y a quien ha reclutado', async ({ browser }) => {
  const mia = await (await browser.newContext()).newPage();
  const otra = await (await browser.newContext()).newPage();
  const csp = [mia, otra].map(vigilarCSP);
  const maestro = `Maestro ${aleatorio()}`;
  const recluta = `Recluta ${aleatorio()}`;

  await crear(mia, '/', maestro);
  const ficha = await mia.getByRole('link', { name: 'Ver su ficha' }).getAttribute('href');
  const slug = (ficha ?? '').replace('/b/', '');

  // Desde el menu, que en el escritorio va en linea.
  await mia.getByRole('navigation').getByRole('link', { name: 'Mis peleones' }).click();
  await expect(mia).toHaveURL(/\/mis-peleones$/);
  await expect(mia.getByRole('heading', { level: 1, name: 'Mis peleones' })).toBeVisible();
  await expect(mia.getByRole('main').getByText(maestro).first()).toBeVisible();
  await expect(mia.getByText('Todavía no has reclutado a nadie.', { exact: false })).toBeVisible();

  await crear(otra, `/reclutar/${slug}`, recluta);

  // Recargar entra por el servidor: la ruta existe tambien alli.
  expect((await mia.reload())?.status()).toBe(200);
  const reclutados = mia.getByRole('region', { name: 'Reclutados' });
  await expect(reclutados.getByText(`Lo reclutó ${maestro}`)).toBeVisible();

  // Y en la ficha del maestro, con su nombre. De ella se sale a los tuyos o a la portada.
  await mia.goto(`/b/${slug}`);
  const salidas = mia.getByRole('navigation', { name: 'Ruta' });
  await expect(salidas.getByRole('link')).toHaveText(['La calle', 'Mis peleones']);
  await expect(salidas.getByRole('link', { name: 'La calle' })).toHaveAttribute('href', '/');
  await salidas.getByRole('link', { name: 'Mis peleones' }).click();
  await expect(mia).toHaveURL(/\/mis-peleones$/);
  await mia.goBack();
  await expect(mia.getByText('1 reclutado.')).toBeVisible();
  await mia.getByRole('link', { name: `${recluta} (nivel 1)` }).click();
  await expect(mia).toHaveURL(/\/b\/recluta/);
  // El recluta no es mio: de su ficha solo se vuelve a la portada.
  await expect(mia.getByRole('link', { name: '← La calle' })).toBeVisible();
  await expect(mia.getByRole('navigation', { name: 'Ruta' })).toHaveCount(0);

  for (const vigia of csp) expect(vigia).toEqual([]);
});

test('con un nombre largo la barra sigue en una fila', async ({ page }) => {
  await crear(page, '/', `Maximiliano Wgrande${aleatorio()}`);
  for (const width of [768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const marca = await page.locator('.marca-con-sello').boundingBox();
    const opina = await page.locator('.opinar-barra').boundingBox();
    const centro = (c: typeof marca): number => (c === null ? NaN : c.y + c.height / 2);
    expect(Math.abs(centro(marca) - centro(opina)), `a ${width} px`).toBeLessThan(4);
    expect((opina?.x ?? Infinity) + (opina?.width ?? 0)).toBeLessThanOrEqual(width);
  }
});

test('lo de menos prioridad va en «Más», y al fondo del menu en el movil', async ({ page }) => {
  await page.goto('/ranking');
  // La pagina llega en su trozo: hasta entonces la barra es la del esqueleto, y se cambia entera.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const mas = nav.getByRole('button', { name: /^Más/ });
  const glosario = nav.getByRole('link', { name: 'Glosario' });

  await expect(glosario).toBeHidden();
  await mas.click();
  await expect(glosario).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(glosario).toBeHidden();
  await expect(mas).toBeFocused();
  await mas.click();
  await glosario.click();
  await expect(page).toHaveURL(/\/glosario$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(glosario).toBeHidden();

  await page.setViewportSize({ width: 320, height: 640 });
  await nav.getByRole('button', { name: /^Menú/ }).click();
  await expect(mas).toBeHidden();
  const enlaces = await nav.getByRole('link').allTextContents();
  expect(enlaces.slice(-3).map((t) => t.split('\n')[0]?.replace(/ \(.*/, '').trim())).toEqual([
    '2v2',
    'Glosario',
    'Novedades',
  ]);
});
