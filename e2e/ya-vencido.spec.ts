import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { AvisoPeleas, Recomendadas, RivalArena } from '@camorra/shared';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);
const ENTERO = 'Ya le ganaste hoy · no suma en la competencia';

async function crear(contexto: BrowserContext, nombre: string): Promise<string> {
  const res = await contexto.request.post('/api/brutes', {
    data: { name: `${nombre} ${aleatorio()}`, gender: 'male' },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return ((await res.json()) as { brute: { slug: string } }).brute.slug;
}

/** Quien gana es azar: se marca como vencido al primero de cada respuesta. */
async function conVencido(page: Page): Promise<void> {
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const res = await ruta.fetch();
    const { opponents } = (await res.json()) as { opponents: RivalArena[] };
    // Las tandas siguientes llegan solas: el vencido es uno, de la primera.
    const primera = !ruta.request().url().includes('excluir=');
    await ruta.fulfill({
      response: res,
      json: {
        opponents: opponents.map((o, i) => ({
          ...o,
          vencidoHoy: primera && i === 0,
          rachaContigo: 2,
        })),
      },
    });
  });
  await page.route('**/api/brutes/*/recomendadas*', async (ruta) => {
    const res = await ruta.fetch();
    const r = (await res.json()) as Recomendadas;
    await ruta.fulfill({
      response: res,
      json: { ...r, vencidos: r.recomendadas.slice(0, 1).map((x) => x.rival.slug) },
    });
  });
  await page.route('**/api/avisos/peleas*', async (ruta) => {
    const res = await ruta.fetch();
    const a = (await res.json()) as AvisoPeleas;
    const peleas = a.peleas.map((p) => ({ ...p, gane: false, cobrada: false, vencidoHoy: true }));
    await ruta.fulfill({ response: res, json: { ...a, peleas } });
  });
}

test('se avisa de que a ese rival ya se le gano hoy', async ({ page, context, browser }) => {
  const slug = await crear(context, 'Mio');
  const rival = await browser.newContext();
  const suyo = await crear(rival, 'Rival');
  await crear(await browser.newContext(), 'Otro');
  const ataque = await rival.request.post(`/api/brutes/${suyo}/fights`, {
    data: { opponentSlug: slug },
  });
  expect(ataque.ok(), await ataque.text()).toBe(true);
  await conVencido(page);

  // En el carrusel, un liston en la suya; el historial sigue en las dos, y miden lo mismo.
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(`/b/${slug}/arena`);
  const tarjetas = page.locator('.rival-ficha');
  await expect(
    tarjetas.nth(0).getByRole('button', { name: 'Ya vencido', exact: true }),
  ).toBeVisible();
  await expect(tarjetas.locator('.rival-liston')).toHaveCount(1);
  for (const i of [0, 1])
    await expect(tarjetas.nth(i).locator('.rival-historial')).toHaveText(
      'Le has ganado las últimas 2',
    );
  const [suya, otra] = [await tarjetas.nth(0).boundingBox(), await tarjetas.nth(1).boundingBox()];
  expect(suya!.height).toBeCloseTo(otra!.height, 0);
  await page.screenshot({ path: 'test-results/vencido-carrusel.png' });

  // En la lista de escritorio, solo en la suya.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(page.locator('.ficha-mini .ya-vencido')).toHaveText([ENTERO]);
  await page.screenshot({ path: 'test-results/vencido-lista.png' });

  // En la portada, junto a la revancha y a las recomendadas.
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.ataque .ya-vencido')).toHaveText('Ya le ganaste hoy, no suma');
    await expect(page.locator('.reto .ya-vencido')).toHaveCount(1);
    await page.screenshot({ path: `test-results/vencido-portada-${width}.png`, fullPage: true });
  }
});
