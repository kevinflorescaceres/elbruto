import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

/** Por la API, sin enlace pendiente en el navegador: se puede pelear ya. */
async function crear(contexto: BrowserContext, nombre: string): Promise<string> {
  const res = await contexto.request.post('/api/brutes', {
    data: { name: nombre, gender: 'male' },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return ((await res.json()) as { brute: { slug: string } }).brute.slug;
}

const esperarRetos = (page: Page) => expect(page.locator('.reto .boton').first()).toBeVisible();

test('se elige con quien se sale y se reta de un toque', async ({ page, context, browser }) => {
  const csp = vigilarCSP(page);
  const uno = `Uno ${aleatorio()}`;
  const dos = `Dos ${aleatorio()}`;
  await crear(context, uno);
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);

  // Con uno solo no hay nada que elegir.
  await page.goto('/');
  await esperarRetos(page);
  await expect(page.getByRole('radio')).toHaveCount(0);

  const slugDos = await crear(context, dos);
  // Lento a proposito: al cambiar no pueden quedar a la vista los rivales del anterior.
  let soltar = (): void => {};
  const espera = new Promise<void>((listo) => (soltar = listo));
  await page.route(`**/api/brutes/${slugDos}/recomendadas**`, async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await page.goto('/');
  const pelear = page.getByRole('region', { name: 'A pelear' });
  await expect(pelear.getByRole('radio', { name: new RegExp(uno) })).toBeChecked();
  await expect(pelear.locator('.peleon-propio')).toHaveCount(1);
  await expect(page.getByRole('list', { name: `Peleas recomendadas para ${uno}` })).toBeVisible();

  await pelear.getByRole('radio', { name: new RegExp(dos) }).check();
  await expect(pelear.locator('.peleon-propio').getByText(dos)).toBeVisible();
  await expect(page.locator('.reto .boton')).toHaveCount(0);
  soltar();
  const deDos = page.getByRole('list', { name: `Peleas recomendadas para ${dos}` });
  await expect(deDos.getByText('Gratis hoy')).toBeVisible();

  await deDos.getByRole('button', { name: /^Retar gratis a / }).click();
  await expect(page).toHaveURL(/\/fight\//);
  await page.goBack();
  // Sigue el mismo, con sus seis peleas y sin la gratis.
  const elegido = pelear.getByRole('radio', { name: new RegExp(dos) });
  await expect(elegido).toBeChecked();
  await expect(elegido).toHaveAccessibleName(/6 peleas/);
  await expect(page.getByText('Gratis hoy')).toHaveCount(0);
  expect(csp).toEqual([]);
});

test('elegir a uno agotado no da el dia por terminado', async ({ page, context }) => {
  const listo = `Listo ${aleatorio()}`;
  const agotado = `Agotado ${aleatorio()}`;
  await crear(context, listo);
  const slugAgotado = await crear(context, agotado);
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
    const me = (await respuesta.json()) as { brutes: { slug: string; fightsLeftToday: number }[] };
    for (const b of me.brutes) if (b.slug === slugAgotado) b.fightsLeftToday = 0;
    await ruta.fulfill({ response: respuesta, json: me });
  });
  await page.route(`**/api/brutes/${slugAgotado}/recomendadas**`, (ruta) =>
    ruta.fulfill({ json: { recomendadas: [], vencidos: [] } }),
  );
  await page.goto('/');
  await page.getByRole('radio', { name: new RegExp(agotado) }).check();
  await expect(page.getByText('Por hoy se acabó.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A pelear' })).toBeVisible();
  await expect(page.getByText('hazte otro', { exact: false })).toHaveCount(0);
});

test('con el enlace sin guardar no se recomienda a nadie', async ({ page, context }) => {
  const nombre = `Suelto ${aleatorio()}`;
  const slug = await crear(context, nombre);
  await page.addInitScript(
    (enlace) => localStorage.setItem('camorra:enlaces-pendientes', JSON.stringify([enlace])),
    { slug, nombre, url: 'http://127.0.0.1/claim/x' },
  );
  await page.goto('/');
  await expect(page.getByText('Antes, guarda su enlace.')).toBeVisible();
  await expect(page.locator('.reto .boton')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'A pelear' })).toBeVisible();
});

test('con una pelea arrancando no se lanza otra ni se cambia de peleón', async ({
  page,
  context,
  browser,
}) => {
  const slugs = [
    await crear(context, `Ana ${aleatorio()}`),
    await crear(context, `Eva ${aleatorio()}`),
  ];
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);
  let soltar = (): void => {};
  const espera = new Promise<void>((listo) => (soltar = listo));
  const peleas: string[] = [];
  await page.route('**/api/brutes/*/opponents**', async (ruta) => {
    await espera;
    await ruta.continue();
  });
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/fights')) peleas.push(r.url());
  });
  await page.goto('/');
  await esperarRetos(page);
  const elegido = await page.getByRole('radio', { checked: true }).getAttribute('value');
  expect(slugs).toContain(elegido);
  await page.getByRole('button', { name: 'Pelea al azar' }).click();
  for (const radio of await page.getByRole('radio').all()) await expect(radio).toBeDisabled();
  for (const boton of await page.locator('.reto .boton').all()) await expect(boton).toBeDisabled();
  soltar();
  await expect(page).toHaveURL(/\/fight\//);
  expect(peleas).toEqual([expect.stringContaining(`/brutes/${elegido}/fights`)]);
});

test('en mis peleones también se pelea al azar, y el dado no hace crecer la tarjeta', async ({
  page,
  context,
  browser,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const slug = await crear(context, `Dado ${aleatorio()}`);
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);
  for (const ruta of ['/', '/mis-peleones']) {
    await page.goto(ruta);
    await expect(page.getByRole('button', { name: 'Pelea al azar' })).toBeVisible();
    // Los dos a la vez: arriba aun pueden estar llegando las recomendadas.
    const cajas = await page.locator('.peleon-propio .boton').evaluateAll((botones) =>
      botones.map((b) => {
        const { top, height } = b.getBoundingClientRect();
        return { top, height };
      }),
    );
    expect(cajas).toHaveLength(2);
    expect(cajas[1]).toEqual(cajas[0]);
  }
  const pelea = page.waitForRequest((r) => r.url().endsWith(`/brutes/${slug}/fights`));
  await page.getByRole('button', { name: 'Pelea al azar' }).click();
  await pelea;
  await expect(page).toHaveURL(/\/fight\//);
});

test('si el reto falla, el foco sigue en su botón y se piden otras', async ({
  page,
  context,
  browser,
}) => {
  await crear(context, `Foco ${aleatorio()}`);
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);
  let pedidas = 0;
  page.on('request', (r) => (pedidas += r.url().includes('/recomendadas') ? 1 : 0));
  await page.route('**/api/brutes/*/fights', (ruta) =>
    ruta.fulfill({ status: 400, json: { error: 'Ese oponente no es de tu nivel' } }),
  );
  await page.goto('/');
  await esperarRetos(page);
  const antes = pedidas;
  const boton = page.locator('.reto .boton').first();
  await boton.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Ese oponente no es de tu nivel');
  await expect(boton).toBeFocused();
  await expect.poll(() => pedidas).toBeGreaterThan(antes);
});

test('al acabar se sigue peleando desde el modal, también con solo la gratis', async ({
  page,
  context,
  browser,
}) => {
  const slug = await crear(context, `Sigue ${aleatorio()}`);
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);
  await crear(await browser.newContext(), `Rival ${aleatorio()}`);
  // La primera, contra otro que no sea el rival del dia: la gratis sigue sin usar.
  const { recomendadas } = (await (
    await context.request.get(`/api/brutes/${slug}/recomendadas`)
  ).json()) as { recomendadas: { motivo: string; rival: { slug: string } }[] };
  const gratis = recomendadas.find((r) => r.motivo === 'gratis')!.rival.slug;
  await page.route(`**/api/brutes/${slug}/opponents**`, async (ruta) => {
    const respuesta = await ruta.fetch();
    const { opponents } = (await respuesta.json()) as { opponents: { slug: string }[] };
    await ruta.fulfill({
      response: respuesta,
      json: { opponents: opponents.filter((o) => o.slug !== gratis) },
    });
  });
  await page.goto('/');
  await esperarRetos(page);
  let sinPeleas = false;
  await page.route(`**/api/brutes/${slug}`, async (ruta) => {
    const respuesta = await ruta.fetch();
    const b = (await respuesta.json()) as Record<string, unknown>;
    await ruta.fulfill({
      response: respuesta,
      json: sinPeleas ? { ...b, fightsLeftToday: 0 } : b,
    });
  });
  await page.getByRole('button', { name: 'Pelea al azar' }).click();
  await expect(page).toHaveURL(/\/fight\//);
  const primera = page.url();
  const fin = page.locator('.fin-modal[open]');
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await expect(fin).toBeVisible();
  // Si perdio, la revancha contra ese mismo. La gratis, plegada con los demas rivales.
  const perdio = (await page.getByRole('dialog', { name: 'Perdiste' }).count()) > 0;
  await expect(fin.getByRole('button', { name: /^Revancha contra / })).toHaveCount(perdio ? 1 : 0);
  await expect(fin.getByText(/^Te quedan \d peleas y una gratis$/)).toBeVisible();
  const deGratis = fin.getByRole('button', { name: /^Retar gratis a / });
  await expect(deGratis).toBeHidden();
  const otros = fin.getByRole('button', { name: 'Otros rivales' });
  await otros.click();
  await expect(otros).toHaveAttribute('aria-expanded', 'true');
  await expect(deGratis).toBeInViewport();
  // Al abrir, el modal se mueve: un doble toque en «Otros rivales» no puede caer en «Retar».
  const [abre, reta] = [(await otros.boundingBox())!, (await deGratis.boundingBox())!];
  expect(abre.x + abre.width).toBeLessThan(reta.x);
  // Un solo principal, tambien con la lista abierta: la revancha o «Buscar pelea».
  await expect(fin.locator('.boton.principal')).toHaveCount(1);
  await expect(fin.getByRole('link', { name: 'Buscar pelea' })).toBeVisible();

  // Con las del dia gastadas queda la gratis: no se da el dia por acabado.
  sinPeleas = true;
  await page.reload();
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await expect(fin.getByText('Te queda la gratis de hoy')).toBeVisible();
  await expect(fin.getByText('Por hoy se acabó.', { exact: false })).toHaveCount(0);

  // Si no se puede pelear, se dice ahi mismo y se puede volver a intentar.
  const pelear = `**/api/brutes/${slug}/fights`;
  await page.route(pelear, (ruta) =>
    ruta.request().method() === 'POST' ? ruta.fulfill({ status: 503, json: {} }) : ruta.fallback(),
  );
  await fin.getByRole('button', { name: /^Retar gratis a / }).click();
  await expect(fin.getByRole('alert')).toBeInViewport();
  await page.unroute(pelear);

  await fin.getByRole('button', { name: /^Retar gratis a / }).click();
  await expect(page).not.toHaveURL(primera);
  await expect(page).toHaveURL(/\/fight\//);
  await page.getByRole('button', { name: 'Ir al final' }).click();
  await expect(fin).toBeVisible();
  await expect(fin.getByText('Gratis hoy')).toHaveCount(0);
  // Puede quedar una peticion simulada a medias: que no falle por cerrarse la pagina.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
