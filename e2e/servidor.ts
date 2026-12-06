/**
 * Donde escucha el servidor del e2e. E2E_PORT deja correr dos e2e a la vez en la
 * misma maquina (cada uno con su TEST_DATABASE_URL) sin pisarse. Va en la shell:
 * se lee antes que el .env.
 */
export const PORT = Number(process.env.E2E_PORT ?? 3200);
export const BASE = `http://127.0.0.1:${PORT}`;
