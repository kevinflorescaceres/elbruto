import { expect, test } from '@playwright/test';
import { prisma } from '../apps/server/src/db.js';

test.use({ viewport: { width: 360, height: 740 } });

test('quien tenía mañas de más elige cuáles se quedan y vuelve a pelear', async ({ page }) => {
  const nombre = `Mañoso ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  // Como lo deja la migracion del motor 9.
  const { slug } = await prisma.brute.update({
    where: { slug: nombre.toLowerCase().replace('ñ', 'n').replace(' ', '-') },
    data: {
      level: 9,
      skills: ['pies-ligeros', 'callo-viejo', 'desjarrete', 'mano-zurda', 'trago-largo'],
      weapons: ['hachuela', 'chuzo'],
      endurance: 8,
      strength: 5,
      agility: 7,
      speed: 3,
      levelUpChoice: { create: { level: 9, options: [], dejarManas: true } },
    },
  });

  await page.goto(`/b/${slug}`);
  await expect(page.getByText('Tienes 5 mañas y ahora caben 3.')).toBeVisible();
  await page.getByRole('link', { name: 'Elegir mañas' }).click();

  const manas = page.getByRole('group', { name: 'Elige las 3 mañas que se quedan' });
  await expect(manas.getByRole('button')).toHaveCount(5);
  await expect(page.locator('.dejar-suben')).toHaveText(/Fuerza 5 → 7.*Ritmo 3 → 7/);
  await expect(page.getByText('Faltan 3 por elegir.')).toBeVisible();
  const confirmar = page.getByRole('button', { name: 'Quedarme con estas 3' });
  await expect(confirmar).toBeDisabled();

  await manas.getByRole('button', { name: /^Callo Viejo/ }).click();
  await manas.getByRole('button', { name: /^Mano Zurda/ }).click();
  await manas.getByRole('button', { name: /^Pies Ligeros/ }).click();
  await expect(page.getByText('Se van Zancadilla y Levantamuertos.')).toBeVisible();
  // Con las tres, para cambiar hay que soltar una.
  await expect(manas.getByRole('button', { name: /^Zancadilla/ })).toBeDisabled();
  await manas.getByRole('button', { name: /^Pies Ligeros/ }).click();
  await manas.getByRole('button', { name: /^Levantamuertos/ }).click();
  await expect(page.getByText('Se van Pies Ligeros y Zancadilla.')).toBeVisible();
  await confirmar.click();

  await expect(page).toHaveURL(new RegExp(`/b/${slug}$`));
  await expect(page.getByRole('button', { name: /Buscar pelea/ }).first()).toBeVisible();
  const ahora = await prisma.brute.findUniqueOrThrow({
    where: { slug },
    include: { levelUpChoice: true },
  });
  expect(ahora.skills).toEqual(['callo-viejo', 'mano-zurda', 'trago-largo']);
  expect(ahora).toMatchObject({ endurance: 8, strength: 7, agility: 7, speed: 7 });
  expect(ahora.levelUpChoice).toBeNull();
});
