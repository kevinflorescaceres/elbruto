import { afterEach, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { apuntarRespuesta, enMantenimiento, seguirMantenimiento } from './mantenimiento.js';

afterEach(() => {
  vi.unstubAllGlobals();
  apuntarRespuesta(200, {});
});

const contesta = (cuerpo: string, status: number) =>
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(cuerpo, { status })));

it('el 503 del proxy (su pagina) es mantenimiento, y avisa al entrar y al salir', async () => {
  const alCambiar = vi.fn();
  const dejar = seguirMantenimiento(alCambiar);
  contesta('<!doctype html><title>Camorra</title>', 503);
  await expect(api.aviso()).rejects.toThrow('mantenimiento');
  await expect(api.aviso()).rejects.toThrow('mantenimiento');
  expect(enMantenimiento()).toBe(true);
  expect(alCambiar).toHaveBeenCalledTimes(1);

  contesta('{"aviso":null}', 200);
  await api.aviso();
  expect(enMantenimiento()).toBe(false);
  expect(alCambiar).toHaveBeenCalledTimes(2);
  dejar();
});

it('un 503 de la app no lo es, y se lee su mensaje', async () => {
  contesta('{"error":"No quedan nombres"}', 503);
  await expect(api.aviso()).rejects.toThrow('No quedan nombres');
  expect(enMantenimiento()).toBe(false);
});

it('un corte de red o un 502 a mitad no lo dan por terminado', async () => {
  apuntarRespuesta(503, null);
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('sin red')));
  await expect(api.aviso()).rejects.toThrow('sin red');
  contesta('Bad Gateway', 502);
  await expect(api.aviso()).rejects.toThrow();
  expect(enMantenimiento()).toBe(true);
});
