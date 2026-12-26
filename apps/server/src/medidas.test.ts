import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerMedidas, resumirMedidas } from './medidas.js';

const medida = {
  entrada: 'enlace',
  modo: '1v1',
  listaMs: 2500,
  fps: 58,
  tirones: 2,
  segundos: 30,
  rebaja: 1,
  densidad: 3,
  ancho: 390,
};

describe('las medidas de las peleas', () => {
  let carpeta: string;
  let archivo: string;
  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'camorra-medidas-'));
    archivo = join(carpeta, 'medidas.jsonl');
    vi.stubEnv('LOG_MEDIDAS', archivo);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(carpeta, { recursive: true, force: true });
  });
  const mandar = async (payload: object) => {
    const app = Fastify();
    registerMedidas(app);
    const res = await app.inject({
      method: 'POST',
      url: '/api/medidas',
      headers: { cookie: 'camorra=secreto' },
      payload,
    });
    await app.close();
    return res.statusCode;
  };

  it('anota la medida y nada de quien la manda', async () => {
    expect(await mandar(medida)).toBe(204);
    const { fecha, ...resto } = JSON.parse(readFileSync(archivo, 'utf8')) as { fecha: string };
    expect(fecha).toMatch(/^\d{4}-/);
    expect(resto).toEqual(medida);
  });

  it('no acepta campos de mas ni numeros imposibles', async () => {
    expect(await mandar({ ...medida, slug: 'marla' })).not.toBe(204);
    expect(await mandar({ ...medida, fps: 1e9 })).not.toBe(204);
  });

  it('con el archivo lleno deja de anotar', async () => {
    writeFileSync(archivo, Buffer.alloc(21 * 1024 * 1024));
    expect(await mandar(medida)).toBe(204);
    expect(readFileSync(archivo).length).toBe(21 * 1024 * 1024);
  });

  it('resume por pantalla y entrada, saltando lo roto y lo anterior', () => {
    const linea = (cambios: object, fecha = '2027-01-02T00:00:00Z') =>
      JSON.stringify({ fecha, ...medida, ...cambios });
    const resumen = resumirMedidas(
      [
        linea({ listaMs: 1000, fps: 20, rebaja: 0.75 }),
        linea({ listaMs: 2000 }),
        linea({ listaMs: 3000 }),
        linea({ ancho: 1440 }),
        linea({ listaMs: 90_000 }, '2026-01-01T00:00:00Z'),
        '{roto',
      ],
      '2027-01-01',
    );
    expect(resumen).toEqual([
      expect.objectContaining({ grupo: 'ancha, enlace', peleas: 1 }),
      {
        grupo: 'celular, enlace',
        peleas: 3,
        'lista ms': 2000,
        'lista 90 %': 3000,
        fps: 58,
        'fps 10 % peor': 20,
        'con rebaja %': 33,
      },
    ]);
  });
});
