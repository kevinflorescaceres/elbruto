import type { FastifyBaseLogger } from 'fastify';
import { anotar } from './registro.js';

/**
 * Una linea por eleccion que cambia al peleon (`tipo`: mejora al subir de nivel, mañas que se
 * quedan, puntos de armas repartidos o aspecto elegido), en el archivo de LOG_MEJORAS.
 * ponytail: sin rotacion; son unas decenas de lineas al dia.
 */
export const anotarMejora = (log: FastifyBaseLogger, datos: object): Promise<void> =>
  anotar('LOG_MEJORAS', log, datos);
