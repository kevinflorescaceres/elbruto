import { expect, test, type Page } from '@playwright/test';
import { prisma } from '../apps/server/src/db.js';

test.use({ viewport: { width: 360, height: 740 } });

const MEJORA = [
  { type: 'stat', gains: { strength: 3 } },
  { type: 'weapon', id: 'cascote' },
];

/** Crea un peleon y lo deja con la subida a `level` pendiente. */
async function conSubida(
  page: Page,
  level: number,
  weapons: string[],
  extra: { armas?: string[]; recibida?: string },
): Promise<string> {
  const nombre = `Sube ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  const { slug } = await prisma.brute.update({
    where: { slug: nombre.toLowerCase().replace(' ', '-') },
    data: {
      level,
      weapons,
      endurance: 3,
      strength: 3,
      agility: 3,
      speed: 3,
      levelUpChoice: { create: { level, options: MEJORA, ...extra } },
    },
  });
  await page.goto(`/b/${slug}/level-up`);
  await expect(page.getByRole('heading', { name: `Nivel ${level}` })).toBeVisible();
  return slug;
}

test('a nivel 3 la pantalla enseña el arma que le tocó', async ({ page }) => {
  const slug = await conSubida(page, 3, ['porra'], { recibida: 'porra' });
  await expect(page.getByRole('heading', { name: 'Te ha tocado un arma: Porra' })).toBeVisible();
  const punto = page.getByRole('group', { name: 'Porra de Corchete: elige dónde va su punto' });
  const mejoras = page.getByRole('group', { name: 'Elige una mejora' });
  await mejoras.getByRole('button', { name: /^\+3 de Fuerza/ }).click();
  await expect(page.getByText('Falta elegir qué sube con Porra de Corchete.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Quedarme con/ })).toBeDisabled();
  // Al elegirla, la mejora de al lado se cuenta desde ahi.
  await punto.getByRole('button', { name: /^Fuerza 3 → 4/ }).click();
  await expect(mejoras).toContainText('Fuerza 4 → 7');
  await punto.getByRole('button', { name: /^Ritmo 3 → 4/ }).click();
  await expect(mejoras).toContainText('Fuerza 3 → 6');
  await page.getByRole('button', { name: 'Quedarme con +3 de Fuerza' }).click();
  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
  const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  expect(ahora).toMatchObject({ weapons: ['porra'], strength: 6, speed: 4 });
});

test('si la mejora también es un arma, cada una elige lo suyo', async ({ page }) => {
  const slug = await conSubida(page, 5, ['porra'], { armas: ['chaira', 'tranca'] });
  await page
    .getByRole('group', { name: 'Elige un arma' })
    .getByRole('button', { name: /Tranca/ })
    .click();
  await page
    .getByRole('group', { name: /^Tranca de Portón: elige dónde va su punto/ })
    .getByRole('button', { name: /^Aguante/ })
    .click();
  await page
    .getByRole('group', { name: 'Elige una mejora' })
    .getByRole('button', { name: /Camote/ })
    .click();
  // La tercera trae dos puntos.
  await expect(page.getByText('Falta elegir qué sube con Camote.')).toBeVisible();
  await page
    .getByRole('group', { name: /^Camote: elige dónde van sus 2 puntos/ })
    .getByRole('button', { name: /^Reflejos 3 → 5/ })
    .click();
  await page.getByRole('button', { name: 'Quedarme con Tranca de Portón y Camote' }).click();
  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
  const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  expect(ahora).toMatchObject({ endurance: 4, strength: 3, agility: 5, speed: 3 });
  expect(ahora.weapons).toEqual(['porra', 'tranca', 'cascote']);
});

test('los puntos de las armas de antes se reparten en la ficha, una vez', async ({ page }) => {
  const slug = await conSubida(page, 4, ['porra', 'chaira', 'vara'], {});
  await prisma.brute.update({
    where: { slug },
    data: { puntosPorRepartir: 4, levelUpChoice: { delete: true } },
  });
  await page.goto(`/b/${slug}`);
  await expect(page.getByText('Faltan 4 puntos por repartir')).toBeVisible();
  await page.getByRole('button', { name: /^Repartir los puntos de/ }).click();
  const hoja = page.getByRole('dialog', { name: 'Repartir puntos' });
  const guardar = hoja.getByRole('button', { name: 'Guardar' });
  const ritmo = hoja.getByRole('button', { name: 'Sumar 1 a Ritmo' });
  await ritmo.click();
  await ritmo.click();
  await ritmo.click();
  await hoja.getByRole('button', { name: 'Quitar 1 de Ritmo' }).click();
  await hoja.getByRole('button', { name: 'Sumar 1 a Aguante' }).click();
  await expect(hoja.getByText('Queda 1 por repartir.')).toBeVisible();
  await expect(guardar).toBeDisabled();
  await hoja.getByRole('button', { name: 'Sumar 1 a Fuerza' }).click();
  await expect(hoja.getByText('Listo, están todos.')).toBeVisible();
  // Sin puntos libres, sumar mas no hace nada.
  await ritmo.click({ force: true });
  await guardar.click();
  await expect(hoja).toBeHidden();
  await expect(page.getByText(/por repartir/)).toHaveCount(0);
  const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  expect(ahora).toMatchObject({
    endurance: 4,
    strength: 4,
    agility: 3,
    speed: 5,
    puntosPorRepartir: 0,
  });
});

test('a nivel 5 se elige arma y mejora, y no se confirma sin las dos', async ({ page }) => {
  const slug = await conSubida(page, 5, ['porra'], { armas: ['chaira', 'tranca'] });
  const armas = page.getByRole('group', { name: 'Elige un arma' });
  const mejoras = page.getByRole('group', { name: 'Elige una mejora' });
  await expect(armas.getByRole('button')).toHaveCount(2);

  await mejoras.getByRole('button', { name: /^\+3 de Fuerza/ }).click();
  await expect(page.getByText('Falta elegir el arma.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Quedarme con/ })).toBeDisabled();
  await expect(mejoras).toContainText('Fuerza 3 → 6');
  await armas.getByRole('button', { name: /Tranca/ }).click();
  await page
    .getByRole('group', { name: /^Tranca de Portón: elige/ })
    .getByRole('button', { name: /^Fuerza/ })
    .click();
  // La Tranca ya suma uno: la mejora se cuenta desde ahi, y otra arma seria la tercera.
  await expect(mejoras).toContainText('Fuerza 4 → 7');
  await expect(page.locator('.tus-cifras')).toContainText('Fuerza 4');
  await expect(mejoras).toContainText('+2 a elegir');
  await page.getByRole('button', { name: 'Quedarme con Tranca de Portón y +3 de Fuerza' }).click();

  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
  const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  expect(ahora.weapons).toEqual(['porra', 'tranca']);
  expect(ahora.strength).toBe(7);
});
