import { expect, test, type Page } from '@playwright/test';
import type { Ranking } from '@camorra/shared';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** Un ranking inventado con estos niveles, de mayor a menor. */
async function conNiveles(page: Page, niveles: number[]): Promise<void> {
  await page.route('**/api/ranking', async (ruta) => {
    const res = await ruta.fetch();
    const { brutes } = (await res.json()) as Ranking;
    const inventados = niveles.flatMap((level, i) =>
      brutes.slice(0, 1).map((b) => ({
        ...b,
        level,
        rank: i + 1,
        name: `Peleon ${i + 1}`,
        slug: `peleon-${i + 1}`,
        wins: 90 - i,
        losses: 1,
        racha: i === 1 ? 5 : null,
      })),
    );
    await ruta.fulfill({ response: res, json: { brutes: inventados, total: niveles.length } });
  });
}

test.beforeEach(async ({ context }) => {
  const data = { name: `Fila ${aleatorio()}`, gender: 'male' };
  const res = await context.request.post('/api/brutes', { data });
  expect(res.ok(), await res.text()).toBe(true);
});
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

test('el de siempre: el primero con su retrato y los demas por ganadas', async ({ page }) => {
  await conNiveles(page, [12, 11, 11, 9]);
  // Con las direcciones de antes, lo mismo.
  for (const url of ['/ranking', '/ranking?ver=siempre', '/ranking?ver=bajo']) {
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Ranking histórico' })).toBeVisible();
    await expect(page.locator('.jefe')).toContainText('Peleon 1');
    await expect(page.locator('main h2')).toHaveText(['Peleon 1']);
  }
  const jefe = page.locator('.jefe');
  await expect(jefe).toHaveAttribute('href', '/b/peleon-1');
  await expect(jefe.locator('.marco-jefe')).toHaveAttribute('data-forma', 'laurel');
  await expect(jefe.locator('dl')).toHaveText(/ganadas\s*90\s*perdidas\s*1\s*nivel\s*12/);

  const filas = page.locator('.rk-panel .rk-fila');
  await expect(filas).toHaveCount(3);
  await expect(filas.first()).toContainText('89 ganadas');
  await expect(filas.first()).toContainText('1 perdida');
  await expect(filas.first().getByRole('img', { name: /5/ })).toBeVisible();
  await expect(filas.first()).toContainText('Nivel 11');
  // Mi mejor peleon, aparte.
  await expect(page.locator('.rk-propia')).toContainText('Tu peleón');
});

test('con uno solo, el retrato y ninguna tabla debajo', async ({ page }) => {
  await conNiveles(page, [3]);
  await page.goto('/ranking');
  await expect(page.locator('.jefe')).toBeVisible();
  await expect(page.locator('.rk-panel')).toHaveCount(0);
});

test('las caras se dibujan al acercarse: cincuenta de golpe frenaban el telefono', async ({
  page,
}) => {
  await conNiveles(
    page,
    Array.from({ length: 50 }, () => 5),
  );
  await page.goto('/ranking');
  const filas = page.locator('.rk-panel .rk-fila');
  await expect(filas).toHaveCount(49);
  await expect(filas.first().locator('.cara svg')).toBeVisible();
  await expect(filas.last().locator('.cara svg')).toHaveCount(0);
  await filas.last().scrollIntoViewIfNeeded();
  await expect(filas.last().locator('.cara svg')).toBeVisible();
});

test('el de hoy cuenta las defensas, y se pasa de uno a otro por las pestañas', async ({
  page,
  browser,
}) => {
  const crear = async (contexto: typeof page.request, name: string) => {
    const res = await contexto.post('/api/brutes', { data: { name, gender: 'male' } });
    return ((await res.json()) as { brute: { slug: string } }).brute.slug;
  };
  const otro = await browser.newContext();
  const mio = await crear(page.request, `Mio ${aleatorio()}`);
  const suyo = await crear(otro.request, `Suyo ${aleatorio()}`);
  const pelea = await otro.request.post(`/api/brutes/${suyo}/fights`, {
    data: { opponentSlug: mio },
  });
  expect(pelea.ok(), await pelea.text()).toBe(true);
  const { won } = (await pelea.json()) as { won: boolean };
  await otro.close();

  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await nav.getByRole('link', { name: 'Ranking' }).click();
  await expect(page).toHaveURL(/\/ranking\/hoy$/);
  await expect(page.getByRole('heading', { name: 'Ranking de hoy' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Ranking' })).toHaveAttribute('aria-current', 'page');
  // Gane quien gane, sale el que gano: si fue el mio, defendiendo.
  const fila = page.locator(`main a[href="/b/${won ? suyo : mio}"]`).first();
  await expect(fila).toContainText('1 ganada');
  await expect(fila).toContainText('0 perdidas');

  const pestanas = page.getByRole('navigation', { name: 'Qué ranking ver' });
  await pestanas.getByRole('link', { name: 'Histórico' }).click();
  await expect(page).toHaveURL(/\/ranking$/);
  await expect(pestanas.getByRole('link', { name: 'Histórico' })).toBeFocused();
  await expect(pestanas.locator('[aria-current="page"]')).toHaveText(['Histórico']);
  await pestanas.getByRole('link', { name: 'Hoy' }).click();
  await expect(page).toHaveURL(/\/ranking\/hoy$/);
});

test('«Los más buscados» y «Nadie los baja», cada uno en su pestaña y con su dirección', async ({
  page,
  browser,
}) => {
  const crear = async (contexto: typeof page.request, name: string) => {
    const res = await contexto.post('/api/brutes', { data: { name, gender: 'male' } });
    return ((await res.json()) as { brute: { slug: string } }).brute.slug;
  };
  const otro = await browser.newContext();
  const mio = await crear(page.request, `Mio ${aleatorio()}`);
  const suyo = await crear(otro.request, `Suyo ${aleatorio()}`);
  const pelea = await otro.request.post(`/api/brutes/${suyo}/fights`, {
    data: { opponentSlug: mio },
  });
  expect(pelea.ok(), await pelea.text()).toBe(true);
  await otro.close();

  await page.goto('/ranking/hoy');
  // Me han atacado: sale el aviso.
  await page.getByRole('button', { name: 'Entendido' }).click();
  const solapas = page.getByRole('group', { name: 'Qué ranking de hoy ver' });
  await solapas.getByRole('button', { name: 'Los más buscados' }).click();
  await expect(page).toHaveURL(/\/ranking\/hoy\?ver=buscados$/);
  await expect(page.locator(`main a[href="/b/${mio}"]`).first()).toContainText('1 rival');
  await expect(page.locator(`main a[href="/b/${suyo}"]`)).toHaveCount(0);
  await page.reload();
  await expect(solapas.getByRole('button', { name: 'Los más buscados' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/ranking?ver=invictos');
  await expect(page.getByText('Los que llevan más defensas ganadas seguidas.')).toBeVisible();
  await expect(page.locator('.jefe')).toHaveCount(0);
});

test('en «Nadie los baja», el primero con su retrato y las defensas dichas enteras', async ({
  page,
}) => {
  const { brutes } = (await (await page.request.get('/api/ranking')).json()) as Ranking;
  const { appearance } = brutes[0]!;
  const fila = (rank: number, defensas: number) => ({
    rank,
    name: `Firme ${rank}`,
    slug: `firme-${rank}`,
    level: 5,
    defensas,
    appearance,
  });
  await page.route('**/api/ranking/defensas', (ruta) =>
    ruta.fulfill({ json: { brutes: [fila(1, 8), fila(2, 6)], total: 2, mio: null } }),
  );
  await page.goto('/ranking?ver=invictos');
  const jefe = page.locator('.jefe');
  await expect(jefe).toHaveAttribute('href', '/b/firme-1');
  await expect(jefe.locator('.marco-jefe')).toHaveAttribute('data-forma', 'escudo');
  await expect(jefe.locator('dl')).toHaveText(/defensas seguidas\s*8\s*nivel\s*5/);
  const filas = page.locator('.rk-panel .rk-fila');
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText('6 defensas');
  await expect(filas).toContainText('Nivel 5');
});

test('«Los más temidos» va por porcentaje', async ({ page }) => {
  const { brutes } = (await (await page.request.get('/api/ranking')).json()) as Ranking;
  const { appearance } = brutes[0]!;
  const fila = (rank: number, wins: number, losses: number) => ({
    rank,
    name: `Bravo ${rank}`,
    slug: `bravo-${rank}`,
    level: 5,
    wins,
    losses,
    appearance,
  });
  await page.route('**/api/ranking/temidos', (ruta) =>
    ruta.fulfill({ json: { brutes: [fila(1, 42, 22), fila(2, 250, 143)], total: 2, mio: null } }),
  );
  await page.goto('/ranking');
  await page
    .getByRole('group', { name: 'Qué ranking histórico ver' })
    .getByRole('button', { name: 'Los más temidos' })
    .click();
  await expect(page).toHaveURL(/\/ranking\?ver=temidos$/);
  await expect(page.locator('.jefe .marco-jefe')).toHaveAttribute('data-forma', 'filos');
  await expect(page.locator('.jefe dl')).toHaveText(/de victorias\s*65,6\s%\s*nivel\s*5/);
  await expect(page.locator('.rk-panel .rk-fila')).toContainText('63,6');
  await expect(page.locator('.rk-panel .rk-fila')).toContainText('Ganó 250 de 393');
});

test('«Los más altos» va por peldaños, y dice cuánto le falta al mío', async ({ page }) => {
  const { brutes } = (await (await page.request.get('/api/ranking')).json()) as Ranking;
  const { appearance } = brutes[0]!;
  const alto = (n: number, creado: string) => ({
    name: `Alto ${n}`,
    slug: `alto-${n}`,
    appearance,
    creado,
  });
  await page.route('**/api/ranking/altos', (ruta) =>
    ruta.fulfill({
      json: {
        peldanos: [
          { level: 15, total: 2, brutes: [alto(1, '2026-12-12'), alto(2, '2026-11-28')] },
          { level: 13, total: 30, brutes: [alto(3, '2026-12-01')] },
        ],
        mio: { name: 'El Mío', slug: 'el-mio', appearance, level: 11, faltan: 2 },
      },
    }),
  );
  await page.goto('/ranking?ver=altos');
  await expect(page.locator('main h2')).toHaveText(['Nivel 15', 'Nivel 13']);
  const arriba = page.getByRole('region', { name: 'Nivel 15' });
  await expect(arriba).toContainText('2 peleones');
  await expect(arriba.getByRole('link')).toHaveText([/Alto 1.*12 dic/, /Alto 2.*28 nov/]);
  await expect(arriba.getByRole('link').first()).toHaveAttribute('href', '/b/alto-1');
  await expect(page.getByRole('region', { name: 'Nivel 13' })).toContainText('Y 29 más.');
  await expect(page.locator('.rk-propia')).toContainText('Le faltan 2 niveles');
});

test.describe('en el móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('las cuatro del histórico, en una fila y con el nombre entero arriba', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/ranking');
    const solapas = page.getByRole('group', { name: 'Qué ranking histórico ver' });
    await expect(solapas.getByRole('button')).toHaveText([
      'Ganadas',
      'Temidos',
      'Defensas',
      'Altos',
    ]);
    const cajas = await solapas
      .getByRole('button')
      .evaluateAll((b) =>
        b.map((x) => [x.getBoundingClientRect().top, x.scrollWidth - x.clientWidth]),
      );
    expect(new Set(cajas.map(([arriba]) => arriba)).size).toBe(1);
    expect(cajas.every(([, sobra]) => sobra === 0)).toBe(true);
    await solapas.getByRole('button', { name: 'Defensas' }).click();
    await expect(page.getByRole('heading', { name: 'Nadie los baja' })).toBeInViewport();
    await expect(page).toHaveURL(/ver=invictos$/);
  });

  test('se pasa de una tabla a otra con el dedo, también a mitad de la lista', async ({ page }) => {
    const filas = (n: number, prefijo: string, brute: object) =>
      Array.from({ length: n }, (_, i) => ({
        ...brute,
        rank: i + 1,
        name: `${prefijo} ${i + 1}`,
        slug: `${prefijo.toLowerCase()}-${i + 1}`,
        level: 5,
        wins: 3,
        losses: 1,
        rivales: 4,
      }));
    const { brutes } = (await (await page.request.get('/api/ranking')).json()) as Ranking;
    const { appearance } = brutes[0]!;
    const cierraA = new Date(Date.now() + 3_600_000).toISOString();
    await page.route('**/api/ranking/hoy', (ruta) =>
      ruta.fulfill({
        json: { brutes: filas(50, 'Gana', { appearance }), total: 50, mio: null, cierraA },
      }),
    );
    await page.route('**/api/ranking/buscados', (ruta) =>
      ruta.fulfill({
        json: { brutes: filas(3, 'Busca', { appearance }), total: 3, mio: null, cierraA },
      }),
    );
    // Los toques uno a uno: `synthesizeScrollGesture` no mueve nada en Chromium sin ventana.
    const cdp = await page.context().newCDPSession(page);
    const deslizar = async (xDistance: number, pasos = 14) => {
      const punto = (x: number) => [{ x, y: 420 }];
      const desde = xDistance < 0 ? 330 : 60;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(desde) });
      for (let i = 1; i <= pasos; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: punto(desde + (xDistance * i) / pasos),
        });
        await page.waitForTimeout(16);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };

    await page.goto('/ranking/hoy');
    await expect(page.getByText('Gana 1', { exact: true })).toBeVisible();
    await page.getByText('Gana 30', { exact: true }).scrollIntoViewIfNeeded();
    await deslizar(-280);
    await expect(page).toHaveURL(/\?ver=buscados$/);
    // La corta empieza a la vista, con sus solapas encima, y la larga ya no se puede enfocar.
    await expect(page.getByText('Busca 1', { exact: true })).toBeInViewport();
    const barra = (await page.locator('.barra-superior').boundingBox())!;
    const solapa = (await page.getByRole('button', { name: 'Los más buscados' }).boundingBox())!;
    expect(solapa.y).toBeGreaterThanOrEqual(barra.y + barra.height);
    await expect(page.locator('.deslizable > section').first()).toHaveAttribute('inert', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await deslizar(280);
    await expect(page).toHaveURL(/\/ranking\/hoy$/);
    await expect(page.getByText('Gana 1', { exact: true })).toBeInViewport();

    // Tocar la solapa hace lo mismo, tambien si algo corta el camino: antes volvia a la de antes.
    await page.locator('.deslizable').evaluate((caja) => {
      caja.addEventListener('scroll', () => caja.scrollTo({ left: 0, behavior: 'instant' }), {
        once: true,
      });
    });
    await page.getByRole('button', { name: 'Los más buscados' }).click();
    await expect(page.getByText('Busca 3', { exact: true })).toBeInViewport();
    await expect(page).toHaveURL(/\?ver=buscados$/);

    // Un empujon corto basta, y el siguiente vale aunque la tabla aun este llegando.
    await page.goto('/ranking');
    await expect(page.locator('.jefe, .fila').first()).toBeVisible();
    for (let n = 0; n < 3; n++) await deslizar(-75, 3);
    await expect(page).toHaveURL(/\?ver=altos$/);
  });
});
