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
  await expect(page.getByText('+1 de Fuerza, ya sumado')).toBeVisible();
  await page.getByRole('button', { name: /^\+3 de Fuerza/ }).click();
  await page.getByRole('button', { name: 'Quedarme con +3 de Fuerza' }).click();
  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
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
  // La Tranca ya suma uno: la mejora se cuenta desde ahi, y otra arma seria la tercera.
  await expect(mejoras).toContainText('Fuerza 4 → 7');
  await expect(page.locator('.tus-cifras')).toContainText('Fuerza 4');
  await expect(mejoras).toContainText('+2 de Reflejos');
  await page.getByRole('button', { name: 'Quedarme con Tranca de Portón y +3 de Fuerza' }).click();

  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
  const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  expect(ahora.weapons).toEqual(['porra', 'tranca']);
  expect(ahora.strength).toBe(7);
});
