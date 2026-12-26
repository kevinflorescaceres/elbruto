import { appendFile } from 'node:fs/promises';
import type { FastifyBaseLogger } from 'fastify';

/**
 * Una linea JSON por eleccion que cambia al peleon (`tipo`: mejora al subir de nivel, mañas
 * que se quedan, puntos de armas repartidos o aspecto elegido), en el archivo de LOG_MEJORAS (en produccion, en un
 * volumen: sobrevive a los despliegues). Sin la variable no se guarda nada.
 * Nunca falla hacia fuera: el cambio ya esta aplicado, y perder la linea importa menos.
 * ponytail: sin rotacion; son unas decenas de lineas al dia.
 */
export async function anotarMejora(log: FastifyBaseLogger, datos: object): Promise<void> {
  const archivo = process.env.LOG_MEJORAS;
  if (archivo === undefined || archivo === '') return;
  try {
    await appendFile(archivo, `${JSON.stringify({ fecha: new Date().toISOString(), ...datos })}\n`);
  } catch (error) {
    log.error({ err: error }, 'No se ha podido anotar la mejora');
  }
}
