/** «Mis logros»: el aviso al final del combate, el punto en el enlace y la pagina. */
import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, prisma } from '../apps/server/src/db.js';
import { vigilarCSP } from './csp.js';
import { BASE } from './servidor.js';

test('ganar un logro se dice al final, deja un punto y queda con su fecha', async ({
  page,
  context,
}) => {
  const csp = vigilarCSP(page);
  const token = randomBytes(32).toString('base64url');
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } } },
  });
  await context.addCookies([{ name: 'camorra', value: token, url: BASE }]);
  const crear = (prefijo: string, stat: number, extra: object) => {
    const b = createBrute(`${prefijo} ${Math.random().toString(36).slice(2, 7)}`, 'male');
    const { weapons, skills, pets, name, slug } = b;
    return prisma.brute.create({
      data: {
        ...{ weapons, skills, pets, name, slug, level: 10, xp: 0 },
        ...{ endurance: stat, strength: stat, agility: stat, speed: stat },
        appearance: asJson(b.appearance),
        ...extra,
      },
    });
  };
  const mio = await crear('Fuerte', 400, { keeperId: keeper.id, racha: 4, mejorRacha: 4 });
  const rival = await crear('Flojo', 1, {});
  await prisma.progresoLogro.create({
    data: { keeperId: keeper.id, logro: 'podios', progreso: 4 },
  });
  await prisma.logroGanado.createMany({
    data: [
      { nivel: 1, dia: '2026-12-05' },
      { nivel: 2, dia: '2026-12-20' },
    ].map((g) => ({ ...g, keeperId: keeper.id, logro: 'podios', vistoEn: new Date() })),
  });

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/b/${mio.slug}/arena`);
  await page.getByRole('button', { name: 'Buscar por nombre' }).click();
  await page.getByRole('searchbox', { name: 'Buscar rival por nombre' }).fill(rival.name);
  await page.getByRole('button', { name: `Pelear contra ${rival.name}`, exact: true }).click();
  await expect(page).toHaveURL(/\/fight\//);
  await page.getByRole('button', { name: 'Ir al final' }).click();
  const fin = page.getByRole('dialog', { name: 'Ganaste' });
  await expect(fin.getByText(/^Logros: .*5 victorias seguidas/)).toBeVisible();
  await page.screenshot({ path: 'test-results/logros-fin-360.png' });

  await page.goto('/mis-peleones');
  const enlace = page.getByRole('main').getByRole('link', { name: 'Mis logros (hay nuevos)' });
  await expect(enlace).toBeVisible();
  await page.screenshot({ path: 'test-results/logros-enlace-360.png' });
  const vistos = page.waitForResponse('**/api/logros/vistos');
  // Lenta: si se apuntaban como vistos antes de que llegara, salian sin su «nuevo».
  await page.route('**/api/logros', async (ruta) => {
    await page.waitForTimeout(400);
    await ruta.continue();
  });
  await enlace.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mis logros' })).toBeVisible();
  const racha = page.locator('.logro', { hasText: 'Mejor racha' });
  await expect(racha.getByText('5 de 10')).toBeVisible();
  await vistos;
  await page.waitForTimeout(600);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await expect(racha.getByText('(nuevo)')).toBeAttached();
  const podios = page.locator('.logro', { hasText: 'Quedar entre los tres' });
  // De entrada, una linea por logro: los pasos estan plegados.
  await expect(podios.getByText('100 podios')).toBeHidden();
  await expect(podios.getByText('20/12/2026')).toBeVisible();
  await page.screenshot({ path: 'test-results/logros-360.png', fullPage: true });
  await podios.locator('summary').click();
  await expect(podios.getByText('100 podios')).toBeVisible();
  await expect(podios.getByText('Vas en el peldaño 2 de 7')).toBeVisible();
  await expect(podios.locator('.actual')).toHaveText('3 podios20 de diciembre de 2026');
  await expect(podios.locator('.pasado')).toHaveText('1 podio5 de diciembre de 2026');
  await expect(podios.getByRole('img', { name: 'Progreso: 4 de 5' })).toBeVisible();
  await expect(page.getByText('tus logros se quedan en este navegador')).toBeVisible();
  await page.screenshot({ path: 'test-results/logros-abierto-360.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Con la letra al doble, el progreso baja de linea en vez de pisar el nombre.
  const pisados = await page.evaluate(() => {
    const raiz = document.documentElement;
    const css = getComputedStyle(raiz);
    for (const t of ['--t-entrada', '--t-cuerpo', '--t-apoyo', '--t-meta', '--t-h3'])
      raiz.style.setProperty(t, `calc(2 * ${css.getPropertyValue(t)})`);
    document.body.style.fontSize = 'var(--t-cuerpo)';
    return [...document.querySelectorAll('.logro-linea')].filter((linea) => {
      const nombre = document.createRange();
      nombre.selectNodeContents(linea.querySelector('h3')!);
      const [a, b] = [
        nombre.getBoundingClientRect(),
        linea.lastElementChild!.getBoundingClientRect(),
      ];
      return a.right > b.left && a.left < b.right && a.bottom > b.top + 8 && a.top < b.bottom - 8;
    }).length;
  });
  expect(pisados).toBe(0);
  await page.screenshot({ path: 'test-results/logros-letra-360.png' });

  // Vistos ya no son nuevos, tampoco entrando directo.
  await page.setViewportSize({ width: 1280, height: 900 });
  expect((await page.goto('/mis-logros'))?.status()).toBe(200);
  await expect(racha.locator('.logro-ultimo')).toContainText('5 victorias seguidas · ');
  await expect(page.getByText('(nuevo)')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/logros-1280.png', fullPage: true });
  await page.goto('/mis-peleones');
  await expect(page.getByRole('main').getByRole('link', { name: 'Mis logros' })).toHaveText(
    'Mis logros',
  );
  expect(csp).toEqual([]);
});
