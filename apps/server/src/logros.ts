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

  const nuevos: NivelGanado[] = [];
  // Siempre en el mismo orden: dos transacciones a la vez no se esperan en cruz.
  const clave = (a: Avance): string => `${a.keeperId}|${a.logro}`;
  const enOrden = [...avances].sort((a, b) => (clave(a) < clave(b) ? -1 : 1));
  for (const avance of enOrden) {
    const { keeperId, logro, valor, dia } = avance;
    const { suma } = getLogro(logro);
    const llevaba = suma ? 0 : mejor(avance);
    if (valor <= llevaba) continue;
    const [fila] = await tx.$queryRaw<{ progreso: number }[]>`
      INSERT INTO "ProgresoLogro" AS p ("keeperId", "logro", "progreso")
      VALUES (${keeperId}, ${logro}, ${valor})
      ON CONFLICT ("keeperId", "logro") DO UPDATE SET "progreso" = ${
        suma
          ? Prisma.sql`p."progreso" + EXCLUDED."progreso"`
          : Prisma.sql`GREATEST(p."progreso", EXCLUDED."progreso")`
      }
      RETURNING "progreso"`;
    const progreso = fila?.progreso ?? 0;
    const niveles = nivelesAlcanzados(logro, progreso);
    // Lo normal es seguir en el mismo nivel: no hay nada que escribir.
    const antes = nivelesAlcanzados(logro, suma ? progreso - valor : llevaba);
    if (niveles.length === antes.length) continue;
    const ganados = await tx.logroGanado.createManyAndReturn({
      data: niveles.map((nivel) => ({ keeperId, logro, nivel, dia })),
      skipDuplicates: true,
      select: { nivel: true },
    });
    nuevos.push(...ganados.map(({ nivel }) => ({ keeperId, logro, nivel, dia })));
  }
  return nuevos;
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
