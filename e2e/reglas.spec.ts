import { expect, test } from '@playwright/test';
import { vigilarCSP } from './csp.js';

test('las reglas se encuentran desde el menu y desde los «?»', async ({ page, context }) => {
  const csp = vigilarCSP(page);
  const nombre = `Regla ${Math.random().toString(36).slice(2, 7)}`;
  const res = await context.request.post('/api/brutes', { data: { name: nombre, gender: 'male' } });
  const { slug } = ((await res.json()) as { brute: { slug: string } }).brute;
  await page.setViewportSize({ width: 360, height: 740 });
  const titulo = page.getByRole('heading', { level: 1, name: 'Cómo se juega' });

  await page.goto('/');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Cómo se juega' }).first().click();
  await expect(titulo).toBeVisible();
  // Nada se sale por el lado en el telefono.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

  await page.getByRole('link', { name: 'Subir', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Al subir de nivel' })).toBeInViewport();

  await page.goto('/competencia');
  await page.getByRole('button', { name: 'Cómo se sube en la tabla' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Ver todas las reglas' }).click();
  await expect(page).toHaveURL(/\/como-se-juega#competencia$/);
  await expect(page.getByRole('heading', { name: 'La competencia del día' })).toBeInViewport();

  // Desde dentro del modal de la arena: se cierran los dos.
  await page.goto(`/b/${slug}/arena`);
  await page.getByRole('button', { name: 'Qué es cada tipo de pelea' }).click();
  await page.getByRole('link', { name: 'Ver cuánta da cada uno' }).click();
  await expect(page).toHaveURL(/\/como-se-juega#experiencia$/);
  await expect(page.getByRole('heading', { name: 'La experiencia' })).toBeInViewport();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(csp).toEqual([]);
});
