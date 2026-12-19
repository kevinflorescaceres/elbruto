import { expect, it, vi } from 'vitest';
import { bajarPagina } from './trozos.js';

function entorno({ conRed = true } = {}) {
  const guardado = new Map<string, string>();
  const reloj = { hora: 1_000_000 };
  return {
    reloj,
    almacen: () => ({
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
    }),
    recargar: vi.fn(),
    ahora: () => reloj.hora,
    conRed: () => conRed,
  };
}

const falla = () => Promise.reject(new Error('404'));

it('da la pagina sin recargar si el trozo esta', async () => {
  const e = entorno();
  await expect(bajarPagina(() => Promise.resolve('pagina'), e)).resolves.toBe('pagina');
  expect(e.recargar).not.toHaveBeenCalled();
});

it('recarga una vez si el trozo ya no esta, y a la segunda ensena el error', async () => {
  const e = entorno();
  void bajarPagina(falla, e);
  await vi.waitFor(() => expect(e.recargar).toHaveBeenCalledTimes(1));
  await expect(bajarPagina(falla, e)).rejects.toThrow('404');
  expect(e.recargar).toHaveBeenCalledTimes(1);

  // Otro despliegue, mas tarde: vuelve a recargar.
  e.reloj.hora += 60_000;
  void bajarPagina(falla, e);
  await vi.waitFor(() => expect(e.recargar).toHaveBeenCalledTimes(2));
});

it('sin red no recarga', async () => {
  const e = entorno({ conRed: false });
  await expect(bajarPagina(falla, e)).rejects.toThrow('404');
  expect(e.recargar).not.toHaveBeenCalled();
});
