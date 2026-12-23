import { expect, test, type Page } from '@playwright/test';
import type { Rankings } from '@camorra/shared';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** Subir a nivel 9 jugando no cabe en una prueba: las tablas se inventan, con mi peleon dentro. */
async function conTablas(page: Page, cambiar: (r: Rankings) => Rankings): Promise<void> {
  await page.route('**/api/rankings', async (ruta) => {
    const res = await ruta.fetch();
    await ruta.fulfill({ response: res, json: cambiar((await res.json()) as Rankings) });
  });
}

// Sin esto, una peticion a medias al acabar la prueba la da por fallida.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

const boton = (page: Page, nombre: RegExp) =>
  page.getByRole('group', { name: 'Qué ranking ver' }).getByRole('button', { name: nombre });

test('cada tramo tiene su tabla, y la vista va en la direccion', async ({ page, context }) => {
  const csp = vigilarCSP(page);
  const nombre = `Tabla ${aleatorio()}`;
  const res = await context.request.post('/api/brutes', { data: { name: nombre, gender: 'male' } });
  expect(res.ok(), await res.text()).toBe(true);
  await conTablas(page, (r) => ({
    ...r,
    tramos: r.tramos.map((t) => ({
      ...t,
      participantes: t.id === 'bajo' ? 5 : 0,
      filas:
        t.id === 'bajo'
          ? r.mios.slice(0, 1).map((m) => ({ ...m, name: 'Otro', slug: 'otro', rank: 1, wins: 4 }))
          : [],
    })),
    mios: r.mios.map((m) => ({ ...m, rank: 7, wins: 1, losses: 2, faltan: 2 })),
  }));

  await page.goto('/ranking');
  // Se abre en la de mi peleon, con su fila aparte y lo que le falta.
  await expect(boton(page, /^Niveles 1-8/)).toHaveAttribute('aria-pressed', 'true');
  await expect(boton(page, /^Niveles 1-8/)).toContainText('a 2 del podio');
  await expect(boton(page, /^Nivel 9 o más$/)).toBeVisible();
  await expect(page.locator('.hoy-propia .rk-fila.mia')).toContainText(nombre);
  await expect(page.locator('.hoy-propia')).toContainText('a 2 victorias del podio');

  // La vacia lo dice y deja volver.
  await boton(page, /^Nivel 9 o más/).click();
  await expect(page.getByText('Nadie ha ganado todavía hoy. Estrena el día.')).toBeVisible();
  await expect(page.locator('.hoy-propia')).toHaveCount(0);

  // Con el teclado: el filtro no se mueve ni pierde el foco al cambiar de vista.
  const alto = async () => (await boton(page, /^De siempre/).boundingBox())?.y;
  const antes = await alto();
  await boton(page, /^De siempre/).press('Enter');
  await expect(page.locator('.rk-cabecera')).toBeVisible();
  await expect(boton(page, /^De siempre/)).toBeFocused();
  expect(await alto()).toBe(antes);
  await expect(page).toHaveURL(/\?ver=siempre$/);
  await expect(page.getByRole('heading', { name: 'Los más temidos' })).toBeVisible();
  await page.reload();
  await expect(boton(page, /^De siempre/)).toHaveAttribute('aria-pressed', 'true');

  await page.goBack();
  await expect(boton(page, /^Nivel 9 o más/)).toHaveAttribute('aria-pressed', 'true');
  await boton(page, /^Niveles 1-8/).click();
  await expect(page.getByRole('heading', { name: 'Niveles 1-8' })).toBeVisible();
  expect(csp).toEqual([]);
});

test('/ranking abierto al cerrar el dia pide la tabla nueva', async ({ page }) => {
  let cerrado = false;
  const cierre = Date.now() + 3000;
  await conTablas(page, (r) => {
    cerrado = Date.now() >= cierre;
    return {
      ...r,
      cierraA: cerrado ? r.cierraA : new Date(cierre).toISOString(),
      tramos: r.tramos.map((t) => ({ ...t, hasta: t.id === 'bajo' ? (cerrado ? 8 : 7) : null })),
    };
  });
  await page.goto('/ranking?ver=bajo');
  await expect(page.getByRole('heading', { name: 'Niveles 1-7' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Niveles 1-8' })).toBeVisible({ timeout: 15_000 });
});

test('la portada ensena la tabla del peleon elegido, y /ranking abre en ella', async ({
  page,
  context,
}) => {
  const [uno, dos] = [`Uno ${aleatorio()}`, `Dos ${aleatorio()}`];
  for (const name of [uno, dos]) {
    const res = await context.request.post('/api/brutes', { data: { name, gender: 'male' } });
    expect(res.ok(), await res.text()).toBe(true);
  }
  await conTablas(page, (r) => ({
    ...r,
    mios: r.mios.map((m) => ({ ...m, tramo: m.name === dos ? 'alto' : 'bajo' })),
  }));
  await page.goto('/');
  await page.getByRole('radio', { name: new RegExp(uno) }).check();
  await expect(page.getByRole('heading', { name: 'Niveles 1-8' })).toBeVisible();
  await page.getByRole('radio', { name: new RegExp(dos) }).check();
  await expect(page.getByRole('heading', { name: 'Nivel 9 o más' })).toBeVisible();
  await expect(page.locator('.hoy-propia')).toContainText(dos);

  await page.getByRole('link', { name: 'Ver rankings' }).click();
  await expect(boton(page, /^Nivel 9 o más/)).toHaveAttribute('aria-pressed', 'true');
});
