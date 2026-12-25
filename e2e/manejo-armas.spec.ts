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
  // Con el raton encima la letra quedaba del color del fondo.
  await expect(armeria.getByRole('tab', { name: /Mañas/ })).toHaveCSS('color', 'rgb(36, 31, 28)');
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

test('se elige con qué empieza y cuánto cambia, y los puños cuentan si se marcan', async ({
  page,
}) => {
  const nombre = `Partida ${Math.random().toString(36).slice(2, 7)}`;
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
  const frase = armeria.locator('.como-las-usa .como-frase');
  const empieza = armeria.getByRole('group', { name: 'Empieza con' });
  const cual = armeria.getByRole('group', { name: 'Con cuál empieza' });
  const cambia = armeria.getByRole('group', { name: 'Cambia de arma' });
  const abrir = async () => {
    await page.goto(`/b/${slug}`);
    await page.getByRole('button', { name: /Ver la armería/ }).click();
  };
  const alGuardar = async (accion: () => Promise<unknown>) => {
    const guardado = page.waitForResponse(
      (r) => r.url().endsWith('/manejo') && r.request().method() === 'POST' && r.ok(),
    );
    await accion();
    await guardado;
  };

  await abrir();
  await expect(frase).toHaveText('Empieza con una al azar y cambia a veces', { timeout: 20_000 });
  await expect(empieza).toBeHidden();
  await frase.click();
  await expect(cambia.getByRole('radio', { name: 'A veces' })).toBeChecked();
  await expect(cual).toBeHidden();
  // Con `click`: `check` exige la marca en el acto, y llega unos milisegundos despues del toque.
  await alGuardar(() => empieza.getByRole('radio', { name: 'Una fija' }).click());
  await alGuardar(() => cual.getByRole('radio', { name: 'Pica' }).click());
  await alGuardar(() => cambia.getByRole('radio', { name: 'Nunca' }).click());
  await expect(frase).toHaveText('Empieza con Pica y nunca cambia');

  await abrir();
  await expect(frase).toHaveText('Empieza con Pica y nunca cambia', { timeout: 20_000 });

  // Con una sola no hay entre que elegir, y no sale.
  await armeria.getByRole('button', { name: 'Pica' }).click();
  await alGuardar(() => casilla.click());
  await expect(frase).toBeHidden();

  // Los punos cuentan. La que se quedo en casa ya no es la primera: empieza con la mejor.
  await armeria.getByRole('button', { name: 'Puños' }).click();
  await expect(casilla).not.toBeChecked();
  await alGuardar(() => casilla.click());
  await expect(armeria.getByText('Lleva 1 de 2 al combate, y los puños.')).toBeVisible();
  await expect(frase).toHaveText('Empieza con la mejor y nunca cambia');
  await frase.click();
  await alGuardar(() => empieza.getByRole('radio', { name: 'Una fija' }).click());
  await alGuardar(() => cual.getByRole('radio', { name: 'Puños' }).click());
  await abrir();
  await expect(frase).toHaveText('Empieza a puños y nunca cambia', { timeout: 20_000 });

  // En el escritorio se ven todas: una regla del selector de peleones escondia de la sexta en adelante.
  await prisma.brute.update({
    where: { slug },
    data: {
      weapons: ['chaira', 'verduguillo', 'jifero', 'chuzo', 'tranca', 'garrafa', 'cuchillos'],
    },
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await abrir();
  await frase.click();
  // Siete: la Pica sigue en casa y los puños cuentan.
  await expect(cual.getByRole('radio')).toHaveCount(7);
  for (const pieza of await cual.locator('label').all()) await expect(pieza).toBeVisible();
});
