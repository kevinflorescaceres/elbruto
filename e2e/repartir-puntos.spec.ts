import { expect, type Page, test } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { prisma } from '../apps/server/src/db.js';

async function conPuntos(page: Page, puntos: number): Promise<string> {
  const nombre = `Puntos ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  const { slug } = createBrute(nombre);
  await prisma.brute.update({ where: { slug }, data: { puntosPorRepartir: puntos } });
  return slug;
}

async function repartir(page: Page, puntos: number): Promise<void> {
  const hoja = page.getByRole('dialog', { name: 'Repartir puntos' });
  for (let i = 0; i < puntos; i++)
    await hoja.getByRole('button', { name: 'Sumar 1 a Fuerza' }).click();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toHaveCount(0);
}

const quedan = async (slug: string) =>
  (await prisma.brute.findUniqueOrThrow({ where: { slug } })).puntosPorRepartir;

test('los puntos de las armas se reparten desde Mis peleones', async ({ page }) => {
  const slug = await conPuntos(page, 2);
  await page.goto('/mis-peleones');
  const boton = page.getByRole('button', { name: /^Repartir los puntos de/ });
  await boton.click();
  await repartir(page, 2);
  await expect(boton).toHaveCount(0);
  expect(await quedan(slug)).toBe(0);
});

test('y al elegir rival, sin cerrar la arena', async ({ page }) => {
  const slug = await conPuntos(page, 1);
  await page.goto(`/b/${slug}/arena`);
  const arena = page.getByRole('dialog', { name: 'Elige rival' });
  const boton = arena.getByRole('button', { name: /^Repartir los puntos de/ });
  await boton.click();
  await repartir(page, 1);
  await expect(boton).toHaveCount(0);
  await expect(arena).toBeVisible();
  expect(await quedan(slug)).toBe(0);
});
