import { appendFile, stat } from 'node:fs/promises';
import type { FastifyBaseLogger } from 'fastify';

/**
 * Una linea JSON en el archivo que diga esa variable (en produccion, en un volumen: sobrevive a
 * los despliegues). Sin la variable no se guarda nada. Nunca falla hacia fuera: lo que se anota
 * ya paso, y perder la linea importa menos. Con `topeBytes`, al llegar deja de anotar.
 */
export async function anotar(
  variable: 'LOG_MEJORAS' | 'LOG_MEDIDAS',
  log: FastifyBaseLogger,
  datos: object,
  topeBytes = Infinity,
): Promise<void> {
  const archivo = process.env[variable];
  if (archivo === undefined || archivo === '') return;
  try {
    if (topeBytes !== Infinity) {
      const pesa = await stat(archivo).then(
        (s) => s.size,
        () => 0,
      );
      if (pesa >= topeBytes) return;
    }
    await appendFile(archivo, `${JSON.stringify({ fecha: new Date().toISOString(), ...datos })}\n`);
  } catch (error) {
    log.error({ err: error }, `No se ha podido anotar en ${variable}`);
  }
}
