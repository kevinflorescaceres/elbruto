import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type BrowserContext } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, prisma } from '../apps/server/src/db.js';
import { BASE } from './servidor.js';

const nombre = (prefijo: string): string => `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;

/**
 * Un guardian con dos peleones de nivel 3, y su cookie en ese navegador. Van
 * directos a la base: crear por la API gasta el cupo de creaciones por hora
 * (`flujo.spec.ts` lo necesita) y llegar a nivel 3 peleando llevaria una docena
 * de combates.
 */
async function pareja(contexto: BrowserContext, prefijo: string): Promise<string[]> {
  const token = randomBytes(32).toString('base64url');
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } } },
  });
  await contexto.addCookies([{ name: 'camorra', value: token, url: BASE }]);
  const nombres: string[] = [];
  for (const n of ['uno', 'dos']) {
    const b = createBrute(nombre(`${prefijo} ${n}`), 'male');
    await prisma.brute.create({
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
    nombres.push(b.name);
  }
  return nombres;
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('un 2v2 se reta, se ve y queda en el historial de los dos', async ({ browser }) => {
  const mio = await browser.newContext();
  const suyo = await browser.newContext();
  const pagina = await mio.newPage();

  // Sin peleones de nivel 3, la pagina dice que falta.
  await pagina.goto('/2v2');
  await expect(pagina.getByRole('heading', { name: 'Aún no puedes entrar' })).toBeVisible();

  const mios = await pareja(mio, 'Duo');
  const suyos = await pareja(suyo, 'Rival');

  await pagina.goto('/2v2');
  // Con justo dos, van los dos sin elegir.
  await expect(pagina.getByText('Tienes justo dos peleones listos')).toBeVisible();
  await pagina.getByRole('button', { name: 'Qué parejas salen' }).click();
  await expect(pagina.locator('.pista-toque:popover-open')).toContainText('más o menos');
  await pagina.screenshot({ path: 'test-results/pista-duos.png' });
  await pagina.keyboard.press('Escape');
  const rival = pagina.getByRole('button', { name: new RegExp(suyos[0] ?? '') });
  await expect(rival).toBeVisible();
  await rival.click();
  await pagina.getByRole('button', { name: /^Pelear contra/ }).click();

  // La repeticion: el marcador del 2v2 lleva cuatro barras, cada una con su cabeza.
  await expect(pagina).toHaveURL(/\/2v2\/[\w-]+$/);
  await expect(pagina.locator('.marcador-equipos .vida-con-cabeza')).toHaveCount(4);
  await expect(pagina.locator('.vida-cabeza svg')).toHaveCount(4);
  await pagina.getByRole('button', { name: /Ir al final/ }).click();
  await expect(pagina.getByRole('heading', { name: /^(Ganasteis|Perdisteis)$/ })).toBeVisible();

  // Abierta desde el enlace, la pelea viene dentro del HTML: no se pide aparte.
  const enlace = await browser.newContext();
  const visita = await enlace.newPage();
  const pedidos: string[] = [];
  visita.on('request', (r) => pedidos.push(new URL(r.url()).pathname));
  await visita.goto(pagina.url());
  await expect(visita.getByRole('button', { name: 'Pausa' })).toBeEnabled();
  expect(pedidos.filter((p) => p.startsWith('/api/2v2/'))).toEqual([]);
  await enlace.close();

  // No gasta peleas del dia ni da experiencia.
  const despues = await prisma.brute.findMany({ where: { name: { in: mios } } });
  expect(despues.map((b) => [b.level, b.xp, b.fightsToday])).toEqual([
    [3, 0, 0],
    [3, 0, 0],
  ]);

  // En el historial de los dos, y no en la ficha de ninguno.
  await pagina.getByRole('link', { name: 'Otro 2v2' }).click();
  await expect(pagina.locator('.historial li')).toHaveCount(1);
  const paginaSuya = await suyo.newPage();
  await paginaSuya.goto('/2v2');
  await expect(paginaSuya.getByText('(te retaron)')).toBeVisible();
  const slug = despues[0]?.slug ?? '';
  await pagina.goto(`/b/${slug}`);
  await expect(pagina.getByText('Todavía no ha peleado.')).toBeVisible();

  await mio.close();
  await suyo.close();
});
