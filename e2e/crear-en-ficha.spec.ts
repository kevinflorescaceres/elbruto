import { expect, test } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, prisma } from '../apps/server/src/db.js';

test('sin peleon, la ficha ajena deja crear el tuyo en un modal', async ({ page }) => {
  const b = createBrute(`Rival ${Math.random().toString(36).slice(2, 7)}`, 'male');
  const keeper = await prisma.keeper.create({ data: {} });
  await prisma.brute.create({
    data: {
      name: b.name,
      slug: b.slug,
      keeperId: keeper.id,
      level: 1,
      xp: 0,
      endurance: b.endurance,
      strength: b.strength,
      agility: b.agility,
      speed: b.speed,
      weapons: b.weapons,
      skills: b.skills,
      pets: b.pets,
      appearance: asJson(b.appearance),
    },
  });

  await page.goto(`/b/${b.slug}`);
  const abrir = page.getByRole('button', { name: 'Crear el mío' });
  await abrir.click();
  const modal = page.getByRole('dialog', { name: 'Tu peleón' });
  await expect(modal).toBeVisible();
  // Es un formulario: el foco va al campo, no al titulo.
  await expect(modal.getByRole('textbox')).toBeFocused();

  // Se cierra con la equis y se puede volver a abrir.
  await modal.getByRole('button', { name: 'Cerrar' }).click();
  await expect(modal).toBeHidden();
  await abrir.click();
  await expect(modal).toBeVisible();

  await modal.getByRole('textbox').fill(`Mio ${Math.random().toString(36).slice(2, 7)}`);
  await modal.getByRole('radio', { name: 'Hombre' }).click();
  await modal.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(modal).toBeHidden();
  await expect(abrir).toBeHidden();
});
