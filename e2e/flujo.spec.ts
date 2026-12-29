import { expect, test, type Page } from '@playwright/test';
import { prisma } from '../apps/server/src/db.js';
import { vigilarCSP } from './csp.js';

/** Nombres nuevos en cada ejecucion, por si queda algo en la base. */
const nombre = (prefijo: string): string => `${prefijo} ${Math.random().toString(36).slice(2, 7)}`;

async function crearPeleon(
  page: Page,
  prefijo: string,
  sexo: 'Hombre' | 'Mujer' = 'Hombre',
): Promise<string> {
  const suyo = nombre(prefijo);
  await page.goto('/');
  await page.getByLabel('Nombre del peleón').fill(suyo);
  // Sin sexo elegido no se crea: ninguna opcion viene marcada de entrada.
  await page.getByRole('button', { name: 'Crear' }).click();
  await expect(page.getByText('Elige si es hombre o mujer.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Hombre' })).toBeFocused();
  // La plaza ensena a los dos hasta que se elige; despues, el suyo entra a pelear.
  const nombres = page.locator('.hero-nombre');
  await expect(nombres).toHaveText(['Hombre', 'Mujer']);
  await page.getByRole('radio', { name: sexo }).click();
  await expect(nombres).toHaveText([suyo, 'Matías Puñetas']);
  await expect(page.getByRole('radio', { name: sexo })).toHaveAttribute('aria-checked', 'true');
  // Elegido el sexo, ya es un peleon concreto: la etiqueta concuerda.
  await expect(
    page.getByLabel(sexo === 'Mujer' ? 'Nombre de la peleona' : 'Nombre del peleón'),
  ).toHaveValue(suyo);
  await page.getByRole('button', { name: 'Crear' }).click();
  await expect(page.getByText('Guarda este enlace')).toBeVisible();
  await expect(page.getByRole('heading', { name: `Aquí está ${suyo}` })).toBeVisible();
  // Sin guardar el enlace de recuperacion no se pelea: es lo unico irreparable.
  await expect(page.getByRole('button', { name: 'Buscar pelea' })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Buscar pelea' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Buscar pelea' })).toBeVisible();
  return suyo;
}

/**
 * Espera a que la ficha termine de cargar y dice que se puede hacer ahora.
 * Solo dentro de su tarjeta de accion: al volver del combate la URL ya es la de
 * la ficha pero React aun pinta un instante el combate, cuyo titulo lleva el
 * nombre y cuya tarjeta final tiene los mismos dos enlaces. Leer la pagina
 * entera mezclaba las dos y la prueba fallaba de vez en cuando. La tarjeta solo
 * existe en la ficha, y mientras refresca dice "Comprobando…", sin enlace.
 */
async function estadoFicha(page: Page): Promise<'pelear' | 'mejorar'> {
  const accion = page.locator('.ficha-accion');
  await expect(accion.getByRole('link', { name: /Buscar pelea|Elegir mejora/ })).toBeVisible();
  return (await accion.getByRole('link', { name: 'Elegir mejora' }).isVisible())
    ? 'mejorar'
    : 'pelear';
}

test('«Crear» dice qué falta y no crea nada a medias', async ({ page }) => {
  let creados = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/brutes')) creados++;
  });
  await page.goto('/');
  const campo = page.getByLabel('Nombre del peleón');
  const crear = page.getByRole('button', { name: 'Crear' });
  await crear.click();
  await expect(page.getByText('Ponle un nombre primero.')).toBeVisible();
  await expect(campo).toBeFocused();
  // Al cambiar algo el aviso se va, y no vuelve al borrar sin haber pulsado otra vez.
  await campo.fill('Al');
  await campo.fill('');
  await expect(page.getByText('Ponle un nombre primero.')).toHaveCount(0);
  await campo.fill("O'Brien");
  await crear.click();
  await expect(page.getByText(/no vale/)).toBeVisible();
  await expect(campo).toBeFocused();
  await campo.fill(nombre('Entero'));
  await campo.press('Enter');
  await expect(page.getByRole('radio', { name: 'Hombre' })).toBeFocused();
  // La ayuda ya decia lo mismo antes de pulsar: el grupo lo lleva para el lector de pantalla.
  const sexo = page.getByRole('radiogroup', { name: 'Sexo' });
  await expect(sexo).toHaveAccessibleDescription(/Elige si es hombre o mujer\./);
  await expect(sexo).toHaveAttribute('aria-invalid', 'true');
  expect(creados).toBe(0);
  await page.getByRole('radio', { name: 'Hombre' }).click();
  await crear.dblclick();
  await expect(page.getByText('Guarda este enlace')).toBeVisible();
  expect(creados).toBe(1);
});

test('la revancha repite rival, y solo se ofrece a quien tiene el peleón', async ({ browser }) => {
  const permisos = { permissions: ['clipboard-read', 'clipboard-write'] };
  const mio = await browser.newContext(permisos);
  const mia = await mio.newPage();
  const suya = await (await browser.newContext(permisos)).newPage();
  await crearPeleon(suya, 'Rival', 'Mujer');
  await crearPeleon(mia, 'Terco');

  await mia.getByRole('link', { name: 'Ver su ficha' }).click();
  await mia.locator('.ficha-accion').getByRole('link', { name: 'Buscar pelea' }).click();
  await mia.locator('.rejilla button').first().click();
  await mia.getByRole('button', { name: /^Pelear contra / }).click();
  await expect(mia).toHaveURL(/\/fight\//);
  const primera = mia.url();
  // Mientras llega el combate, el titulo es uno provisional.
  await expect(mia.getByRole('heading', { level: 1 })).toContainText(' contra ');
  const titulo = await mia.getByRole('heading', { level: 1 }).innerText();

  const fin = mia.getByRole('dialog', { name: /^(Ganaste|Perdiste)$/ });
  await mia.getByRole('button', { name: 'Ir al final' }).click();
  await expect(fin).toBeVisible();
  // Quien salta al final no espera la secuencia del cartel.
  await expect(fin).not.toHaveClass(/fin-estreno/);
  // En una ventana baja el pie no se sale del modal: se llega a todo desplazando.
  const ventana = mia.viewportSize()!;
  await mia.setViewportSize({ width: 1093, height: 500 });
  const ultimo = fin.getByRole('button', { name: 'Ver otra vez' });
  await ultimo.scrollIntoViewIfNeeded();
  // No 1: el redondeo deja fuera una fraccion de pixel.
  await expect(ultimo).toBeInViewport({ ratio: 0.95 });
  await mia.setViewportSize(ventana);
  if ((await mia.getByRole('dialog', { name: 'Ganaste' }).count()) > 0) {
    // Quien gana no pide la revancha: busca pelea, y los demas rivales van plegados.
    await expect(fin.getByRole('button', { name: 'Revancha' })).toHaveCount(0);
    await expect(fin.locator('.reto').first()).toBeHidden();
    await fin.getByRole('button', { name: 'Otros rivales' }).click();
    await expect(fin.locator('.reto').first()).toBeVisible();
  } else {
    const contrario = titulo.split(' contra ')[1]!;
    await fin
      .getByRole('button', { name: new RegExp(`^Revancha (gratis )?contra ${contrario}$`) })
      .click();
    await expect(mia).not.toHaveURL(primera);
    await expect(mia).toHaveURL(/\/fight\//);
    await expect(mia.getByRole('heading', { level: 1 })).toHaveText(titulo);
  }

  // Sin la sesion, el resultado sigue en el historial, pero el peleon ya no es suyo.
  await mio.clearCookies();
  await mia.reload();
  await mia.getByRole('button', { name: 'Ir al final' }).click();
  await expect(mia.locator('.fin-modal[open]')).toBeVisible();
  await expect(mia.getByRole('button', { name: 'Revancha' })).toHaveCount(0);
  await expect(mia.locator('.fin-modal .reto')).toHaveCount(0);
});

test('el ciclo completo se juega en el navegador', async ({ browser }) => {
  test.setTimeout(120_000);
  // Dos navegadores: peleones del mismo dueno no pueden enfrentarse.
  // Con portapapeles: copiar el enlace de recuperacion es lo que deja pelear.
  const permisos = { permissions: ['clipboard-read', 'clipboard-write'] };
  const mio = await browser.newContext(permisos);
  const suyo = await browser.newContext(permisos);
  const paginaMia = await mio.newPage();
  const paginaSuya = await suyo.newPage();
  const csp = [vigilarCSP(paginaMia), vigilarCSP(paginaSuya)];

  await crearPeleon(paginaSuya, 'Rival', 'Mujer');
  const propio = await crearPeleon(paginaMia, 'Peleon');

  await paginaMia.getByRole('link', { name: 'Ver su ficha' }).click();
  // Primero la URL: la portada tambien tiene un titulo con el nombre ("Aqui esta
  // ..."), y sin esto el expect siguiente podia darse por bueno antes de navegar.
  await expect(paginaMia).toHaveURL(/\/b\//);
  await expect(paginaMia.getByRole('heading', { name: propio })).toBeVisible();
  await expect(paginaMia.getByRole('img', { name: 'Retrato del peleón' })).toBeVisible();

  // A un punto de subir: una sola pelea sube de nivel, gane o pierda.
  const { count } = await prisma.brute.updateMany({ where: { name: propio }, data: { xp: 4 } });
  expect(count).toBe(1);
  expect(await estadoFicha(paginaMia)).toBe('pelear');
  await paginaMia.locator('.ficha-accion').getByRole('link', { name: 'Buscar pelea' }).click();

  const rivales = paginaMia.locator('.rejilla button');
  // En la primera ficha arranca la escena, y sin GPU (CI) para la pagina varios segundos:
  // los rivales se piden cuando acaba.
  await expect(rivales.first()).toBeVisible({ timeout: 30_000 });
  // Tocar elige; pelear es otro gesto, para que un scroll no lance una pelea.
  await rivales.first().click();
  await expect(paginaMia).toHaveURL(/\/arena$/);
  await paginaMia.getByRole('button', { name: /^Pelear contra / }).click();

  await expect(paginaMia).toHaveURL(/\/fight\//);
  await expect(paginaMia.locator('canvas')).toBeVisible();
  await paginaMia.getByRole('button', { name: 'Ir al final' }).click();
  // El modal del final cuenta en una frase lo que decidio el combate.
  await expect(paginaMia.locator('.fin-cronica')).toHaveText(/^\S.{8,74}\.$/);
  // Al cerrarlo, «Resultado» en la barra del reproductor lo reabre.
  const fin = paginaMia.getByRole('dialog', { name: /^(Ganaste|Perdiste)$/ });
  await fin.getByRole('button', { name: 'Cerrar' }).click();
  await expect(fin).toBeHidden();
  await paginaMia.getByRole('button', { name: 'Resultado' }).click();
  await expect(fin).toBeVisible();
  // Arrastrar desde dentro y soltar fuera no lo cierra; un toque fuera, si.
  const caja = (await fin.boundingBox())!;
  await paginaMia.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  await paginaMia.mouse.down();
  await paginaMia.mouse.move(5, 5);
  await paginaMia.mouse.up();
  await expect(fin).toBeVisible();
  await paginaMia.mouse.click(5, 5);
  await expect(fin).toBeHidden();
  // «Gana X» va centrado en el 19 % de la arena: mas abajo tapa la cara de quien gana.
  const centro = await paginaMia.locator('.cartel-combate.es-cierre').evaluate((cartel) => {
    const caja = cartel.getBoundingClientRect();
    const arena = cartel.closest('.carteles-combate')!.getBoundingClientRect();
    return (caja.top + caja.height / 2 - arena.top) / arena.height;
  });
  expect(centro).toBeCloseTo(0.19, 2);
  // El pie no tapa la caida con "Se acabó". En un combate sin frases no hay pie.
  await expect(paginaMia.locator('.combate-pie', { hasText: /Se acabó/ })).toHaveCount(0);
  // El combate en texto se abre desde la barra del reproductor.
  await paginaMia.getByRole('button', { name: 'En texto' }).click();
  await expect(paginaMia.locator('#combate-texto')).toBeVisible();

  await paginaMia
    .getByRole('link', { name: new RegExp(propio) })
    .first()
    .click();
  await expect(paginaMia.getByRole('heading', { name: propio })).toBeVisible();

  expect(await estadoFicha(paginaMia)).toBe('mejorar');

  await paginaMia.locator('.ficha-accion').getByRole('link', { name: 'Elegir mejora' }).click();
  await expect(paginaMia.getByRole('heading', { name: /^Nivel 2$/ })).toBeVisible();

  const opciones = paginaMia.locator('.rejilla button');
  await expect(opciones).toHaveCount(2);
  await opciones.first().click();
  await paginaMia.getByRole('button', { name: /^Quedarme con / }).click();

  await expect(paginaMia.getByRole('heading', { name: propio })).toBeVisible();
  // En su linea: un rival de la arena, ya cerrada, tambien puede ser de nivel 2.
  await expect(paginaMia.locator('.ficha-bajada')).toHaveText(/^Nivel 2 ·/);
  expect(await estadoFicha(paginaMia)).toBe('pelear');

  // La portada ya cuenta las peleas de hoy: su fila sale marcada en la tabla.
  await paginaMia.goto('/');
  await expect(paginaMia.getByRole('heading', { name: 'Niveles 1-8' })).toBeVisible();
  await expect(paginaMia.locator('.rk-fila.mia')).toContainText(propio);
  await paginaMia.getByRole('button', { name: 'Cómo se sube en la tabla' }).click();
  await expect(paginaMia.getByRole('dialog', { name: 'Cómo se sube' })).toBeVisible();
  await paginaMia.keyboard.press('Escape');
  await expect(paginaMia.getByRole('dialog')).toHaveCount(0);
  expect(csp.flat()).toEqual([]);
});

test('la repetición es pública: se ve entera sin la cookie del dueño', async ({ browser }) => {
  const crear = async (prefijo: string) => {
    const contexto = await browser.newContext();
    const res = await contexto.request.post('/api/brutes', {
      data: { name: nombre(prefijo), gender: 'male' },
    });
    expect(res.ok(), await res.text()).toBe(true);
    const { brute } = (await res.json()) as { brute: { slug: string } };
    return { contexto, slug: brute.slug };
  };
  const yo = await crear('Visto');
  const rival = await crear('Rival');
  const pelea = await yo.contexto.request.post(`/api/brutes/${yo.slug}/fights`, {
    data: { opponentSlug: rival.slug },
  });
  expect(pelea.ok(), await pelea.text()).toBe(true);
  const { fightId } = (await pelea.json()) as { fightId: string };

  // Se llega desde la ficha, que tambien es publica.
  const anonima = await (await browser.newContext()).newPage();
  const csp = vigilarCSP(anonima);
  await anonima.goto(`/b/${yo.slug}`);
  await anonima
    .getByRole('link', { name: /Ganó|Perdió/ })
    .first()
    .click();
  await expect(anonima).toHaveURL(new RegExp(`/fight/${fightId}$`));
  // Entrando directo, como quien recibe el enlace.
  await anonima.reload();
  await expect(anonima.locator('canvas')).toBeVisible();
  // Compartir va en el modal del final, no bajo la escena.
  await anonima.getByRole('button', { name: 'Ir al final' }).click();
  await expect(anonima.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
  // El combate (Pixi, GSAP, fuentes) se pinta entero sin que la CSP bloquee nada.
  expect(csp).toEqual([]);

  // Quien ya juega y mira una pelea ajena sigue con la suya desde ahi.
  const otro = await crear('Mirón');
  const mirando = await otro.contexto.newPage();
  await mirando.goto(`/fight/${fightId}`);
  await mirando.getByRole('button', { name: 'Ir al final' }).click();
  const fin = mirando.getByRole('dialog', { name: /^Gana / });
  await fin.getByRole('link', { name: 'Buscar pelea' }).click();
  await expect(mirando.getByRole('dialog', { name: 'Elige rival' })).toBeVisible();
  await expect(mirando).toHaveURL(new RegExp(`/b/${otro.slug}/arena$`));
});

test('una luchadora se crea como mujer y su ficha lo dice', async ({ browser }) => {
  const contexto = await browser.newContext({
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await contexto.newPage();
  const suya = await crearPeleon(page, 'Peleona', 'Mujer');

  await page.getByRole('link', { name: 'Ver su ficha' }).click();
  await expect(page).toHaveURL(/\/b\//);
  await expect(page.getByRole('heading', { name: suya })).toBeVisible();
  await expect(page.getByLabel('Retrato de la peleona').first()).toBeVisible();
});

test('el punto de novedades se apaga al verlas y no vuelve', async ({ page }) => {
  await page.goto('/ranking');
  const ayuda = page.getByRole('button', { name: /^Ayuda/ });
  await expect(ayuda).toBeVisible();
  // Cerrado, el punto va en «Ayuda»; abierto, en el enlace.
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(1);
  // Ni al abrirlo ni al apagarse mueve los enlaces.
  const sitio = async () =>
    (await page.locator('.barra-enlaces a[href="/competencia"]').boundingBox())?.x;
  const antes = await sitio();
  await ayuda.click();
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(1);
  expect(await sitio()).toBe(antes);
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: /Novedades/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Novedades' })).toBeVisible();
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(0);

  await page.goto('/ranking');
  await expect(page.getByRole('button', { name: /^Ayuda/ })).toBeVisible();
  await expect(page.locator('.punto-novedad:visible')).toHaveCount(0);
  expect(await sitio()).toBe(antes);
});
