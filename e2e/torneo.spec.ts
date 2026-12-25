import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { Torneo } from '@camorra/shared';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, gameDay, nextReset, prisma } from '../apps/server/src/db.js';
import { cerrarTorneos } from '../apps/server/src/torneo.js';
import { BASE } from './servidor.js';

const nombre = (prefijo: string): string => `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;

interface Mio {
  id: string;
  name: string;
  slug: string;
}

/**
 * Un guardian con `cuantos` peleones y su cookie en ese navegador. Van directos a la
 * base, como en `duos.spec.ts`: por la API gastan el cupo de creaciones por hora.
 */
async function guardian(contexto: BrowserContext, cuantos: number): Promise<Mio[]> {
  const token = randomBytes(32).toString('base64url');
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } } },
  });
  await contexto.addCookies([{ name: 'camorra', value: token, url: BASE }]);
  const mios: Mio[] = [];
  for (let n = 0; n < cuantos; n++) {
    const b = createBrute(nombre('Copa'), 'male');
    const { id } = await prisma.brute.create({
      data: {
        name: b.name,
        slug: b.slug,
        keeperId: keeper.id,
        level: 3,
        xp: 0,
        endurance: b.endurance,
        strength: b.strength,
        agility: b.agility,
        speed: b.speed,
        weapons: b.weapons,
        skills: b.skills,
        pets: b.pets,
        appearance: asJson(b.appearance),
      },
    });
    mios.push({ id, name: b.name, slug: b.slug });
  }
  return mios;
}

/** El cuadro de hoy con dos mios y dos de otro, ya resuelto. */
async function cuadroDeHoy(browser: Browser) {
  const mio = await browser.newContext();
  const suyo = await browser.newContext();
  const mios = await guardian(mio, 2);
  const suyos = await guardian(suyo, 2);
  const dia = gameDay(new Date());
  await prisma.torneoInscripcion.createMany({
    data: [...mios, ...suyos].map(({ id }) => ({ dia, bruteId: id })),
  });
  await cerrarTorneos();
  await suyo.close();
  return { contexto: mio, pagina: await mio.newPage(), mios, todos: [...mios, ...suyos] };
}

/** Las rondas no se esperan: se mueve su hora, a por venir o a ya pasada. */
async function moverRondas(cuando: 'porVenir' | 'jugadas'): Promise<void> {
  const HORA = 60 * 60 * 1000;
  for (const ronda of [1, 2]) {
    const desde = cuando === 'porVenir' ? ronda * HORA : (ronda - 3) * HORA;
    await prisma.torneoPelea.updateMany({
      where: { ronda },
      data: { visibleDesde: new Date(Date.now() + desde) },
    });
  }
}

const sinDesplazamiento = (pagina: Page) =>
  pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// Solo hay un torneo por dia: cada prueba parte sin el que dejara otra.
test.beforeEach(async () => {
  // A punto de medianoche cambia el dia a media prueba: se deja pasar.
  const falta = nextReset(new Date()).getTime() - Date.now();
  if (falta < 70_000) {
    test.setTimeout(120_000);
    await new Promise((seguir) => setTimeout(seguir, falta + 1000));
  }
  await prisma.torneo.deleteMany();
  await prisma.torneoInscripcion.deleteMany();
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('uno se inscribe, sigue inscrito al volver y se puede quitar', async ({ page, context }) => {
  const [yo] = await guardian(context, 1);
  const name = yo!.name;

  await page.goto('/');
  const linea = page.locator('.torneo-portada a');
  await expect(linea).toHaveText('Torneo de mañana: inscribe a tu peleón.→');
  await linea.click();
  await expect(page).toHaveURL(/\/torneo$/);

  await page.getByRole('button', { name: `Inscribir a ${name}` }).click();
  await expect(page.getByRole('button', { name: `Quitar a ${name}` })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: `Quitar a ${name}` })).toBeVisible();
  await expect(page.locator('.torneo-inscritos')).toContainText(name);

  await page.goto('/');
  await expect(linea).toContainText(`${name} va en el torneo de mañana.`);

  await page.goto('/torneo');
  await page.getByRole('button', { name: `Quitar a ${name}` }).click();
  await expect(page.getByRole('button', { name: `Inscribir a ${name}` })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: `Inscribir a ${name}` })).toBeVisible();
});

test('con alguien inscrito y los avisos apagados se ofrece «Avísame»', async ({
  page,
  context,
}) => {
  const [yo] = await guardian(context, 1);
  // Sin claves VAPID en el servidor de pruebas, y sin pantalla Chromium da los avisos por
  // bloqueados: aqui, posibles y sin pedir.
  await page.addInitScript(() =>
    Object.defineProperty(Notification, 'permission', { get: () => 'default' }),
  );
  await page.route('**/api/push/clave', (ruta) => ruta.fulfill({ json: { clave: 'AAAA' } }));
  await page.goto('/opciones');
  const casilla = page.getByLabel(/Avisarme de mis peleas/);
  await expect(casilla).toBeEnabled();
  await expect(casilla).not.toBeChecked();

  const clave = page.waitForResponse('**/api/push/clave');
  await page.goto('/torneo');
  const avisame = page.getByRole('button', { name: 'Avísame' });
  await expect(page.getByRole('button', { name: `Inscribir a ${yo!.name}` })).toBeVisible();
  await expect(avisame).toHaveCount(0);
  await page.getByRole('button', { name: `Inscribir a ${yo!.name}` }).click();
  await clave;
  await expect(avisame).toBeVisible();
  await page.getByRole('button', { name: `Quitar a ${yo!.name}` }).click();
  await expect(avisame).toHaveCount(0);
});

test('al llegar «Avísame», el cuadro no se mueve', async ({ browser }) => {
  const { contexto, pagina } = await cuadroDeHoy(browser);
  await moverRondas('porVenir');
  await pagina.addInitScript(() =>
    Object.defineProperty(Notification, 'permission', { get: () => 'default' }),
  );
  let responder = (): void => {};
  const espera = new Promise<void>((seguir) => (responder = seguir));
  await pagina.route('**/api/push/clave', async (ruta) => {
    await espera;
    await ruta.fulfill({ json: { clave: 'AAAA' } });
  });
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.goto('/torneo');
  const alto = async () => (await pagina.locator('.torneo-hoy').boundingBox())?.y;
  await expect(pagina.locator('.torneo-hoy')).toBeVisible();
  await pagina.evaluate(() => document.fonts.ready.then(() => {}));
  const antes = await alto();
  const avisame = pagina.getByRole('button', { name: 'Avísame' });
  await expect(avisame).toHaveCount(0);
  responder();
  await expect(avisame).toBeVisible();
  expect(await alto()).toBe(antes);
  await contexto.close();
});

test('antes de la hora solo se ven los cruces, y despues la pelea', async ({ browser }) => {
  const { contexto, pagina, todos } = await cuadroDeHoy(browser);
  await moverRondas('porVenir');

  await pagina.goto('/torneo');
  // Lo que sale del servidor, no solo lo que se pinta: ni ganador, ni id, ni la ronda 2.
  const { hoy, campeon } = (await (await pagina.request.get('/api/torneo')).json()) as Torneo;
  expect(campeon).toBeNull();
  const cruces = hoy?.cruces ?? [];
  expect(cruces.map((c) => c.ronda)).toEqual([1, 1, 2]);
  for (const { id, gana } of cruces) expect([id, gana]).toEqual([null, null]);
  expect(cruces.filter((c) => c.ronda === 2).map(({ a, b }) => [a, b])).toEqual([[null, null]]);
  await expect(pagina.locator('.campeon-torneo')).toHaveCount(0);
  const cuadro = pagina.getByRole('group', { name: 'Cuadro del torneo de hoy' });
  for (const { name } of todos) await expect(cuadro).toContainText(name);
  await expect(cuadro.getByRole('link')).toHaveCount(0);
  await expect(pagina.getByRole('link', { name: /Ver (la pelea|su final)/ })).toHaveCount(0);
  await pagina.goto('/');
  await expect(pagina.locator('.torneo-portada')).toContainText(
    /pelea a las \d\d:\d\d contra .+, en semifinales\./,
  );

  await moverRondas('jugadas');
  await pagina.goto('/torneo?ronda=1');
  await cuadro.getByRole('link').first().click();
  await expect(pagina).toHaveURL(/\/torneo\/pelea\/[\w-]+$/);
  await pagina.getByRole('button', { name: /Ir al final/ }).click();
  await pagina.getByRole('link', { name: 'Ver el cuadro' }).click();
  await expect(pagina).toHaveURL(/\/torneo\?ronda=1$/);
  await expect(cuadro.getByRole('link')).toHaveCount(3);
  await contexto.close();
});

test('el campeon lleva la copa en su ficha', async ({ browser }) => {
  const { contexto, pagina } = await cuadroDeHoy(browser);
  await moverRondas('jugadas');
  const final = await prisma.torneoPelea.findFirstOrThrow({
    where: { esFinal: true },
    include: { bruteA: true, bruteB: true },
  });
  const campeon = final.gana === 'B' ? final.bruteB! : final.bruteA!;

  await pagina.goto(`/b/${campeon.slug}`);
  await expect(pagina.getByText('Tiene la copa del torneo')).toBeAttached();
  await pagina.goto('/torneo');
  await expect(pagina.locator('.campeon-torneo')).toContainText(campeon.name);
  await contexto.close();
});

test('en el telefono, el torneo no se sale por el lado', async ({ browser }) => {
  const { contexto, pagina } = await cuadroDeHoy(browser);
  await moverRondas('jugadas');
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.goto('/torneo');
  await expect(pagina.getByRole('heading', { name: 'El de mañana' })).toBeVisible();
  await expect(pagina.locator('.campeon-torneo')).toBeVisible();
  expect(await sinDesplazamiento(pagina)).toBeLessThanOrEqual(0);
  await contexto.close();
});
