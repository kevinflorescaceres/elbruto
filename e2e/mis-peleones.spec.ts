import { expect, test, type Page } from '@playwright/test';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

async function crear(pagina: Page, ruta: string, nombre: string): Promise<void> {
  await pagina.goto(ruta);
  await pagina.getByLabel('Nombre del peleón').fill(nombre);
  await pagina.getByRole('radio', { name: 'Hombre' }).click();
  await pagina.getByRole('button', { name: 'Crear' }).click();
  await expect(pagina.getByRole('heading', { name: `Aquí está ${nombre}` })).toBeVisible();
}

test('mis peleones: se ve el unico que tienes y a quien ha reclutado', async ({ browser }) => {
  const mia = await (await browser.newContext()).newPage();
  const otra = await (await browser.newContext()).newPage();
  const csp = [mia, otra].map(vigilarCSP);
  const maestro = `Maestro ${aleatorio()}`;
  const recluta = `Recluta ${aleatorio()}`;

  await crear(mia, '/', maestro);
  const ficha = await mia.getByRole('link', { name: 'Ver su ficha' }).getAttribute('href');
  const slug = (ficha ?? '').replace('/b/', '');

  // Desde el menu, que en el escritorio va en linea.
  await mia.getByRole('navigation').getByRole('link', { name: 'Mis peleones' }).click();
  await expect(mia).toHaveURL(/\/mis-peleones$/);
  await expect(mia.getByRole('heading', { level: 1, name: 'Mis peleones' })).toBeVisible();
  await expect(mia.getByRole('main').getByText(maestro).first()).toBeVisible();
  await expect(mia.getByText('Todavía no has reclutado a nadie.', { exact: false })).toBeVisible();

  await crear(otra, `/reclutar/${slug}`, recluta);

  // Recargar entra por el servidor: la ruta existe tambien alli.
  expect((await mia.reload())?.status()).toBe(200);
  const reclutados = mia.getByRole('region', { name: 'Reclutados' });
  await expect(reclutados.getByText(`Lo reclutó ${maestro}`)).toBeVisible();

  // Y en la ficha del maestro, con su nombre. De ella se sale a los tuyos o a la portada.
  await mia.goto(`/b/${slug}`);
  const salidas = mia.getByRole('navigation', { name: 'Ruta' });
  await expect(salidas.getByRole('link')).toHaveText(['La calle', 'Mis peleones']);
  await expect(salidas.getByRole('link', { name: 'La calle' })).toHaveAttribute('href', '/');
  await salidas.getByRole('link', { name: 'Mis peleones' }).click();
  await expect(mia).toHaveURL(/\/mis-peleones$/);
  await mia.goBack();
  await mia.getByRole('button', { name: /1 recluta .*Reclutar/ }).click();
  const reclutar = mia.getByRole('dialog', { name: 'Recluta gente' });
  await expect(reclutar.getByText(`/reclutar/${slug}`)).toBeVisible();
  await expect(reclutar.getByText('1 reclutado.')).toBeVisible();
  await reclutar.getByRole('link', { name: `${recluta} (nivel 1)` }).click();
  await expect(mia).toHaveURL(/\/b\/recluta/);
  await expect(mia.getByRole('dialog')).toHaveCount(0);
  // El recluta no es mio: de su ficha solo se vuelve a la portada.
  await expect(mia.getByRole('link', { name: '← La calle' })).toBeVisible();
  await expect(mia.getByRole('navigation', { name: 'Ruta' })).toHaveCount(0);

  for (const vigia of csp) expect(vigia).toEqual([]);
});

test('con muchos se ven por tandas, y todas las tarjetas miden lo mismo', async ({ page }) => {
  await crear(page, '/', `Fila ${aleatorio()}`);
  const creados = await Promise.all(
    Array.from({ length: 13 }, () =>
      page.request.post('/api/brutes', { data: { name: `Fila ${aleatorio()}`, gender: 'male' } }),
    ),
  );
  for (const r of creados) expect(r.ok(), await r.text()).toBe(true);

  // Un estado de cada: con mejora, con un record largo y sin peleas. El primero ya tiene el
  // boton bloqueado, por el enlace sin guardar.
  // /me llega dentro del HTML: sin ese bloque, la web lo pide y la respuesta se puede cambiar.
  await page.route(
    (url) => url.pathname === '/',
    async (ruta) => {
      const respuesta = await ruta.fetch();
      const html = (await respuesta.text()).replace('id="datos-iniciales"', '');
      await ruta.fulfill({ response: respuesta, body: html });
    },
  );
  await page.route('**/api/me', async (ruta) => {
    const respuesta = await ruta.fetch();
    const me = (await respuesta.json()) as { brutes: object[] };
    Object.assign(me.brutes[1] ?? {}, { pendingLevelUp: true });
    Object.assign(me.brutes[2] ?? {}, { level: 112, wins: 1234, losses: 1456 });
    Object.assign(me.brutes[3] ?? {}, { fightsLeftToday: 0 });
    Object.assign(me.brutes[4] ?? {}, { name: 'Wolframio Wgrandeabcdefg' });
    Object.assign(me.brutes[5] ?? {}, { name: 'WWWWWWWWWWWWWWWWWWWWWWWW' });
    await ruta.fulfill({ response: respuesta, json: me });
  });

  // En la portada, el que toca y un selector: en el escritorio, ocho. La lista, en su pagina.
  await page.goto('/');
  const pelear = page.getByRole('region', { name: 'A pelear' });
  await expect(page.locator('.peleon-propio')).toHaveCount(1);
  const selector = pelear.getByRole('group', { name: 'Elige peleón' });
  await expect(selector.getByRole('radio')).toHaveCount(8);
  await selector.getByRole('radio', { name: /mejora lista/ }).check();
  await expect(pelear.getByRole('link', { name: 'Elegir mejora' })).toBeVisible();
  await expect(page.locator('.reto .boton')).toHaveCount(0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const ancho = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(ancho, `la portada a ${width} px`).toBe(0);
  }
  await pelear.getByRole('link', { name: 'Ver los 14 peleones' }).click();
  await expect(page).toHaveURL(/\/mis-peleones$/);

  const mios = page.getByRole('region', { name: 'Mis peleones' });
  const tarjetas = mios.locator('.peleon-propio');
  const verMas = mios.getByRole('button', { name: /^Ver \d+ más$/ });
  await expect(tarjetas).toHaveCount(6);

  // Buscando salen todos los que coinciden, sin cortar.
  await mios.getByRole('searchbox').fill('Fila');
  await expect(tarjetas).toHaveCount(12);
  await expect(verMas).toHaveCount(0);
  await mios.getByRole('searchbox').fill('');

  // En cada tanda, el foco pasa al primero de los que aparecen.
  await expect(verMas).toHaveText('Ver 6 más');
  await verMas.click();
  await expect(tarjetas).toHaveCount(12);
  await expect(tarjetas.nth(6).locator('.enlace-ficha')).toBeFocused();
  await expect(verMas).toHaveText('Ver 2 más');
  await verMas.click();
  await expect(tarjetas).toHaveCount(14);
  await expect(tarjetas.nth(12).locator('.enlace-ficha')).toBeFocused();
  await expect(verMas).toHaveCount(0);

  await expect(mios.getByRole('link', { name: 'Elegir mejora' })).toHaveCount(1);
  await expect(mios.getByText('Por hoy se acabó.')).toHaveCount(1);
  await expect(mios.getByText('Antes, guarda su enlace.')).toHaveCount(1);
  for (const width of [320, 375, 640, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const medidas = await tarjetas.evaluateAll((todas) =>
      todas.map((t) => {
        const caja = t.getBoundingClientRect();
        const datos = t.querySelector('.peleon-datos')?.getBoundingClientRect();
        const estado = t.querySelector('.peleon-estado')?.getBoundingClientRect();
        return {
          alto: Math.round(caja.height),
          // Lo que hay entre el record y el boton, y entre el boton y el borde.
          hueco: (estado?.top ?? NaN) - (datos?.bottom ?? NaN),
          borde: caja.right - (estado?.right ?? NaN),
          // El boton (con el dado, los dos), a todo el ancho: encogido dejaba media tarjeta vacia.
          botonCorto: (() => {
            const botones = [...t.querySelectorAll('.boton')].map((b) => b.getBoundingClientRect());
            const [primero, ultimo] = [botones[0], botones.at(-1)];
            if (primero === undefined || ultimo === undefined) return 0;
            return (estado?.width ?? NaN) - (ultimo.right - primero.left);
          })(),
          nombreFuera: (() => {
            const n = t.querySelector('.enlace-ficha-nombre');
            return n === null ? NaN : n.scrollWidth - n.clientWidth;
          })(),
        };
      }),
    );
    expect(medidas).toHaveLength(14);
    expect(new Set(medidas.map((m) => m.alto)).size, `altos a ${width} px`).toBe(1);
    for (const m of medidas) {
      expect(m.hueco, `a ${width} px`).toBeGreaterThanOrEqual(0);
      expect(m.borde, `a ${width} px`).toBeGreaterThan(0);
      expect(m.botonCorto, `a ${width} px`).toBeLessThan(1);
      expect(m.nombreFuera, `a ${width} px`).toBe(0);
    }
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(desborde, `a ${width} px`).toBe(0);
  }
});

test('con un nombre largo la barra sigue en una fila', async ({ page }) => {
  await crear(page, '/', `Maximiliano Wgrande${aleatorio()}`);
  for (const width of [768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const marca = await page.locator('.barra-superior .marca-con-sello').boundingBox();
    const opina = await page.locator('.opinar-barra').boundingBox();
    const centro = (c: typeof marca): number => (c === null ? NaN : c.y + c.height / 2);
    expect(Math.abs(centro(marca) - centro(opina)), `a ${width} px`).toBeLessThan(4);
    expect((opina?.x ?? Infinity) + (opina?.width ?? 0)).toBeLessThanOrEqual(width);
  }
});

test('lo de menos prioridad va en «Más», y al fondo del menu en el movil', async ({ page }) => {
  await page.goto('/ranking');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const mas = nav.getByRole('button', { name: /^Más/ });
  const glosario = nav.getByRole('link', { name: 'Glosario' });

  await expect(glosario).toBeHidden();
  await mas.click();
  await expect(glosario).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(glosario).toBeHidden();
  await expect(mas).toBeFocused();
  await mas.click();
  await glosario.click();
  await expect(page).toHaveURL(/\/glosario$/);
  await expect(glosario).toBeHidden();

  await page.setViewportSize({ width: 320, height: 640 });
  await nav.getByRole('button', { name: /^Menú/ }).click();
  await expect(mas).toBeHidden();
  const enlaces = await nav.getByRole('link').allInnerTexts();
  expect(enlaces.slice(-3).map((t) => t.split('\n')[0]?.replace(/ \(.*/, '').trim())).toEqual([
    'Glosario',
    'Novedades',
    'Opciones',
  ]);
});
