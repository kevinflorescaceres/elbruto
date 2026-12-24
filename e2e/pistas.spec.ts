import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, prisma } from '../apps/server/src/db.js';
import { BASE } from './servidor.js';

test.use({ viewport: { width: 360, height: 640 } });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('en el móvil, las cifras y los «?» se explican al tocarlos', async ({ page, context }) => {
  // Directo a la base, como en `duos.spec.ts`: crear por la API gasta el cupo por hora.
  const token = randomBytes(32).toString('base64url');
  const b = createBrute(`Pista ${Math.random().toString(36).slice(2, 7)}`, 'male');
  await prisma.keeper.create({
    data: {
      sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } },
      brutes: {
        create: {
          name: b.name,
          slug: b.slug,
          level: 1,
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
      },
    },
  });
  await context.addCookies([{ name: 'camorra', value: token, url: BASE }]);

  const abierta = page.locator('.pista-toque:popover-open');
  const tocar = async (nombre: string | RegExp, texto: string, foto: string) => {
    await page.getByRole('button', { name: nombre }).click();
    await expect(abierta).toHaveCount(1);
    await expect(abierta).toContainText(texto);
    await expect(abierta).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/pista-${foto}.png` });
    await page.keyboard.press('Escape');
    await expect(abierta).toHaveCount(0);
  };

  await page.goto(`/b/${b.slug}`);
  await tocar(/^Vida \d+$/, 'si llega a cero, pierde', 'vida');
  await tocar(/^Reflejos \d+$/, 'Esquivas más', 'reflejos');
  await tocar(/^Ritmo \d+$/, 'Actúas más a menudo', 'ritmo');
  await tocar('Cómo se recluta', 'Cuenta cada peleón', 'recluta');

  await page.goto('/mis-peleones');
  await tocar('Para qué sirve otro peleón', 'sus propias peleas', 'mis-peleones');

  // El «?» esta junto a la casilla y no la toca. Sin claves en el servidor no se ofrece: se finge una.
  // Y Chromium sin ventana da los avisos por bloqueados siempre, aun con `grantPermissions`.
  await page.addInitScript(() =>
    Object.defineProperty(Notification, 'permission', { get: () => 'default' }),
  );
  await page.route('**/api/push/clave', (ruta) => ruta.fulfill({ json: { clave: 'BPrueba' } }));
  await page.goto('/opciones');
  await tocar('Cómo llega el aviso', 'a este dispositivo', 'opciones');
  await expect(page.getByRole('checkbox', { name: /Avisarme cuando vuelvan/ })).not.toBeChecked();
});
