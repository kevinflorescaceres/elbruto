/**
 * Los logros de cada guardian: hasta donde ha llegado y que niveles gano, con su dia. Cuanto pide
 * cada uno lo dice el motor. Se apuntan en la transaccion que los causa (la pelea, el cierre del
 * dia): si no, un fallo en medio perderia una suma o la contaria dos veces.
 */
import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { getLogro, LOGROS, nivelesAlcanzados, type LogroId } from '@camorra/engine';
import type { Logros } from '@camorra/shared';
import { prisma } from './db.js';
import { currentKeeperId } from './keeper.js';
import { podioDeAyer } from './podios.js';

export interface Avance {
  keeperId: string;
  logro: LogroId;
  /** Lo que se suma o, en los de mejor marca, la marca de ahora. */
  valor: number;
  /** Dia de juego en que paso. */
  dia: string;
}

export interface NivelGanado {
  keeperId: string;
  logro: LogroId;
  nivel: number;
  dia: string;
}

const QUE_SUMAN = LOGROS.filter((l) => l.suma).map((l) => l.id);

/** Apunta los avances y devuelve los niveles que se ganan con ellos, sin los que ya tenia. */
export async function apuntarLogros(
  tx: Prisma.TransactionClient,
  avances: readonly Avance[],
): Promise<NivelGanado[]> {
  // Casi ninguna pelea mejora una marca: se mira antes para no bloquear ni escribir nada. Si lo
  // leido se queda viejo solo puede ser por abajo, y GREATEST lo arregla.
  const marcas = avances.filter((a) => !getLogro(a.logro).suma);
  const filas =
    marcas.length === 0
      ? []
      : await tx.progresoLogro.findMany({
          where: { OR: marcas.map(({ keeperId, logro }) => ({ keeperId, logro })) },
        });
  const mejor = (a: Avance): number =>
    filas.find((f) => f.keeperId === a.keeperId && f.logro === a.logro)?.progreso ?? 0;

  // Una fila por guardian y logro: dos podios suyos el mismo dia son un avance de dos.
  const clave = (a: { keeperId: string; logro: string }): string => `${a.keeperId}|${a.logro}`;
  const juntos = new Map<string, Avance>();
  for (const a of avances) {
    const otro = juntos.get(clave(a));
    const valor =
      otro === undefined
        ? a.valor
        : getLogro(a.logro).suma
          ? otro.valor + a.valor
          : Math.max(otro.valor, a.valor);
    juntos.set(clave(a), { ...a, valor });
  }
  // Siempre en el mismo orden: dos transacciones a la vez no se esperan en cruz.
  const pendientes = [...juntos.values()]
    .filter((a) => a.valor > (getLogro(a.logro).suma ? 0 : mejor(a)))
    .sort((a, b) => (clave(a) < clave(b) ? -1 : 1));
  if (pendientes.length === 0) return [];
  // Todos de una vez: uno a uno eran cuatro viajes por pelea con las filas bloqueadas.
  const guardados = await tx.$queryRaw<{ keeperId: string; logro: string; progreso: number }[]>`
    INSERT INTO "ProgresoLogro" AS p ("keeperId", "logro", "progreso")
    VALUES ${Prisma.join(
      pendientes.map((a) => Prisma.sql`(${a.keeperId}, ${a.logro}, ${a.valor}::int)`),
    )}
    ON CONFLICT ("keeperId", "logro") DO UPDATE SET "progreso" =
      CASE WHEN p."logro" = ANY(${QUE_SUMAN}) THEN p."progreso" + EXCLUDED."progreso"
        ELSE GREATEST(p."progreso", EXCLUDED."progreso") END
    RETURNING "keeperId", "logro", "progreso"`;
  const progresos = new Map(guardados.map((f) => [clave(f), f.progreso]));

  const niveles = pendientes.flatMap((a): NivelGanado[] => {
    const { keeperId, logro, valor, dia } = a;
    const progreso = progresos.get(clave(a)) ?? 0;
    const alcanzados = nivelesAlcanzados(logro, progreso);
    // Lo normal es seguir en el mismo nivel: no hay nada que escribir.
    const antes = nivelesAlcanzados(logro, getLogro(logro).suma ? progreso - valor : mejor(a));
    if (alcanzados.length === antes.length) return [];
    return alcanzados.map((nivel) => ({ keeperId, logro, nivel, dia }));
  });
  if (niveles.length === 0) return [];
  const ganados = await tx.logroGanado.createManyAndReturn({
    data: niveles,
    skipDuplicates: true,
    select: { keeperId: true, logro: true, nivel: true },
  });
  const nuevos = new Set(ganados.map((g) => `${clave(g)}|${g.nivel}`));
  return niveles.filter((n) => nuevos.has(`${clave(n)}|${n.nivel}`));
}

/**
 * Un guardian anonimo entra en una cuenta: lo suyo pasa a ella. Se suma lo que se suma, de las
 * marcas queda la mejor y de cada nivel, el dia mas antiguo.
 */
export async function fundirLogros(
  tx: Prisma.TransactionClient,
  de: string,
  a: string,
  hoy: string,
): Promise<NivelGanado[]> {
  // En el orden de `apuntarLogros`.
  await tx.$queryRaw`
    SELECT 1 FROM "ProgresoLogro" WHERE "keeperId" IN (${de}, ${a})
    ORDER BY "keeperId", "logro" FOR UPDATE`;
  const progresos = await tx.progresoLogro.findMany({ where: { keeperId: de } });
  await tx.$executeRaw`
    INSERT INTO "LogroGanado" AS g ("keeperId", "logro", "nivel", "dia", "antesDe", "vistoEn")
    SELECT ${a}, "logro", "nivel", "dia", "antesDe", "vistoEn" FROM "LogroGanado" WHERE "keeperId" = ${de}
    ON CONFLICT ("keeperId", "logro", "nivel") DO UPDATE
      SET "dia" = EXCLUDED."dia", "antesDe" = EXCLUDED."antesDe"
      WHERE EXCLUDED."dia" < g."dia"`;
  const nuevos = await apuntarLogros(
    tx,
    progresos.map(({ logro, progreso }) => ({
      keeperId: a,
      logro: logro as LogroId,
      valor: progreso,
      dia: hoy,
    })),
  );
  await tx.progresoLogro.deleteMany({ where: { keeperId: de } });
  await tx.logroGanado.deleteMany({ where: { keeperId: de } });
  return nuevos;
}

/** Una linea por nivel ganado en el registro del servidor. Fuera de la transaccion: ya es seguro. */
export function registrarLogros(nuevos: readonly NivelGanado[]): void {
  if (process.env.NODE_ENV === 'test') return;
  for (const n of nuevos) console.info(JSON.stringify({ evento: 'logro', ...n }));
}

export function registerLogros(app: FastifyInstance): void {
  app.get('/api/logros', async (request): Promise<Logros> => {
    const keeperId = await currentKeeperId(request);
    // Si nadie ha entrado hoy, los podios de ayer estan por repartir.
    if (keeperId !== null) await podioDeAyer();
    const [progresos, ganados] =
      keeperId === null
        ? [[], []]
        : await Promise.all([
            prisma.progresoLogro.findMany({ where: { keeperId } }),
            prisma.logroGanado.findMany({ where: { keeperId }, orderBy: { nivel: 'asc' } }),
          ]);
    return {
      logros: LOGROS.map(({ id }) => ({
        id,
        progreso: progresos.find((p) => p.logro === id)?.progreso ?? 0,
        ganados: ganados
          .filter((g) => g.logro === id)
          .map(({ nivel, dia, antesDe, vistoEn }) => ({
            nivel,
            dia,
            antesDe,
            nuevo: vistoEn === null,
          })),
      })),
    };
  });

  app.post('/api/logros/vistos', async (request): Promise<{ ok: true }> => {
    const keeperId = await currentKeeperId(request);
    if (keeperId !== null)
      await prisma.logroGanado.updateMany({
        where: { keeperId, vistoEn: null },
        data: { vistoEn: new Date() },
      });
    return { ok: true };
  });
}
