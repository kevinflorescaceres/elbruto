import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { Me, Rankings } from '@camorra/shared';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** Subir a nivel 9 jugando no cabe en una prueba: las tablas se inventan, con mi peleon dentro. */
async function conTablas(page: Page, cambiar: (r: Rankings) => Rankings): Promise<void> {
  await page.route('**/api/rankings', async (ruta) => {
    const res = await ruta.fetch();
    await ruta.fulfill({ response: res, json: cambiar((await res.json()) as Rankings) });
  });
}

/** /me llega dentro del HTML: sin ese bloque, la web lo pide y la respuesta se puede cambiar. */
async function conMiPeleon(page: Page, parcial: Partial<Me['brutes'][number]>): Promise<void> {
  await page.route(
    (url) => url.pathname === '/competencia',
    async (ruta) => {
      const res = await ruta.fetch();
      const body = (await res.text()).replace('id="datos-iniciales"', '');
      await ruta.fulfill({ response: res, body });
    },
  );
  await page.route('**/api/me', async (ruta) => {
    const res = await ruta.fetch();
    const me = (await res.json()) as Me;
    const brutes = me.brutes.map((b) => ({ ...b, ...parcial }));
    await ruta.fulfill({ response: res, json: { ...me, brutes } });
  });
}

async function crear(context: BrowserContext, name = `Tabla ${aleatorio()}`): Promise<string> {
  const res = await context.request.post('/api/brutes', { data: { name, gender: 'male' } });
  expect(res.ok(), await res.text()).toBe(true);
  return name;
}

/** Mi peleon va 7.º a 2 puntos del podio, y delante, en los niveles 1-8, los nombres que se digan. */
const conPodio =
  (...nombres: string[]) =>
  (r: Rankings): Rankings => ({
    ...r,
    tramos: r.tramos.map((t) => ({
      ...t,
      participantes: t.id === 'bajo' ? nombres.length : 0,
      filas:
        t.id === 'bajo'
          ? nombres.flatMap((name, i) =>
              r.mios.slice(0, 1).map(({ appearance, level }) => ({
                appearance,
                level,
                name,
                slug: `otro-${i + 1}`,
                rank: i + 1,
                wins: 6 - i,
                losses: 0,
                puntos: 20 - i,
                bajoAlPrimero: false,
              })),
            )
          : [],
    })),
    mios: r.mios.map((m) => ({ ...m, rank: 7, wins: 1, losses: 2, faltan: 2, quedan: 4 })),
  });

// Sin esto, una peticion a medias al acabar la prueba la da por fallida.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

const boton = (page: Page, nombre: RegExp) =>
  page.getByRole('group', { name: 'Qué niveles ver' }).getByRole('button', { name: nombre });
const puestos = (page: Page) => page.locator('.cajon li');
const mia = (page: Page) => page.locator('.mi-situacion');

test('del menu a la competencia, y cada tramo con su podio', async ({ page, context }) => {
  const csp = vigilarCSP(page);
  const nombre = await crear(context);
  await conTablas(page, conPodio('Otro'));

  await page.goto('/');
  const enlaces = page.getByRole('navigation', { name: 'Principal' }).getByRole('link');
  await enlaces.getByText('Competencia', { exact: true }).click();
  await expect(page).toHaveURL(/\/competencia$/);
  await expect(page.getByRole('heading', { name: 'Competencia de hoy' })).toBeVisible();

  // Se abre en la de mi peleon, y dice cuanto le falta.
  await expect(boton(page, /^Niveles 1-8/)).toHaveAttribute('aria-pressed', 'true');
  await expect(boton(page, /^Niveles 1-8/)).toContainText('a 2 del podio');
  await expect(boton(page, /^Nivel 9 o más$/)).toBeVisible();
  await expect(puestos(page)).toHaveCount(3);
  await expect(page.getByRole('list', { name: 'Podio' })).toBeVisible();
  await expect(puestos(page).nth(0)).toContainText(/1\s*Otro\s*20 puntos\s*6 ganadas/);
  await expect(puestos(page).nth(0).getByRole('link')).toHaveAttribute('href', '/b/otro-1');
  await expect(puestos(page).nth(1)).toContainText('Puesto libre');
  await expect(puestos(page).nth(2)).toContainText('Puesto libre');
  await expect(mia(page)).toContainText(nombre);
  await expect(mia(page)).toContainText('Va 7.º, a 2 puntos del podio. Le quedan 4 ataques.');

  // Con el teclado: el filtro no se mueve ni pierde el foco al cambiar de vista.
  const sitio = async () => {
    const grupo = page.getByRole('group', { name: 'Qué niveles ver' });
    return (await grupo.boundingBox())?.y;
  };
  const antes = await sitio();
  await boton(page, /^Nivel 9 o más/).press('Enter');
  await expect(page).toHaveURL(/\?ver=alto$/);
  await expect(boton(page, /^Nivel 9 o más/)).toBeFocused();
  expect(await sitio()).toBe(antes);
  await expect(page.getByText('Puesto libre')).toHaveCount(3);
  await expect(mia(page)).toHaveCount(0);
  await page.reload();
  await expect(boton(page, /^Nivel 9 o más/)).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/competencia?ver=loquesea');
  await expect(boton(page, /^Niveles 1-8/)).toHaveAttribute('aria-pressed', 'true');
  expect(csp).toEqual([]);
});

test('del cuarto en adelante, en lista', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, conPodio('Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco'));
  await page.goto('/competencia');
  await expect(page.locator('.rk-fila')).toHaveCount(2);
  await expect(page.locator('.rk-fila').first()).toContainText(/4\s*Cuatro/);
  await expect(page.locator('.rk-fila').first()).toContainText(/17 puntos\s*3 ganadas/);
  // La tabla sigue sin nada en medio, y lo mio va encima con su rotulo.
  await expect(mia(page)).toContainText('Tu peleón');
  const caja = async (sel: string) => (await page.locator(sel).boundingBox())!;
  const [yo, podio, lista] = [
    await caja('.mi-situacion'),
    await caja('.cajon'),
    await caja('.puestos .rk-panel'),
  ];
  expect(yo.y + yo.height).toBeLessThanOrEqual(podio.y);
  expect(Math.abs(podio.y + podio.height - lista.y)).toBeLessThan(1);
});

test('quien gano ayer se anuncia, y los del podio llevan su cinta', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, (r) => {
    const con = conPodio('Uno', 'Dos', 'Tres', 'Cuatro')(r);
    return {
      ...con,
      tramos: con.tramos.map((t) => ({
        ...t,
        ganoAyer:
          t.id === 'bajo' && t.filas[3] !== undefined
            ? { name: 'Cuatro', slug: 'otro-4', appearance: t.filas[3].appearance }
            : null,
        filas: t.filas.map((f) => ({
          ...f,
          cinta: f.name === 'Cuatro' ? 'oro' : f.name === 'Uno' ? 'plata' : null,
        })),
      })),
    };
  });
  await page.goto('/competencia?ver=bajo');
  const anuncio = page.locator('.ganador-anterior');
  await expect(anuncio).toHaveText('Ganador anterior: Cuatro');
  await expect(anuncio.getByRole('link')).toHaveAttribute('href', '/b/otro-4');
  // Debajo de la tabla de hoy: encima parecia su primer puesto.
  const [tabla, nota] = [await page.locator('.puestos').boundingBox(), await anuncio.boundingBox()];
  expect(nota!.y).toBeGreaterThanOrEqual(tabla!.y + tabla!.height);
  await expect(puestos(page).nth(0).getByRole('link')).toHaveAccessibleName(
    /Cinta de plata: 2\.º ayer/,
  );
  await expect(page.locator('.rk-fila').first()).toHaveAccessibleName(/Cinta de oro: 1\.º ayer/);
  await expect(page.locator('.cajon .cinta, .rk-fila .cinta')).toHaveCount(2);

  // En el otro tramo no hubo podio: ni anuncio ni hueco.
  await boton(page, /^Nivel 9 o más/).click();
  await expect(anuncio).toHaveCount(0);
});

test('se marca a quien bajo al primero, en el cajon y en la lista', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, (r) => {
    const con = conPodio('Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco')(r);
    return {
      ...con,
      tramos: con.tramos.map((t) => ({
        ...t,
        filas: t.filas.map((f) => ({
          ...f,
          bajoAlPrimero: f.name === 'Dos' || f.name === 'Cinco',
        })),
      })),
    };
  });
  await page.goto('/competencia?ver=bajo');
  await expect(puestos(page).nth(1)).toContainText('Bajó al primero');
  await expect(page.locator('.rk-fila').nth(1)).toContainText('Bajó al primero');
  await expect(page.locator('.cajon, .rk-panel').getByText('Bajó al primero')).toHaveCount(2);
});

test('ganarle a uno con precio se ve al elegirlo y al acabar', async ({ page, context }) => {
  await crear(context);
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const res = await ruta.fetch();
    const { opponents } = (await res.json()) as { opponents: object[] };
    const json = { opponents: opponents.map((o) => ({ ...o, precio: 'primero' })) };
    await ruta.fulfill({ response: res, json });
  });
  await page.route('**/api/brutes/*/fights', async (ruta) => {
    if (ruta.request().method() !== 'POST') return ruta.fallback();
    const res = await ruta.fetch();
    const json = { ...((await res.json()) as object), won: true, precio: 'primero', puntos: 5 };
    await ruta.fulfill({ response: res, json });
  });
  await page.goto('/competencia?ver=bajo');
  await mia(page).getByRole('link', { name: 'Buscar pelea' }).click();
  const arena = page.getByRole('dialog');
  await expect(arena.getByText('+2 puntos, va primero').first()).toBeVisible();
  await arena
    .getByRole('button', { name: /va primero/ })
    .first()
    .click();
  await arena.getByRole('button', { name: /^Pelear/ }).click();
  await page.getByRole('button', { name: 'Ir al final' }).click();
  const final = page.getByRole('dialog');
  await expect(final).toContainText('+5 en la competencia');
  await expect(final).toContainText('+2 por el primero');
});

test('el precio no pisa la figura del rival en el telefono', async ({ page, context, browser }) => {
  await crear(context);
  await crear(await browser.newContext());
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const res = await ruta.fetch();
    const { opponents } = (await res.json()) as { opponents: object[] };
    const json = { opponents: opponents.map((o) => ({ ...o, precio: 'podio' })) };
    await ruta.fulfill({ response: res, json });
  });
  await page.goto('/competencia?ver=bajo');
  await mia(page).getByRole('link', { name: 'Buscar pelea' }).click();
  const tarjeta = page.locator('.rival-grande').first();
  await expect(tarjeta.locator('.rival-precio')).toBeVisible();
  // El dibujo y no la caja del svg, que lleva aire a los lados; y las letras, no su hueco.
  const hueco = await tarjeta.evaluate((t) => {
    const letras = document.createRange();
    letras.selectNodeContents(t.querySelector('.rival-precio')!);
    const trazos = [...t.querySelectorAll('.rival-figura svg :is(path, circle, ellipse, rect)')];
    const izquierda = Math.min(
      ...trazos.map((e) => e.getBoundingClientRect()).flatMap((r) => (r.width > 0 ? [r.left] : [])),
    );
    return izquierda - letras.getBoundingClientRect().right;
  });
  expect(hueco).toBeGreaterThanOrEqual(0);
});

test('buscar pelea abre la arena encima', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, conPodio('Otro'));
  await page.goto('/competencia');
  await mia(page).getByRole('link', { name: 'Buscar pelea' }).click();
  await expect(page).toHaveURL(/\/b\/[\w-]+\/arena$/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.cajon')).toBeAttached();
});

test('con una mejora pendiente se elige antes de pelear', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, conPodio('Otro'));
  await conMiPeleon(page, { pendingLevelUp: true });
  await page.goto('/competencia');
  await expect(mia(page).getByRole('link', { name: 'Elegir mejora' })).toHaveAttribute(
    'href',
    /\/level-up$/,
  );
  await expect(mia(page)).toContainText('Antes, elige su mejora.');
  await expect(mia(page).getByText('Buscar pelea')).toHaveCount(0);
});

test('si solo le cuenta la gratis, a la portada con el, aunque le queden peleas', async ({
  page,
  context,
}) => {
  // El otro, mas nuevo y con todo por pelear, no le quita el sitio.
  const nombre = await crear(context, `Aaa ${aleatorio()}`);
  await crear(context, `Zzz ${aleatorio()}`);
  await conTablas(page, (r) => {
    const con = conPodio('Otro')(r);
    const mios = con.mios
      .filter((m) => m.name === nombre)
      .map((m) => ({ ...m, quedan: 1, gratis: true }));
    return { ...con, mios };
  });
  await page.goto('/competencia');
  await expect(mia(page)).toContainText('Le queda la gratis.');
  await expect(mia(page).getByText('Buscar pelea')).toHaveCount(0);
  await conMiPeleon(page, {});
  await mia(page).getByRole('link', { name: 'Ir a la gratis' }).click();
  await expect(page.getByRole('radio', { name: new RegExp(nombre) })).toBeChecked();
});

test('con varios en el tramo, se cambia de peleon desde ahi', async ({ page, context }) => {
  const uno = await crear(context, `Aaa ${aleatorio()}`);
  const otro = await crear(context, `Bbb ${aleatorio()}`);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/competencia?ver=bajo');
  const abrir = mia(page).getByRole('button', { name: /\(cambiar\)/ });
  const antes = (await abrir.textContent())!.includes(uno) ? uno : otro;
  const nuevo = antes === uno ? otro : uno;
  await abrir.click();
  const hoja = page.getByRole('dialog', { name: '¿Con quién compites?' });
  await expect(hoja.getByRole('button', { name: antes })).toHaveAttribute('aria-current', 'true');
  await expect(hoja.getByRole('button', { name: nuevo })).toContainText('Le basta 1 ganada');
  await hoja.getByRole('button', { name: nuevo }).click();
  await expect(hoja).toHaveCount(0);
  await expect(abrir).toContainText(nuevo);
  await expect(abrir).toBeFocused();

  // La pelea es con el, y la portada tambien se abre con el.
  await page.getByRole('link', { name: '← Inicio' }).click();
  await expect(page.getByRole('radio', { name: new RegExp(nuevo) })).toBeChecked();
});

test('si ya no llega al podio, no se le manda a pelear', async ({ page, context }) => {
  await crear(context);
  await conTablas(page, (r) => {
    const con = conPodio('Otro')(r);
    return { ...con, mios: con.mios.map((m) => ({ ...m, faltan: null, quedan: 1 })) };
  });
  await page.goto('/competencia');
  await expect(mia(page)).toContainText('Va 7.º. Hoy ya no llega al podio.');
  await expect(mia(page).locator('.boton')).toHaveCount(0);
});

test('sin peleones, a crear el tuyo', async ({ page }) => {
  await page.goto('/competencia');
  await expect(mia(page).getByRole('link', { name: 'Crea tu peleón' })).toHaveAttribute(
    'href',
    '/',
  );
});

test('abierta al cerrar el dia, el podio se vacia solo', async ({ page, context }) => {
  await crear(context);
  const cierre = Date.now() + 4000;
  await conTablas(page, (r) =>
    Date.now() >= cierre
      ? conPodio()(r)
      : { ...conPodio('Uno', 'Dos', 'Tres')(r), cierraA: new Date(cierre).toISOString() },
  );
  await page.goto('/competencia?ver=bajo');
  await expect(puestos(page).nth(2)).toContainText('Tres');
  await expect(page.getByText('Puesto libre')).toHaveCount(3, { timeout: 15_000 });
});

test('nombres de 20 letras no ensanchan el cajon a 360', async ({ page, context }) => {
  await crear(context);
  const largos = ['Wwwwwwwwwwwwwwwwwwww', 'Maximiliano del Sur.', 'Ñuñoíno de la Fuente'];
  await conTablas(page, (r) => {
    const con = conPodio(...largos)(r);
    const conTodo = { cinta: 'plata' as const, bajoAlPrimero: true };
    const tramos = con.tramos.map((t) => ({
      ...t,
      filas: t.filas.map((f) => ({ ...f, ...conTodo })),
    }));
    return { ...con, tramos };
  });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/competencia');
  await expect(puestos(page).nth(2)).toContainText('Ñuñoíno');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  const sobra = await page
    .locator('.escalon')
    .evaluateAll((es) => es.map((e) => e.scrollWidth - e.clientWidth));
  expect(sobra).toEqual([0, 0, 0]);
  // Ni a lo alto: el nombre se ve entero en sus dos lineas, con todo lo que puede llevar debajo.
  const cortado = await page.locator('.escalon, .escalon b').evaluateAll((es) =>
    es
      .filter((e) => e.getBoundingClientRect().bottom > 0)
      .map((e) => {
        const lineas = e.matches('b') ? 2 * parseFloat(getComputedStyle(e).lineHeight) : 0;
        return e.matches('b')
          ? e.clientHeight >= Math.min(lineas, e.scrollHeight) - 1
          : e.scrollHeight <= e.clientHeight;
      }),
  );
  expect(cortado).toEqual([true, true, true, true, true, true]);
  // Cada escalon sigue mas alto que el siguiente.
  const altos = await page
    .locator('.escalon')
    .evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  expect(altos[0]).toBeGreaterThan(altos[1] ?? 0);
  expect(altos[1]).toBeGreaterThan(altos[2] ?? 0);
  // Y pelear se ve sin desplazar.
  await expect(mia(page).getByRole('link', { name: 'Buscar pelea' })).toBeInViewport({ ratio: 1 });
});

test('la portada ensena la tabla del peleon elegido, y la competencia abre en ella', async ({
  page,
  context,
}) => {
  const [uno, dos] = [`Uno ${aleatorio()}`, `Dos ${aleatorio()}`];
  for (const name of [uno, dos]) await crear(context, name);
  await conTablas(page, (r) => ({
    ...r,
    mios: r.mios.map((m) => ({ ...m, tramo: m.name === dos ? 'alto' : 'bajo' })),
  }));
  await page.goto('/');
  await page.getByRole('radio', { name: new RegExp(uno) }).check();
  await expect(page.getByRole('heading', { name: 'Competencia de hoy Niveles 1-8' })).toBeVisible();
  await page.getByRole('radio', { name: new RegExp(dos) }).check();
  await expect(
    page.getByRole('heading', { name: 'Competencia de hoy Nivel 9 o más' }),
  ).toBeVisible();
  await expect(page.locator('.hoy-propia')).toContainText(dos);

  await page.getByRole('link', { name: 'Ver la competencia' }).click();
  await expect(page).toHaveURL(/\/competencia$/);
  await expect(boton(page, /^Nivel 9 o más/)).toHaveAttribute('aria-pressed', 'true');
  await expect(mia(page)).toContainText(dos);
});

test('los mios se distinguen en el podio', async ({ page, context }) => {
  const nombre = await crear(context);
  await conTablas(page, (r) => {
    const con = conPodio('Otro')(r);
    const [mio] = con.mios;
    const tramos = con.tramos.map((t) =>
      t.id === 'bajo' && mio !== undefined
        ? { ...t, filas: [...t.filas, { ...mio, rank: 2, wins: 3 }] }
        : t,
    );
    return { ...con, tramos };
  });
  await page.goto('/competencia');
  await expect(puestos(page).nth(1)).toContainText(nombre);
  await expect(puestos(page).nth(1)).toContainText('tuyo');
  await expect(puestos(page).nth(0)).not.toContainText('tuyo');
});

test('las solapas no cambian de sitio ni de tramo al llegar datos', async ({ page, context }) => {
  await crear(context);
  let soltar = (): void => undefined;
  const retenida = new Promise<void>((seguir) => (soltar = seguir));
  let vez = 0;
  const cierre = Date.now() + 6000;
  await page.route('**/api/rankings', async (ruta) => {
    const res = await ruta.fetch();
    const r = conPodio('Otro')((await res.json()) as Rankings);
    vez += 1;
    if (vez === 1) await retenida;
    // Al cerrar, el mejor de los mios pasa a ser de la otra tabla.
    const json =
      vez === 1
        ? { ...r, cierraA: new Date(cierre).toISOString() }
        : { ...r, mios: r.mios.map((m) => ({ ...m, tramo: 'alto' })) };
    await ruta.fulfill({ response: res, json });
  });
  await page.goto('/competencia');
  const grupo = page.getByRole('group', { name: 'Qué niveles ver' });
  const caja = await grupo.boundingBox();
  soltar();
  await expect(puestos(page).nth(0)).toContainText('Otro');
  expect(await grupo.boundingBox()).toEqual(caja);
  await expect.poll(() => vez, { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(boton(page, /^Nivel 9 o más/)).toContainText('a 2 del podio');
  await expect(boton(page, /^Niveles 1-8/)).toHaveAttribute('aria-pressed', 'true');
});
