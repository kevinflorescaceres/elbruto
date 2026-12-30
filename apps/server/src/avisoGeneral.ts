/**
 * El aviso para todos los jugadores: una franja bajo la barra que se pone y se quita con
 * `pnpm admin`, sin desplegar. Los de las peleas de cada uno van en `avisos.ts`.
 */
import type { FastifyInstance } from 'fastify';
import type { AvisoGeneral } from '@camorra/shared';
import { gameDay, limitesDelDia, prisma } from './db.js';

/** Unas tres lineas en un telefono: mas largo, tapa el juego. */
export const TEXTO_MAX = 160;

const FORMATO = new Intl.DateTimeFormat('sv-SE', {
  timeZone: process.env.GAME_TIMEZONE ?? 'America/Santiago',
  dateStyle: 'short',
  timeStyle: 'short',
});

/** "2026-12-31 20:00", en la hora del juego. sv-SE ya da ese formato. */
export const enHoraDelJuego = (instante: Date): string => FORMATO.format(instante);

/** El instante de una hora del juego escrita como "2026-12-31 20:00". */
export function instanteDe(hora: string): Date {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(hora))
    throw new Error(`«${hora}» no es una hora: se escribe "AAAA-MM-DD HH:MM"`);
  const comoUtc = (texto: string): number => Date.parse(`${texto.replace(' ', 'T')}:00Z`);
  const buscado = comoUtc(hora);
  let instante = buscado;
  // Dos vueltas: la primera puede caer al otro lado de un cambio de hora.
  for (let i = 0; i < 2 && !Number.isNaN(instante); i++)
    instante += buscado - comoUtc(enHoraDelJuego(new Date(instante)));
  // No vuelve a dar lo mismo si el dia no existe o si el reloj se salta esa hora.
  if (Number.isNaN(instante) || enHoraDelJuego(new Date(instante)) !== hora)
    throw new Error(`«${hora}» no existe en el calendario del juego`);
  return new Date(instante);
}

/** Sin `hasta`, se va al acabar el dia de juego en que empieza: ninguno se queda olvidado. */
export async function publicarAviso(
  texto: string,
  {
    desde = new Date(),
    hasta = limitesDelDia(gameDay(desde)).hasta,
  }: { desde?: Date; hasta?: Date } = {},
) {
  const limpio = texto.trim();
  if (limpio === '') throw new Error('el aviso no tiene texto');
  if (limpio.length > TEXTO_MAX)
    throw new Error(`el aviso tiene ${limpio.length} caracteres; caben ${TEXTO_MAX}`);
  if (hasta <= desde) throw new Error('el aviso acaba antes de empezar');
  if (hasta <= new Date()) throw new Error('el aviso ya habria acabado');
  return prisma.aviso.create({ data: { texto: limpio, desde, hasta } });
}

/** Le pone fin ahora. La fila se queda: es el registro de lo que se dijo. */
export async function quitarAviso(id: string): Promise<void> {
  const ahora = new Date();
  const { count } = await prisma.aviso.updateMany({
    where: { id, hasta: { gt: ahora } },
    data: { hasta: ahora },
  });
  if (count === 0) throw new Error(`no hay ningun aviso puesto ni programado con el id ${id}`);
}

/** El que toca ahora. Con varios, el que empezo mas tarde. */
export async function avisoVigente(ahora: Date = new Date()): Promise<AvisoGeneral> {
  const aviso = await prisma.aviso.findFirst({
    where: { desde: { lte: ahora }, hasta: { gt: ahora } },
    orderBy: [{ desde: 'desc' }, { creadoEn: 'desc' }],
    select: { id: true, texto: true },
  });
  return { aviso };
}

export function registerAvisoGeneral(app: FastifyInstance): void {
  app.get('/api/aviso', () => avisoVigente());
}
