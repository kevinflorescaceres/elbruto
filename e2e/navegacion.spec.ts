/** La barra y el pie: quien llega, donde se esta, a donde va el foco y lo que hay en cada pagina. */
import { expect, test, type Page } from '@playwright/test';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

async function crear(page: Page): Promise<string> {
  const res = await page.request.post('/api/brutes', {
    data: { name: `Navega ${aleatorio()}`, gender: 'male' },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return ((await res.json()) as { brute: { slug: string } }).brute.slug;
}

test('quien llega no tiene navegación: entra desde la barra y el resto está en el pie', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByLabel('Nombre del peleón')).toBeVisible();
  const barra = page.getByRole('banner');
  await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
  await expect(barra.getByRole('link')).toHaveText(['Camorra', 'Entrar']);
  const pie = page.getByRole('navigation', { name: 'Pie' });
  await expect(pie.getByRole('link')).toHaveText([
    'Mis peleones',
    'Competencia',
    'Ranking',
    'Mis logros',
    'Opciones',
    'Entrar o crear cuenta',
    'Cómo se juega',
    'Glosario',
    'Novedades',
    '2 contra 2',
    'Condiciones y privacidad',
    'Escríbenos',
  ]);

  await barra.getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  // Fuera de la portada, como todos.
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();

  // Con un peleon, la portada ya lleva la suya y el pie corto.
  await crear(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Las peleas de hoy' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  await expect(pie).toHaveCount(0);
});

test('las condiciones y el contacto están al final de todas las páginas', async ({ page }) => {
  const slug = await crear(page);
  for (const ruta of [
    '/',
    '/ranking',
    '/ranking/hoy',
    '/competencia',
    `/b/${slug}`,
    '/cuenta',
    '/2v2',
    '/no-hay',
  ]) {
    await page.goto(ruta);
    const pie = page.getByRole('contentinfo');
    await expect(pie.getByRole('link'), ruta).toHaveText([
      'Condiciones y privacidad',
      'Escríbenos',
    ]);
  }
  // En el telefono, lo que va fijo abajo no los tapa.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const ruta of ['/ranking', `/b/${slug}`]) {
    await page.goto(ruta);
    const enlace = page.getByRole('contentinfo').getByRole('link', { name: 'Escríbenos' });
    await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(
        () =>
          enlace.evaluate((a) => {
            const c = a.getBoundingClientRect();
            return a.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2));
          }),
        { message: ruta },
      )
      .toBe(true);
  }
});

test('la barra dice dónde estás, y al navegar el foco pasa al contenido', async ({ page }) => {
  const slug = await crear(page);
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await page.goto(`/b/${slug}`);
  await expect(nav.getByRole('link', { name: 'Mis peleones' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  // Recien cargada, el foco no se toca.
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  const x = async () => (await nav.getByRole('link', { name: 'Ranking' }).boundingBox())?.x;
  const enFicha = await x();

  const ayuda = nav.getByRole('button', { name: 'Ayuda' });
  await ayuda.focus();
  await page.keyboard.press('Enter');
  await nav.getByRole('link', { name: 'Glosario' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Glosario' })).toBeVisible();
  await expect(page.locator('#contenido')).toBeFocused();
  await expect(ayuda).toHaveAttribute('aria-current', 'true');
  // De una pagina ancha a una estrecha, los enlaces no se mueven.
  expect(await x()).toBe(enFicha);

  await page.goto('/ranking');
  await expect(nav.getByRole('link', { name: 'Ranking' })).toHaveAttribute('aria-current', 'true');
});

test('en el móvil se tabula en el orden en que se ve', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ranking');
  await expect(page.getByRole('button', { name: 'Menú' })).toBeVisible();
  const equis = await page
    .locator('.barra-superior')
    .locator('.marca, .opinar-barra, .boton-menu')
    .evaluateAll((piezas) => piezas.map((p) => p.getBoundingClientRect().x));
  expect(equis).toEqual([...equis].sort((a, b) => a - b));
});
