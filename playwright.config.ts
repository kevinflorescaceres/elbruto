import { defineConfig } from '@playwright/test';

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { BUZON } from './e2e/correos.js';
import { BASE, PORT } from './e2e/servidor.js';
import { VISTA_VIEJA } from './e2e/vista.js';

// El .env local manda salvo que la shell diga otra cosa (CI no tiene .env).
const envFile = resolve(import.meta.dirname, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://camorra:camorra@localhost:5432/camorra_test';

/**
 * El end-to-end corre contra el servidor de produccion, que sirve la API y el
 * frontend construido: es lo mismo que se despliega, no una version de mentira.
 */
// Tambien para el globalSetup, que limpia la base antes de empezar.
process.env['DATABASE_URL'] = DATABASE_URL;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/setup.ts',
  timeout: 60_000,
  // Comparten base de datos y limite de peleas diarias: en serie.
  workers: 1,
  use: {
    baseURL: BASE,
    // El modal de novedades sale al entrar y tapa la pagina: apagado salvo en
    // novedades.spec.ts, que lo prueba. Vale tambien para browser.newContext().
    // Con una vista vieja: es un jugador que vuelve (en la primera visita no hay novedades).
    storageState: {
      cookies: [],
      origins: [
        {
          origin: BASE,
          localStorage: [
            { name: 'camorra:opciones', value: JSON.stringify({ novedadesAlEntrar: false }) },
            VISTA_VIEJA,
          ],
        },
      ],
    },
  },
  webServer: {
    command: 'pnpm --filter @camorra/web build && pnpm --filter @camorra/server start',
    url: `${BASE}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    // Todas las pruebas salen de la misma IP y pasan de los limites de un jugador
    // (120 peticiones por minuto, 5 peleones por hora); el resto, como en produccion.
    env: {
      DATABASE_URL,
      PORT: String(PORT),
      NODE_ENV: 'production',
      RATE_LIMIT_PER_MINUTE: '1000',
      RATE_LIMIT_CREATE_PER_HOUR: '1000',
      // Los correos van a un archivo que la prueba lee (e2e/correos.ts), y sus
      // enlaces apuntan a este servidor.
      MAIL_OUTBOX: BUZON,
      PUBLIC_URL: BASE,
    },
  },
});
