/**
 * Como les va la pelea a los jugadores en su telefono. La web manda una medida por pelea vista
 * (`medida.ts`) y aqui se anota tal cual: sin sesion, sin IP y sin que pelea era, porque la
 * pagina legal lo promete. Se leen con `pnpm admin medidas`.
 */
import type { FastifyInstance } from 'fastify';
import { medidaPeleaBody } from '@camorra/shared';
import { anotar } from './registro.js';

/** Cualquiera puede escribir aqui: que nadie llene el disco. Son unas 100 000 medidas. */
const TOPE_BYTES = 20 * 1024 * 1024;

export function registerMedidas(app: FastifyInstance): void {
  app.post(
    '/api/medidas',
    {
      // Sin linea en el registro tecnico: lleva la IP, y por la hora se sabria de quien es.
      logLevel: 'error',
      bodyLimit: 1024,
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      await anotar('LOG_MEDIDAS', request.log, medidaPeleaBody.parse(request.body), TOPE_BYTES);
      return reply.code(204).send();
    },
  );
}

/** El valor por debajo del que queda esa parte de los datos (0,5: la mediana). */
function cuantil(valores: number[], parte: number): number | null {
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.min(orden.length - 1, Math.floor(orden.length * parte))] ?? null;
}

/** Las lineas del registro, por pantalla y forma de entrar. Una linea rota se salta. */
export function resumirMedidas(lineas: readonly string[], desde = ''): object[] {
  const grupos = new Map<string, ReturnType<typeof medidaPeleaBody.parse>[]>();
  for (const linea of lineas) {
    let dato: unknown;
    try {
      dato = JSON.parse(linea);
    } catch {
      continue;
    }
    const { fecha, ...resto } = dato as { fecha?: string };
    const medida = medidaPeleaBody.safeParse(resto);
    if (!medida.success || (fecha ?? '') < desde) continue;
    const pantalla = medida.data.ancho < 768 ? 'celular' : 'ancha';
    const clave = `${pantalla}, ${medida.data.entrada}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), medida.data]);
  }
  return [...grupos].sort().map(([grupo, medidas]) => ({
    grupo,
    peleas: medidas.length,
    'lista ms': cuantil(
      medidas.map((m) => m.listaMs),
      0.5,
    ),
    'lista 90 %': cuantil(
      medidas.map((m) => m.listaMs),
      0.9,
    ),
    fps: cuantil(
      medidas.map((m) => m.fps),
      0.5,
    ),
    'fps 10 % peor': cuantil(
      medidas.map((m) => m.fps),
      0.1,
    ),
    'con rebaja %': Math.round((100 * medidas.filter((m) => m.rebaja < 1).length) / medidas.length),
  }));
}
