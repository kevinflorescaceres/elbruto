/** La Defensora, donde la ve el jugador: la ficha del campeon, la arena y la pelea. */
import { expect, test, type BrowserContext } from '@playwright/test';
import { conArmaDeCampeon, simulate } from '../packages/engine/src/index.js';
import type { BruteProfile, RivalArena } from '@camorra/shared';
import { asJson, prisma, toEngineBrute } from '../apps/server/src/db.js';

async function crear(contexto: BrowserContext, nombre: string): Promise<string> {
  const res = await contexto.request.post('/api/brutes', {
    data: { name: `${nombre} ${Math.random().toString(36).slice(2, 7)}`, gender: 'male' },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return ((await res.json()) as { brute: { slug: string } }).brute.slug;
}

test('la ficha y la arena avisan de que el campeón se defiende con ella', async ({
  page,
  context,
  browser,
}) => {
  const otro = await browser.newContext();
  const campeon = await crear(otro, 'Campeon');
  const slug = await crear(context, 'Mio');
  // El servidor recuerda el podio de ayer: la cinta se pone en la respuesta.
  await page.route(`**/api/brutes/${campeon}`, async (ruta) => {
    const res = await ruta.fetch();
    const ficha = (await res.json()) as BruteProfile;
    await ruta.fulfill({ response: res, json: { ...ficha, cinta: 'oro' } });
  });
  await page.route('**/api/brutes/*/opponents*', async (ruta) => {
    const res = await ruta.fetch();
    const { opponents } = (await res.json()) as { opponents: RivalArena[] };
    await ruta.fulfill({
      response: res,
      json: { opponents: opponents.map((o) => ({ ...o, cinta: 'oro' })) },
    });
  });
  await page.setViewportSize({ width: 360, height: 780 });

  // Entrando directo la ficha viene dentro del HTML: se llega desde otra pagina.
  await page.goto('/glosario');
  await page.evaluate((a) => {
    history.pushState(null, '', a);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/b/${campeon}`);
  await expect(page.locator('.ficha-premios')).toContainText('se defiende con la Defensora');
  await page.screenshot({ path: 'test-results/campeon-ficha.png' });
  await page.locator('.ficha-armeria').click();
  await expect(page.locator('.armero')).toContainText('Solo si lo atacan');
  await page.screenshot({ path: 'test-results/campeon-armeria.png' });

  await page.goto(`/b/${slug}/arena`);
  const equipo = page.locator('.rival-ficha').first().locator('.rival-equipo-boton').first();
  await equipo.click();
  await expect(page.locator('.rival-pop:popover-open')).toContainText('Defensora');
  await page.screenshot({ path: 'test-results/campeon-arena.png' });
  await page.goto('/competencia');
  await expect(page.locator('.premio').first()).toContainText('El primero se lleva la Defensora');
  await page.screenshot({ path: 'test-results/campeon-competencia.png', fullPage: true });
  await page.goto('/glosario');
  await expect(page.getByText('Del campeón, solo cuando lo atacan').first()).toBeVisible();
  await otro.close();
});

test('la pelea guardada la enseña, aunque el campeón ya sea otro', async ({ page, context }) => {
  const slugs = [await crear(context, 'Reta'), await crear(context, 'Defiende')];
  const [a, b] = await Promise.all(
    slugs.map((slug) => prisma.brute.findUniqueOrThrow({ where: { slug } })),
  );
  const [snapshotA, snapshotB] = [toEngineBrute(a!), conArmaDeCampeon(toEngineBrute(b!))];
  const res = simulate(snapshotA, snapshotB, 5);
  const fight = await prisma.fight.create({
    data: {
      bruteAId: a!.id,
      bruteBId: b!.id,
      winnerId: res.winner === 'A' ? a!.id : b!.id,
      seed: 5,
      engineVersion: res.engineVersion,
      snapshotA: asJson(snapshotA),
      snapshotB: asJson(snapshotB),
      log: asJson(res.log),
    },
  });
  const fallos: string[] = [];
  page.on('pageerror', (e) => fallos.push(e.message));
  await page.goto(`/fight/${fight.id}`);
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/campeon-pelea.png' });
  expect(fallos).toEqual([]);
});
