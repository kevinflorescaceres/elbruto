import { expect, test, type Browser, type Page } from '@playwright/test';

/** Un peleon con su enlace ya guardado, que es lo que deja pelear. */
async function crear(page: Page, prefijo: string): Promise<void> {
  await page.goto('/');
  const nombre = `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;
  await page.getByLabel('Nombre del peleón').fill(nombre);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await page.getByRole('button', { name: 'Crear' }).click();
  await page.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Buscar pelea' })).toBeVisible();
}

/** Tres rivales de otros duenos y uno propio, ya en la arena. */
async function enLaArena(browser: Browser, width: number, height: number): Promise<Page> {
  const permissions = ['clipboard-read', 'clipboard-write'];
  for (let i = 0; i < 3; i++) {
    const otro = await browser.newContext({ permissions });
    await crear(await otro.newPage(), 'Rival');
    await otro.close();
  }
  const mio = await browser.newContext({ permissions, viewport: { width, height } });
  const page = await mio.newPage();
  await crear(page, 'Arena');
  await page.getByRole('link', { name: 'Buscar pelea' }).click();
  await expect(page.locator('.rivales .tarjeta-boton').nth(2)).toBeAttached();
  return page;
}

test('en el móvil la arena se abre centrada sobre la página de antes, y «atrás» la devuelve igual', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 390, 844);
  const modal = page.getByRole('dialog', { name: 'Elige rival' });
  await expect(modal).toBeVisible();
  await expect(page).toHaveTitle('Elige rival · Camorra');
  // Centrada, y la pagina asoma por igual arriba y abajo.
  await expect
    .poll(async () => {
      const caja = await modal.boundingBox();
      return caja && { x: caja.x, ancho: caja.width, centro: caja.y + caja.height / 2 };
    })
    .toEqual({ x: 8, ancho: 374, centro: 422 });
  expect((await modal.boundingBox())?.y).toBeGreaterThan(50);
  // Con quien se busca pelea.
  await expect(modal.locator('.arena-quien')).toContainText(/Peleas con Arena.* · Nivel 1/);
  const ficha = page.url().replace(/\/arena$/, '');

  // Tus cifras, junto a las del rival, tambien si llegan antes que los rivales.
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const respuesta = await ruta.fetch();
    await page.waitForTimeout(400);
    await ruta.fulfill({ response: respuesta });
  });
  await page.reload();
  await expect(page.locator('.rival-duelo-tuya b').first()).toHaveText(/^\d+$/);

  // Debajo sigue la portada.
  await modal.getByRole('button', { name: 'Cerrar' }).click();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(/\/$/);

  // Desde la ficha, ya bajada: ni se vuelve a montar ni pierde el scroll.
  await page.goto(ficha);
  const buscar = page.locator('.ficha-accion').getByRole('link', { name: 'Buscar pelea' });
  await expect(buscar).toBeVisible();
  await page.locator('.ficha-a').evaluate((n) => n.setAttribute('data-misma', ''));
  await page.evaluate(() => window.scrollTo(0, 120));
  const scroll = await page.evaluate(() => window.scrollY);
  expect(scroll).toBeGreaterThan(0);
  await buscar.evaluate((a: HTMLElement) => a.click());
  await expect(modal).toBeVisible();
  await page.goBack();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(ficha);
  await expect(page.locator('.ficha-a[data-misma]')).toHaveCount(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);

  // Con el enlace directo, debajo va la ficha, y su escena no se pinta mientras no se ve.
  await page.addInitScript(() => {
    const w = window as unknown as { pintadas: number };
    w.pintadas = 0;
    const gl = WebGL2RenderingContext.prototype;
    const antes = gl.drawElements;
    gl.drawElements = function (...args) {
      w.pintadas++;
      antes.apply(this, args);
    };
  });
  const pintadas = async () => {
    const leer = () => page.evaluate(() => (window as unknown as { pintadas: number }).pintadas);
    const antes = await leer();
    await page.waitForTimeout(400);
    return (await leer()) - antes;
  };
  await page.goto(`${ficha}/arena`);
  await expect(modal).toBeVisible();
  await expect(page.locator('.ficha-escena canvas')).toBeAttached();
  await expect.poll(pintadas).toBe(0);
  await modal.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page).toHaveURL(ficha);
  await expect.poll(pintadas).toBeGreaterThan(0);
});

test('en el móvil se puede buscar otra pelea desde el final del combate', async ({ browser }) => {
  const page = await enLaArena(browser, 390, 844);
  const modal = page.getByRole('dialog', { name: 'Elige rival' });
  const fin = page.locator('.fin-modal[open]');
  await page.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(page).toHaveURL(/\/fight\//);
  const primera = page.url();
  await expect(modal).toBeHidden();
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await fin.getByRole('link', { name: 'Buscar pelea' }).click();
  await expect(modal).toBeVisible();

  // «Atrás» deja el final del combate como estaba.
  await page.goBack();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(primera);
  await expect(fin).toBeVisible();

  await fin.getByRole('link', { name: 'Buscar pelea' }).click();
  await page.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(page).toHaveURL(/\/fight\//);
  await expect(page).not.toHaveURL(primera);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ir al final' })).toBeEnabled();
});

test('en el móvil, deslizar elige rival y solo el botón pelea', async ({ browser }) => {
  const page = await enLaArena(browser, 390, 844);
  const peleas: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST') peleas.push(r.url());
  });
  const nombres = await page.locator('.rivales .rival-nombre').allInnerTexts();
  const tarjetas = page.locator('.rivales .tarjeta-boton');
  const confirmar = (i: number) =>
    page.getByRole('button', { name: `Pelear contra ${nombres[i]}`, exact: true });

  // El primero ya viene elegido.
  await expect(confirmar(0)).toBeEnabled();
  await expect(tarjetas.nth(0)).toHaveAttribute('aria-pressed', 'true');

  await page.locator('.rivales').hover();
  await page.mouse.wheel(330, 0);
  await expect(confirmar(1)).toBeEnabled();
  await expect(tarjetas.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(tarjetas.nth(0)).toHaveAttribute('aria-pressed', 'false');

  // Con el teclado: las flechas cambian de rival, y tras el equipo de ese rival (si lleva)
  // viene el boton de pelear.
  await tarjetas.nth(1).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tarjetas.nth(2)).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: '3 de ' })).toHaveText(
    new RegExp(`^${nombres[2]}, `),
  );
  for (
    let i = 0;
    i < 4 && !(await confirmar(2).evaluate((b) => b === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
    const enEquipo = await page.evaluate(
      () =>
        document.activeElement?.closest('.rival-ficha') ===
        document.querySelectorAll('.rivales .rival-ficha')[2],
    );
    if (!enEquipo) break;
  }
  await expect(confirmar(2)).toBeFocused();

  expect(peleas).toEqual([]);
  await expect(page).toHaveURL(/\/arena$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/fight\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(nombres[2] ?? '');
});

test('en el móvil el rival cabe entero, y «Mostrar más» sigue por el primero nuevo', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 360, 640);
  // Tandas completas a partir de un rival de verdad: crear doce costaria un minuto.
  let tanda = 0;
  let molde: object | undefined;
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const respuesta = await ruta.fetch();
    const json = (await respuesta.json()) as { opponents: object[] };
    // En la base de los e2e no hay gigantes: se copian del primer rival.
    molde ??= json.opponents[0];
    const t = ++tanda;
    const gigantes = ruta.request().url().includes('solo=gigantes');
    json.opponents = Array.from({ length: 6 }, (_, i) => ({
      ...molde,
      slug: `t${t}-${i}`,
      // Nombre de 24 letras (NAME_MAX): el largo que parte la cabecera en dos lineas.
      name: gigantes ? `Gigante ${i + 1}` : `Tanda${t} ${i + 1} Matasiete Bravo`,
      // El caso mas alto: con sello de racha, marca de gigante, puesto, historial y
      // mas armas y manas de las que caben (salen tres y «y N más»).
      racha: 7,
      cinta: 'oro',
      level: 4,
      puestoHoy: 7,
      rachaContigo: -3,
      vencidoHoy: true,
      weapons: ['chaira', 'puntilla', 'jifero', 'porra', 'verduguillo'],
      skills: ['cuero-curtido', 'callo-viejo', 'pies-ligeros', 'brazo-de-fragua'],
      pets: ['chucho', 'mastin'],
    }));
    await ruta.fulfill({ response: respuesta, json });
  });
  await page.reload();
  const tarjetas = page.locator('.rivales .tarjeta-boton');
  await expect(tarjetas).toHaveCount(6);
  const primera = page.locator('.rivales .rival-ficha').first();
  await expect(primera.locator('.marca-gigante')).toBeVisible();
  await expect(primera.locator('.sello-racha')).toBeVisible();
  await expect(primera.locator('.rival-puesto')).toHaveText('7.º del día');
  await expect(primera.locator('.rival-puesto')).toHaveAttribute('data-rango', 'top');
  await expect(primera.locator('.rival-nivel')).toHaveText('Nivel 4');
  await expect(primera.locator('.rival-duelo')).toContainText('Vida');
  await expect(primera.locator('.rival-historial')).toHaveText('Te ha ganado las últimas 3');
  // El lector oye primero a quien elige; los sellos y el resto vienen despues.
  await expect(tarjetas.first()).toHaveAccessibleName(/^Tanda1 1 Matasiete Bravo/);
  await page.screenshot({ path: 'test-results/arena-tarjeta-360.png' });

  // Los sellos se explican al tocarlos, junto al sello y sin elegir ni salir de la pantalla.
  const gigante = 'Es un gigante. Vas en desventaja, pero ganarle da 5 de experiencia, lo máximo.';
  for (const [nombre, texto, foto] of [
    ['Lleva 7 victorias seguidas', 'Lleva 7 victorias seguidas', 'racha'],
    ['Quedó 1.º en la competencia de ayer', 'Quedó 1.º en la competencia de ayer', 'cinta'],
    ['+3 niveles', gigante, 'gigante'],
    ['Ya vencido', 'Ya le ganaste hoy. Puedes repetir, pero no suma en la competencia.', 'vencido'],
    ['7.º del día', 'Va 7.º en la competencia de hoy', 'puesto'],
  ] as const) {
    const sello = primera.getByRole('button', { name: nombre, exact: true });
    await sello.click();
    const pista = primera.locator('.pista-toque:popover-open');
    await expect(pista).toHaveText(texto);
    await expect(pista).toBeInViewport({ ratio: 1 });
    const [s, p] = [await sello.boundingBox(), await pista.boundingBox()];
    expect(Math.abs(s!.y - (p!.y + p!.height))).toBeLessThan(24);
    await page.screenshot({ path: `test-results/arena-pista-${foto}.png` });
    await page.keyboard.press('Escape');
    await expect(pista).toHaveCount(0);
  }
  await expect(page.getByRole('dialog', { name: 'Elige rival' })).toBeVisible();

  // El equipo, en popovers: armas dibujadas (con la Defensora, por la cinta de oro), mañas en
  // oro, y se cierra con Escape.
  await primera.getByRole('button', { name: '6 armas', exact: true }).click();
  const armas = page.getByRole('dialog', { name: 'Armas de Tanda1 1 Matasiete Bravo' });
  await expect(armas.locator('li svg')).toHaveCount(6);
  await page.screenshot({ path: 'test-results/arena-pop-armas.png' });
  await page.keyboard.press('Escape');
  await expect(armas).toBeHidden();
  // Esc cierra solo lo de arriba: la arena sigue.
  await expect(page.getByRole('dialog', { name: 'Elige rival' })).toBeVisible();
  await primera.getByRole('button', { name: '4 mañas', exact: true }).click();
  const manas = page.getByRole('dialog', { name: 'Mañas de Tanda1 1 Matasiete Bravo' });
  await expect(manas.locator('li').first()).toHaveCSS('color', 'rgb(228, 192, 122)');
  await page.screenshot({ path: 'test-results/arena-pop-manas.png' });
  await manas.getByRole('button', { name: 'Cerrar' }).click();
  await expect(manas).toBeHidden();
  await primera.getByRole('button', { name: '2 bichos', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Bichos de Tanda1 1 Matasiete Bravo' }).locator('li svg'),
  ).toHaveCount(2);
  await page.screenshot({ path: 'test-results/arena-pop-bichos.png' });
  await page.keyboard.press('Escape');

  for (const [width, height] of [
    [667, 375],
    [390, 844],
    [360, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `test-results/arena-tarjeta-${width}x${height}.png` });
    const abajo = await tarjetas.first().evaluate((t) => t.getBoundingClientRect().bottom);
    const barra = await page
      .locator('.arena-modal .modal-pie')
      .evaluate((b) => b.getBoundingClientRect().top);
    expect.soft(abajo, `${width}x${height}`).toBeLessThanOrEqual(barra);
  }

  // Si la tanda automatica falla, no se pierde lo que habia: queda el boton.
  await page.route('**/opponents*excluir=*', (ruta) => ruta.abort());
  const fallida = page.waitForEvent('requestfailed');
  await tarjetas.nth(4).focus();
  await fallida;
  const mas = page.getByRole('button', { name: 'Mostrar más' });
  await expect(mas).toBeEnabled();
  // Con el telefono frenado, el carrusel se da por quieto a medio camino: las flechas siguen
  // desde la tarjeta enfocada, no desde la que el cree centrada.
  const caja = page.locator('.rivales');
  await caja.evaluate((c) => {
    c.scrollTo = () => c.dispatchEvent(new Event('scroll'));
  });
  await page.keyboard.press('ArrowRight');
  await expect(tarjetas.nth(5)).toBeFocused();
  await expect(tarjetas.nth(5)).toHaveAttribute('tabindex', '-1');
  await caja.evaluate((c) => Reflect.deleteProperty(c, 'scrollTo'));
  await page.keyboard.press('ArrowRight');
  await expect(mas).toBeFocused();
  await expect(page.getByRole('button', { name: 'Elige rival' })).toBeDisabled();
  await page.unroute('**/opponents*excluir=*');
  await page.keyboard.press('Enter');
  await expect(tarjetas).toHaveCount(12);
  await expect(tarjetas.nth(6)).toBeFocused();
  await expect(
    page.getByRole('button', { name: 'Pelear contra Tanda2 1 Matasiete Bravo' }),
  ).toBeEnabled();
  await expect(page.locator('.rivales-cuenta')).toHaveText('7 de 12');

  // Llegando al final, la siguiente viene sola y no mueve a quien se esta mirando.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(tarjetas).toHaveCount(18);
  await expect(page.locator('.rivales-cuenta')).toHaveText('11 de 18');

  // Otra pestana empieza por el primero, y las tres caben con la cuenta en una linea.
  await page.getByRole('button', { name: 'Gigantes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pelear contra Gigante 1' })).toBeEnabled();
  await expect(page.locator('.rivales-cuenta')).toHaveText('1 de 6');
  const sobra = await page.locator('.solapas').evaluate((p) => p.scrollWidth - p.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});

test('mientras buscan rival, la página ya ocupa su sitio, y el «?» explica las pestañas', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 390, 844);
  let soltar = () => {};
  const espera = new Promise<void>((listo) => (soltar = listo));
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await page.reload();
  await expect(page.locator('.rival-espera').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buscando…' })).toBeDisabled();
  // Medidas de la caja y no de la pantalla: la elegida baja 2 px sobre su canto.
  const caja = () =>
    page
      .locator('.rivales > *')
      .first()
      .evaluate((t: HTMLElement) => [t.offsetTop, t.offsetLeft, t.offsetHeight]);
  const antes = await caja();

  await page.getByRole('button', { name: 'Qué es cada tipo de pelea' }).click();
  const ayuda = page.getByRole('dialog', { name: 'Tipos de pelea' });
  await expect(ayuda.getByRole('term')).toHaveText(['Rivales', 'Bots', 'Gigantes']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Qué es cada tipo de pelea' })).toBeFocused();

  soltar();
  await expect(page.getByRole('button', { name: /^Pelear contra / })).toBeEnabled();
  await expect(page.locator('.rival-espera')).toHaveCount(0);
  const despues = await caja();
  // Un par de pixeles de margen: las lineas sin texto no redondean igual.
  for (const [i, medida] of despues.entries())
    expect(Math.abs(medida - (antes[i] ?? 0)), `${antes} → ${despues}`).toBeLessThanOrEqual(2);
});

for (const [donde, width, height] of [
  ['el móvil', 360, 640],
  ['escritorio', 1280, 800],
] as const)
  test(`en ${donde} se busca a un rival por su nombre`, async ({ browser }) => {
    const buscado = `Zutano ${Math.random().toString(36).slice(2, 7)}`;
    const otro = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    await crear(await otro.newPage(), buscado);
    await otro.close();

    const page = await enLaArena(browser, width, height);
    const lupa = page.getByRole('button', { name: 'Buscar por nombre' });
    if (width < 768) await lupa.click();
    const campo = page.getByRole('searchbox', { name: 'Buscar rival por nombre' });
    if (width < 768) await expect(campo).toBeFocused();
    await campo.fill(buscado.toUpperCase());
    const tarjetas = page.locator('.rivales .tarjeta-boton');
    await expect(tarjetas).toHaveCount(1);
    await expect(page.locator('.rivales .rival-nombre')).toContainText(buscado);
    await page.screenshot({ path: `test-results/arena-buscar-${width}.png` });

    await campo.fill('nadie se llama asi');
    await expect(page.getByText(/^Nadie con ese nombre entre los niveles 1 y 4/)).toBeVisible();

    // Al dejarlo vuelven los de antes, y la lupa recupera el foco.
    if (width < 768) {
      await page.getByRole('button', { name: 'Cancelar' }).click();
      await expect(lupa).toBeFocused();
    } else await page.getByRole('button', { name: 'Rivales', exact: true }).click();
    await expect(tarjetas.nth(2)).toBeAttached();
  });

test('en escritorio sigue la rejilla, sin nadie elegido de entrada', async ({ browser }) => {
  const page = await enLaArena(browser, 1280, 800);
  const pelear = page.getByRole('button', { name: /^Pelear contra / });
  await expect(pelear).toHaveCount(0);
  await page.locator('.rivales .tarjeta-boton').nth(1).click();
  await expect(pelear).toBeEnabled();
});

test('en el móvil, con el carrusel apagado en Opciones, sale la lista y se elige tocando', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 412, 915);
  const arena = page.url();
  await page.goto('/opciones');
  await page.getByRole('checkbox', { name: /Elegir rival deslizando tarjetas/ }).uncheck();
  await page.goto(arena);

  await expect(page.locator('.rejilla .tarjeta-boton').nth(2)).toBeAttached();
  await expect(page.locator('.rivales')).toHaveCount(0);
  await expect(page.locator('.rival-grande')).toHaveCount(0);
  // La lista de siempre: varias a la vista y nadie elegido hasta tocar.
  await expect(page.locator('.rejilla .tarjeta-boton').nth(1)).toBeInViewport();
  await page.screenshot({ path: 'test-results/arena-lista-movil.png' });
  const pelear = page.getByRole('button', { name: /^Pelear contra / });
  await expect(pelear).toHaveCount(0);
  const nombre = await page.locator('.rejilla .rival-nombre').nth(1).innerText();
  await page.locator('.rejilla .tarjeta-boton').nth(1).click();
  await expect(
    page.getByRole('button', { name: `Pelear contra ${nombre}`, exact: true }),
  ).toBeEnabled();
});

test('en escritorio la arena es un modal sobre la página de antes, y cerrarlo no ensucia el historial', async ({
  browser,
}) => {
  const page = await enLaArena(browser, 1280, 800);
  const modal = page.getByRole('dialog', { name: 'Elige rival' });
  await expect(modal).toBeVisible();
  await expect(page).toHaveTitle('Elige rival · Camorra');
  const ficha = page.url().replace(/\/arena$/, '');

  // Desde la portada: debajo sigue ella, sin la ficha, y cerrar deja ahi mismo.
  const enPortada = page.locator('.recien-acciones').getByRole('link', { name: 'Buscar pelea' });
  await expect(page.locator('.ficha-escena')).toHaveCount(0);
  await modal.getByRole('button', { name: 'Cerrar' }).click();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(enPortada).toBeFocused();

  // Desde la ficha: ni se vuelve a montar ni se pierde el foco. La marca vive en su nodo.
  await page.goto(ficha);
  const buscar = page.locator('.ficha-accion').getByRole('link', { name: 'Buscar pelea' });
  // Antes de marcar: hasta saber que es tuyo, la ficha se pinta con otra forma.
  await expect(buscar).toBeVisible();
  await page.locator('.ficha-a').evaluate((n) => n.setAttribute('data-misma', ''));
  await buscar.click();
  await expect(modal).toBeVisible();
  await page.goBack();
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(ficha);
  await expect(buscar).toBeFocused();
  await buscar.click();
  await expect(modal).toBeVisible();
  // La ayuda va encima: Esc cierra solo la de arriba.
  await modal.getByRole('button', { name: 'Qué es cada tipo de pelea' }).click();
  const ayuda = page.getByRole('dialog', { name: 'Tipos de pelea' });
  await expect(ayuda).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ayuda).toBeHidden();
  await expect(modal).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page).toHaveURL(ficha);
  await expect(buscar).toBeFocused();
  await expect(page.locator('.ficha-a[data-misma]')).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);

  // Con el enlace directo, cerrar lleva a la ficha.
  await page.goto(`${ficha}/arena`);
  await expect(modal).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(ficha);
});

test('la arena de otro se explica en el modal, sobre su ficha', async ({ browser }) => {
  const page = await enLaArena(browser, 1280, 800);
  const url = page.url();
  const otro = await (await browser.newContext()).newPage();
  await otro.goto(url);
  await expect(otro.getByRole('dialog', { name: 'Aquí no pintas nada' })).toBeVisible();
  await otro.keyboard.press('Escape');
  await expect(otro).toHaveURL(url.replace(/\/arena$/, ''));
});
