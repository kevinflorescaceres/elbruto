import { buildApp } from './app.js';
import { limpiarCaducados } from './keeper.js';
import { programarAvisoPeleas } from './push.js';
import { programarTorneo } from './relojTorneo.js';

const app = await buildApp();

// Una vez al arrancar y otra al dia. Si falla, se reintenta en la siguiente vuelta.
const limpiar = (): void => {
  limpiarCaducados().catch((error: unknown) => app.log.error({ err: error }, 'Limpieza fallida'));
};
limpiar();
setInterval(limpiar, 24 * 60 * 60 * 1000).unref();
programarAvisoPeleas(app.log);
programarTorneo(app.log);
await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
