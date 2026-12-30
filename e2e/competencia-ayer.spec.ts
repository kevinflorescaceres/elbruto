/** «La competencia de ayer» en la portada: como le fue a cada uno y «Ya lo vi». */
import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createBrute } from '../packages/engine/src/index.js';
import { asJson, ayerDeJuego, diaSiguiente, prisma } from '../apps/server/src/db.js';
import { BASE } from './servidor.js';

test('dice cómo quedó cada uno y «Ya lo vi» lo quita', async ({ page, context }) => {
  const token = randomBytes(32).toString('base64url');
  const keeper = await prisma.keeper.create({
    data: { sessions: { create: { tokenHash: createHash('sha256').update(token).digest('hex') } } },
  });
  await context.addCookies([{ name: 'camorra', value: token, url: BASE }]);
  const nuevos = await Promise.all(
    ['Primero', 'Sexto', 'Séptimo', 'Nadie', 'Tapado'].map((prefijo) => {
      const b = createBrute(`${prefijo} ${Math.random().toString(36).slice(2, 7)}`, 'male');
      const { endurance, strength, agility, speed, weapons, skills, pets, name, slug } = b;
      return prisma.brute.create({
        data: {
          ...{ endurance, strength, agility, speed, weapons, skills, pets, name, slug },
          keeperId: keeper.id,
          level: 1,
          xp: 0,
          appearance: asJson(b.appearance),
        },
      });
    }),
  );
  const [primero, sexto, septimo, nadie, tapado] = nuevos as [
    (typeof nuevos)[0],
    (typeof nuevos)[0],
    (typeof nuevos)[0],
    (typeof nuevos)[0],
    (typeof nuevos)[0],
  ];
  const dia = ayerDeJuego();
  // Anteayer, sin restar horas: el dia cuyo siguiente es ayer.
  const antes = new Date(`${dia}T00:00:00Z`);
  antes.setUTCDate(antes.getUTCDate() - 1);
  const anteayer = antes.toISOString().slice(0, 10);
  expect(diaSiguiente(anteayer)).toBe(dia);
  // Que el servidor no intente cerrar un dia que aqui se escribe a mano.
  await prisma.diaCerrado.createMany({ data: [{ dia }], skipDuplicates: true });
  await prisma.resultado.createMany({
    data: [
      { dia, bruteId: primero.id, tramo: 'bajo', puesto: 1, ganadas: 5, perdidas: 1, puntos: 17 },
      { dia, bruteId: sexto.id, tramo: 'alto', puesto: 6, ganadas: 3, perdidas: 2 },
      { dia, bruteId: septimo.id, tramo: 'alto', puesto: 7, ganadas: 1, perdidas: 4 },
      { dia, bruteId: nadie.id, tramo: 'bajo', puesto: null, ganadas: 0, perdidas: 4 },
      // Ya entraban dos de los suyos: no sale.
      { dia, bruteId: tapado.id, tramo: 'bajo', puesto: null, ganadas: 2, perdidas: 4 },
    ],
  });
  await prisma.podio.deleteMany({ where: { dia: anteayer, tramo: 'bajo', puesto: 2 } });
  await prisma.podio.create({
    data: { dia: anteayer, tramo: 'bajo', puesto: 2, bruteId: sexto.id },
  });

  const seccion = page.getByRole('region', { name: 'La competencia de ayer' });
  const filas = seccion.locator('.ataque');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(filas).toHaveCount(3);
  await expect(filas.nth(0)).toContainText(primero.name);
  await expect(filas.nth(0)).toContainText('Quedó 1.º');
  await expect(filas.nth(0)).toContainText('17 puntos · 5 ganadas, 1 perdida');
  await expect(filas.nth(0)).toContainText('se defiende con la Defensora');
  await expect(filas.nth(1)).not.toContainText('Hoy tiene');
  await expect(filas.nth(1)).toContainText('Quedó 6.º');
  await expect(filas.nth(2)).toContainText('Quedó 7.º');
  await expect(seccion).toContainText(`${sexto.name} quedó 2.º el `);
  await page.screenshot({ path: 'test-results/competencia-ayer-360.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: 'test-results/competencia-ayer-1280.png' });

  await seccion.getByRole('button', { name: 'Ver 1 más' }).click();
  await expect(filas).toHaveCount(4);
  await expect(filas.nth(3)).toContainText('Sin puesto');
  await expect(seccion).not.toContainText(tapado.name);
  await expect(filas.nth(3).getByRole('link')).toBeFocused();

  await seccion.getByRole('button', { name: 'Ya lo vi' }).click();
  await expect(seccion).toHaveCount(0);
  await expect(page.locator('#hoy-pelear')).toBeFocused();
  const pedido = page.waitForResponse('**/api/avisos/competencia');
  await page.reload();
  expect((await (await pedido).json()).resultados).toEqual([]);
  await expect(page.locator('#hoy-pelear')).toBeVisible();
  await expect(seccion).toHaveCount(0);
});
