import { expect, test, type Page } from '@playwright/test';
import type { Ranking } from '@camorra/shared';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** Un ranking inventado con estos niveles, de mayor a menor. */
async function conNiveles(page: Page, niveles: number[]): Promise<void> {
  await page.route('**/api/ranking', async (ruta) => {
    const res = await ruta.fetch();
    const { brutes } = (await res.json()) as Ranking;
    const inventados = niveles.flatMap((level, i) =>
      brutes.slice(0, 1).map((b) => ({
        ...b,
        level,
        rank: i + 1,
        name: `Peleon ${i + 1}`,
        slug: `peleon-${i + 1}`,
        wins: 90 - i,
        losses: 1,
        racha: i === 1 ? 5 : null,
      })),
    );
    await ruta.fulfill({ response: res, json: { brutes: inventados, total: niveles.length } });
  });
}

test.beforeEach(async ({ context }) => {
  const data = { name: `Fila ${aleatorio()}`, gender: 'male' };
  const res = await context.request.post('/api/brutes', { data });
  expect(res.ok(), await res.text()).toBe(true);
});
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

test('el de siempre: el primero con su retrato y los demas por nivel', async ({ page }) => {
  await conNiveles(page, [12, 11, 11, 9]);
  // Con las direcciones de antes, lo mismo.
  for (const url of ['/ranking', '/ranking?ver=siempre', '/ranking?ver=bajo']) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Ranking histórico' })).toBeVisible();
    await expect(page.locator('.jefe')).toContainText('Peleon 1');
    await expect(page.locator('main h2')).toHaveText(['Peleon 1', 'Nivel 11', 'Nivel 9']);
  }
  const jefe = page.locator('.jefe');
  await expect(jefe).toHaveAttribute('href', '/b/peleon-1');
  await expect(jefe.locator('dl')).toHaveText(/nivel\s*12\s*ganadas\s*90\s*perdidas\s*1/);
  await expect(page.locator('main').getByRole('group')).toHaveCount(0);

  const filas = page.locator('.rk-panel .rk-fila');
  await expect(filas).toHaveCount(3);
  await expect(filas.first()).toContainText('89 ganadas');
  await expect(filas.first()).toContainText('1 perdida');
  await expect(filas.first().getByRole('img', { name: /5/ })).toBeVisible();
  await expect(filas.first()).not.toContainText('Nivel');
  // Mi mejor peleon, aparte.
  await expect(page.locator('.rk-propia')).toContainText('Tu peleón');
});

test('con uno solo, el retrato y ningun grupo', async ({ page }) => {
  await conNiveles(page, [3]);
  await page.goto('/ranking');
  await expect(page.locator('.jefe')).toBeVisible();
  await expect(page.locator('.rk-panel')).toHaveCount(0);
});

test('las caras se dibujan al acercarse: cincuenta de golpe frenaban el telefono', async ({
  page,
}) => {
  await conNiveles(
    page,
    Array.from({ length: 50 }, () => 5),
  );
  await page.goto('/ranking');
  const filas = page.locator('.rk-panel .rk-fila');
  await expect(filas).toHaveCount(49);
  await expect(filas.first().locator('.cara svg')).toBeVisible();
  await expect(filas.last().locator('.cara svg')).toHaveCount(0);
  await filas.last().scrollIntoViewIfNeeded();
  await expect(filas.last().locator('.cara svg')).toBeVisible();
});

test('el de hoy cuenta las defensas, y se pasa de uno a otro por las pestañas', async ({
  page,
  browser,
}) => {
  const crear = async (contexto: typeof page.request, name: string) => {
    const res = await contexto.post('/api/brutes', { data: { name, gender: 'male' } });
    return ((await res.json()) as { brute: { slug: string } }).brute.slug;
  };
  const otro = await browser.newContext();
  const mio = await crear(page.request, `Mio ${aleatorio()}`);
  const suyo = await crear(otro.request, `Suyo ${aleatorio()}`);
  const pelea = await otro.request.post(`/api/brutes/${suyo}/fights`, {
    data: { opponentSlug: mio },
  });
  expect(pelea.ok(), await pelea.text()).toBe(true);
  const { won } = (await pelea.json()) as { won: boolean };
  await otro.close();

  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await nav.getByRole('link', { name: 'Ranking' }).click();
  await expect(page).toHaveURL(/\/ranking\/hoy$/);
  await expect(page.getByRole('heading', { name: 'Ranking de hoy' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Ranking' })).toHaveAttribute('aria-current', 'page');
  // Gane quien gane, sale el que gano: si fue el mio, defendiendo.
  const fila = page.locator(`main a[href="/b/${won ? suyo : mio}"]`).first();
  await expect(fila).toContainText('1 ganada');
  await expect(fila).toContainText('0 perdidas');

  const pestanas = page.getByRole('navigation', { name: 'Qué ranking ver' });
  await pestanas.getByRole('link', { name: 'Histórico' }).click();
  await expect(page).toHaveURL(/\/ranking$/);
  await expect(pestanas.getByRole('link', { name: 'Histórico' })).toBeFocused();
  await expect(pestanas.locator('[aria-current="page"]')).toHaveText(['Histórico']);
  await pestanas.getByRole('link', { name: 'Hoy' }).click();
  await expect(page).toHaveURL(/\/ranking\/hoy$/);
});
