import { expect, test } from '@playwright/test';
import { prisma } from '../apps/server/src/db.js';

test.use({ viewport: { width: 360, height: 740 } });

test('un arma se deja en casa desde la armeria y sigue asi al volver', async ({ page }) => {
  const nombre = `Manejo ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  const { slug } = await prisma.brute.update({
    where: { slug: nombre.toLowerCase().replace(' ', '-') },
    data: { weapons: ['chaira', 'verduguillo'] },
  });

  const armeria = page.getByRole('dialog', { name: 'Armería' });
  const casilla = armeria.getByRole('checkbox', { name: /^Llevar al combate/ });
  const abrir = async () => {
    await page.goto(`/b/${slug}`);
    await page.getByRole('button', { name: /Ver la armería/ }).click();
  };

  await abrir();
  // Al abrir se monta el muneco: sin GPU (CI) ocupa el navegador y esto se pinta tarde.
  await expect(armeria.getByText('Lleva 2 de 2 al combate.')).toBeVisible({ timeout: 20_000 });
  await armeria.getByRole('button', { name: 'Pica' }).click();
  await expect(casilla).toBeChecked();
  const guardado = page.waitForResponse((r) => r.url().endsWith('/manejo') && r.ok());
  await casilla.click();
  await guardado;
  await expect(armeria.getByText('Lleva 1 de 2 al combate.')).toBeVisible();

  await abrir();
  await armeria.getByRole('button', { name: 'Pica En casa' }).click();
  await expect(casilla).not.toBeChecked();
  // Si no se guarda, lo dice junto a la casilla y vuelve lo que habia.
  await page.route('**/manejo', (ruta) =>
    ruta.request().method() === 'POST'
      ? ruta.fulfill({ status: 500, json: { error: 'x' } })
      : ruta.continue(),
  );
  await casilla.click();
  await expect(armeria.getByRole('alert')).toHaveText(
    'No se guardó el cambio de Pica. Inténtalo otra vez.',
  );
  await expect(armeria.getByRole('alert')).toBeInViewport();
  await expect(casilla).not.toBeChecked();
  // La que no tiene no se puede llevar ni dejar.
  await armeria.getByRole('button', { name: /^Chuzo/ }).click();
  await expect(casilla).toBeHidden();
  await expect(armeria.getByRole('alert')).toBeHidden();
});

test('los fallos del servidor no pasan en silencio', async ({ page }) => {
  const nombre = `Fallos ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  const { slug } = await prisma.brute.update({
    where: { slug: nombre.toLowerCase().replace(' ', '-') },
    data: { weapons: ['chaira', 'verduguillo'] },
  });

  let cae = true;
  // El guardado no contesta hasta que se suelta: con una espera fija, en una maquina lenta
  // el fallo llegaba antes de tocar la otra arma, y tocarla borra el aviso.
  let soltar = () => {};
  const retenido = new Promise<void>((listo) => (soltar = listo));
  await page.route('**/manejo', async (ruta) => {
    if (!cae) return ruta.continue();
    if (ruta.request().method() === 'POST') await retenido;
    return ruta.fulfill({ status: 500, json: { error: 'x' } });
  });
  const armeria = page.getByRole('dialog', { name: 'Armería' });
  await page.goto(`/b/${slug}`);
  await page.getByRole('button', { name: /Ver la armería/ }).click();

  // Si no carga, se puede reintentar, y el foco no se pierde con el boton.
  const reintentar = armeria.getByRole('button', { name: 'Reintentar' });
  await expect(reintentar).toBeVisible({ timeout: 20_000 });
  cae = false;
  await reintentar.click();
  const cuenta = armeria.getByText('Lleva 2 de 2 al combate.');
  await expect(cuenta).toBeVisible();
  await expect(armeria.locator('.cuantas-lleva')).toBeFocused();

  // Con el guardado en marcha se toca otra arma: el fallo se dice igual, con su nombre.
  cae = true;
  await armeria.getByRole('button', { name: 'Pica' }).click();
  await armeria.getByRole('checkbox', { name: /^Llevar al combate/ }).click();
  await armeria.getByRole('button', { name: 'Afilador' }).click();
  await expect(armeria.getByRole('checkbox', { name: /Afilador/ })).toBeVisible();
  soltar();
  await expect(armeria.getByRole('alert')).toContainText('No se guardó el cambio de Pica.');
  // Tampoco se puede releer: vuelve igual a lo que habia guardado.
  await expect(cuenta).toBeVisible();
});

test('con tres mañas prendidas, la cuarta espera a que se apague otra', async ({ page }) => {
  const nombre = `Manas ${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: `Crear a ${nombre}` }).click();
  await expect(page.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
  const { slug } = await prisma.brute.update({
    where: { slug: nombre.toLowerCase().replace(' ', '-') },
    data: { skills: ['callo-viejo', 'mano-zurda', 'revire', 'trago-largo'] },
  });

  const armeria = page.getByRole('dialog', { name: 'Armería' });
  const casilla = armeria.getByRole('checkbox', { name: /^Llevar al combate/ });
  await page.goto(`/b/${slug}`);
  await page.getByRole('button', { name: /Ver la armería/ }).click();
  await armeria.getByRole('tab', { name: /Mañas/ }).click();
  await expect(armeria.getByText('Lleva 3 de 4 al combate.')).toBeVisible({ timeout: 20_000 });

  const cuarta = armeria.getByRole('button', { name: /Levantamuertos/ });
  await expect(cuarta).toContainText('Apagada');
  await cuarta.click();
  await expect(casilla).toBeDisabled();
  await expect(armeria.getByText('Apaga otra para prender esta.')).toBeVisible();

  await armeria.getByRole('button', { name: /Mano Zurda/ }).click();
  await casilla.click();
  // Al apagar una no se prende sola la que esperaba.
  await expect(armeria.getByText('Lleva 2 de 4 al combate.')).toBeVisible();
  await cuarta.click();
  const guardado = page.waitForResponse((r) => r.url().endsWith('/manejo') && r.ok());
  await casilla.click();
  await guardado;
  await expect(armeria.getByText('Lleva 3 de 4 al combate.')).toBeVisible();
  await expect(cuarta).not.toContainText('Apagada');
});
