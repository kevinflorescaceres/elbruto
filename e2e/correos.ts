import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { PORT } from './servidor.js';

/**
 * El servidor del e2e no manda correos: los escribe aqui (MAIL_OUTBOX en
 * playwright.config.ts) y la prueba los lee como si abriera su buzon.
 */
export const BUZON = join(tmpdir(), `camorra-e2e-correos-${PORT}.jsonl`);

interface Correo {
  to: string;
  url: string;
  tipo: string;
}

/** La ruta del ultimo enlace que le ha llegado a `para`, esperando a que llegue. */
export async function ultimoEnlace(para: string, tipo: string): Promise<string> {
  let enlace: string | undefined;
  await expect
    .poll(() => {
      if (!existsSync(BUZON)) return undefined;
      const correos = readFileSync(BUZON, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Correo)
        .filter((c) => c.to === para && c.tipo === tipo);
      enlace = correos.at(-1)?.url;
      return enlace;
    })
    .toBeDefined();
  return new URL(enlace!).pathname;
}
