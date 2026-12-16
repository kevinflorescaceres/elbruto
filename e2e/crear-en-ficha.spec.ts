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
  await modal.getByRole('button', { name: 'Crear a Mio' }).click();
  await expect(modal).toBeHidden();
  await expect(abrir).toBeHidden();
});

test('quien ya juega crea otro en un modal, con un nombre propuesto', async ({ page }) => {
  await page.goto('/');
  // Llega recien: el formulario esta a la vista, sin modal.
  await page.getByRole('button', { name: 'Proponer uno' }).click();
  await expect(page.getByLabel('Nombre del peleón')).not.toHaveValue('');
  const primero = await page.getByLabel('Nombre del peleón').inputValue();
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${primero}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${primero}` })).toBeVisible();

  // Con uno solo no hay lista, pero si el boton.
  await page.goto('/');
  await page.getByRole('button', { name: 'Crear otro' }).click();
  const modal = page.getByRole('dialog', { name: 'Otro peleón' });
  await expect(modal.getByRole('textbox')).toBeFocused();

  // El nombre cogido se dice, y el aviso se va al cambiarlo.
  await modal.getByRole('textbox').fill(primero);
  await modal.getByRole('radio', { name: 'Mujer' }).click();
  const deElla = page.getByRole('dialog', { name: 'Otra peleona' });
  await deElla.getByRole('button', { name: `Crear a ${primero}` }).click();
  await expect(deElla.getByRole('alert')).toContainText('ya está cogido');
  await deElla.getByRole('button', { name: 'Proponer otro' }).click();
  await expect(deElla.getByRole('textbox')).not.toHaveValue(primero);
  await expect(deElla.getByRole('alert')).toHaveCount(0);

  const segundo = await deElla.getByRole('textbox').inputValue();
  await deElla.getByRole('button', { name: `Crear a ${segundo}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${segundo}` })).toBeFocused();

  await page.goto('/');
  const mios = page.getByRole('region', { name: 'Mis peleones' });
  await expect(mios.getByRole('button', { name: 'Crear otro' })).toBeVisible();

  // Tambien desde su pagina: al crearlo, la portada lo presenta.
  await page.goto('/mis-peleones');
  await page.getByRole('button', { name: 'Crear otro' }).click();
  await expect(modal.getByRole('textbox')).toBeFocused();
  await modal.getByRole('button', { name: 'Proponer uno' }).click();
  await expect(modal.getByRole('textbox')).not.toHaveValue('');
  const tercero = await modal.getByRole('textbox').inputValue();
  await modal.getByRole('radio', { name: 'Hombre' }).click();
  await modal.getByRole('button', { name: `Crear a ${tercero}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${tercero}` })).toBeFocused();
});
