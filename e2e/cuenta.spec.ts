import { expect, test } from '@playwright/test';
import { ultimoEnlace } from './correos.js';
import { vigilarCSP } from './csp.js';

const aleatorio = (): string => Math.random().toString(36).slice(2, 7);

test('una cuenta lleva el peleon a otro dispositivo', async ({ browser }) => {
  const movil = await (await browser.newContext()).newPage();
  const ordenador = await (await browser.newContext()).newPage();
  const csp = [...[movil, ordenador].map(vigilarCSP)];
  const nombre = `Viajero ${aleatorio()}`;
  const correo = `e2e-${aleatorio()}@ejemplo.cl`;
  const clave = 'clave-de-prueba';

  // En el movil: un peleon sin guardar su enlace no puede pelear.
  await movil.goto('/');
  await movil.getByLabel('Nombre del peleón').fill(nombre);
  await movil.getByRole('radio', { name: 'Hombre' }).click();
  await movil.getByRole('button', { name: 'Crear' }).click();
  await expect(movil.getByText('Guarda este enlace')).toBeVisible();
  await expect(movil.getByRole('button', { name: 'Buscar pelea' })).toBeDisabled();

  // Crea la cuenta: el peleon pasa a ella y ya puede pelear sin guardar el enlace.
  await movil.getByRole('link', { name: 'Crea una cuenta' }).click();
  // La invitacion abre ya el formulario de crear, no el de entrar.
  await expect(movil).toHaveURL(/\/cuenta\?modo=crear$/);
  await expect(movil.getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();
  await movil.getByLabel('Correo', { exact: true }).fill(correo);
  await movil.getByLabel('Contraseña', { exact: true }).fill(clave);
  await movil.getByRole('button', { name: 'Crear cuenta' }).click();
  // No existe hasta abrir el enlace del correo.
  await expect(movil.getByText(`Te hemos mandado un correo a ${correo}`)).toBeVisible();
  await movil.goto(await ultimoEnlace(correo, 'confirmar'));
  await expect(movil).toHaveURL(/\/entrar$/);
  await expect(movil.getByText(`Con este enlace creas la cuenta ${correo}`)).toBeVisible();
  // Es el navegador que pidio la cuenta: su peleon va con ella sin preguntar.
  await expect(movil.getByRole('radio')).toHaveCount(0);
  await movil.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(movil.getByRole('heading', { name: 'Ya estás dentro' })).toBeVisible();
  await movil.getByRole('main').getByRole('link', { name: 'Mis peleones' }).click();
  await expect(movil).toHaveURL(/\/mis-peleones$/);
  await expect(movil.getByRole('link', { name: 'Buscar pelea' })).toBeVisible();
  // Ya esta en la cuenta: su enlace no se pide, ni el de otro creado con ella.
  await expect(movil.getByText('Guarda este enlace')).toHaveCount(0);
  await movil.getByRole('button', { name: 'Crear otro' }).click();
  const segundo = `Segundo ${aleatorio()}`;
  await movil.getByLabel('Nombre del peleón').fill(segundo);
  await movil.getByRole('radio', { name: 'Hombre' }).click();
  await movil.getByRole('button', { name: `Crear a ${segundo}` }).click();
  await expect(movil).toHaveURL(/\/$/);
  await expect(movil.getByText(segundo).first()).toBeVisible();
  await expect(movil.getByRole('link', { name: 'Buscar pelea' }).first()).toBeVisible();
  await expect(movil.getByText('Guarda este enlace')).toHaveCount(0);

  // En el ordenador, que ya tenia uno propio sin cuenta.
  const local = `Casero ${aleatorio()}`;
  await ordenador.goto('/');
  await ordenador.getByLabel('Nombre del peleón').fill(local);
  await ordenador.getByRole('radio', { name: 'Hombre' }).click();
  await ordenador.getByRole('button', { name: 'Crear' }).click();
  await expect(ordenador.getByText('Guarda este enlace')).toBeVisible();

  // Cambiar de modo lleva el foco al titulo del formulario nuevo.
  await ordenador.goto('/cuenta');
  await ordenador.getByRole('button', { name: '¿Sin contraseña? Te mandamos un enlace' }).click();
  await expect(ordenador.getByRole('heading', { name: 'Entrar sin contraseña' })).toBeFocused();
  await ordenador.getByRole('button', { name: 'Ya tengo cuenta: entrar' }).click();
  await expect(ordenador.getByRole('heading', { name: 'Entrar', exact: true })).toBeFocused();

  // Con peleones sin cuenta hay que elegir: sin respuesta no entra, y el foco va a la pregunta.
  const pregunta = ordenador.getByRole('group', {
    name: `${local} está en este navegador, fuera de cualquier cuenta.`,
  });
  const adoptar = pregunta.getByRole('radio', { name: `Pasar a ${local} a esta cuenta` });
  const dejar = pregunta.getByRole('radio', { name: `Dejar a ${local} fuera de la cuenta` });
  await expect(adoptar).not.toBeChecked();
  await expect(dejar).not.toBeChecked();
  await ordenador.getByLabel('Correo', { exact: true }).fill(correo);
  await ordenador.getByLabel('Contraseña', { exact: true }).fill(clave);
  await ordenador.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(ordenador.getByRole('alert')).toHaveText(
    `Elige qué hacer con ${local} antes de entrar.`,
  );
  await expect(adoptar).toBeFocused();
  await expect(ordenador).toHaveURL(/\/cuenta/);

  // Elegido pasarlo, despues estan los dos.
  await adoptar.check();
  await expect(ordenador.getByRole('alert')).toHaveCount(0);
  await ordenador.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(ordenador).toHaveURL(/\/$/);
  await expect(ordenador.getByText(nombre).first()).toBeVisible();
  await expect(ordenador.getByText(local).first()).toBeVisible();

  // El movil cierra sesion: ni el peleon ni su enlace se quedan en el navegador.
  await movil.goto('/cuenta');
  await expect(movil.getByText(`Has entrado como ${correo}`)).toBeVisible();
  await movil.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(movil).toHaveURL(/\/$/);
  await expect(movil.getByText(nombre)).toHaveCount(0);
  expect(
    await movil.evaluate(() => window.localStorage.getItem('camorra:enlaces-pendientes')),
  ).toBeNull();
  // Sin nada suyo, la barra es la de quien llega.
  await expect(movil.getByRole('banner').getByRole('link', { name: 'Entrar' })).toBeVisible();

  // Con cuenta, cambiar la clave no compite con «Mis peleones» como accion principal.
  await ordenador.goto('/cuenta');
  await expect(ordenador.getByRole('button', { name: 'Cambiar contraseña' })).not.toHaveClass(
    /principal/,
  );
  // Entrado con la clave, cambiarla pide la actual.
  await ordenador.getByLabel('Contraseña actual').fill('no-es-esta');
  await ordenador.getByLabel('Contraseña nueva').fill('otra-clave-9');
  await ordenador.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(ordenador.getByText('La contraseña actual no es esa')).toBeVisible();
  await ordenador.getByLabel('Contraseña actual').fill(clave);
  await ordenador.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(ordenador.getByText('Contraseña cambiada.', { exact: false })).toBeVisible();

  // La regla de la clave se lee al llegar al campo.
  await movil.goto('/cuenta?modo=crear');
  await expect(movil.getByLabel('Contraseña', { exact: true })).toHaveAccessibleDescription(
    /De 8 a 128 caracteres/,
  );

  // Un correo que ya tiene cuenta, al crear: la misma respuesta, sin delatarlo.
  await movil.getByLabel('Correo', { exact: true }).fill(correo);
  await movil.getByLabel('Contraseña', { exact: true }).fill(clave);
  await movil.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(movil.getByText(`Te hemos mandado un correo a ${correo}`)).toBeVisible();
  await expect(movil.getByText('Ese correo ya tiene cuenta')).toHaveCount(0);
  expect(csp.flat()).toEqual([]);
});
