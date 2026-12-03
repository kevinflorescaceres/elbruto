import { buildApp } from './app.js';
import { limpiarCaducados } from './keeper.js';

const app = await buildApp();

// Una vez al arrancar y otra al dia. Si falla, se reintenta en la siguiente vuelta.
const limpiar = (): void => {
  limpiarCaducados().catch((error: unknown) => app.log.error({ err: error }, 'Limpieza fallida'));
};
limpiar();
setInterval(limpiar, 24 * 60 * 60 * 1000).unref();
await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
