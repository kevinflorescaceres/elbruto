/**
 * Lo que se ve en la ficha de un peleon: su perfil y sus peleas. Es publico. Lo piden la API y
 * el HTML de la ficha, que lo lleva dentro (`web.ts`).
 */
import type { Prisma } from '@prisma/client';
import { RACHA_VISIBLE, rachaCortada } from '@camorra/engine';
import type { BruteProfile, FightList } from '@camorra/shared';
import { bruteInclude, prisma, rowToProfile, SIN_REPETICION } from './db.js';
import { cintasDeAyer, podiosDe, vecesPrimeroDe } from './podios.js';

/** Las que trae cada tanda del historial si no se pide otra cosa. */
export const PELEAS_POR_TANDA = 20;

/**
 * Cuantos van por delante, mas uno. Es una consulta extra por ficha vista.
 * ponytail: cuenta sobre el indice (isBot, level); si algun dia hay muchos
 * jugadores, guardar el puesto y recalcularlo al terminar un combate.
 */
async function puestoDe(row: { level: number; wins: number; createdAt: Date }): Promise<number> {
  // Mismo orden que ORDEN_RANKING (routes.ts), desempate incluido. Sin el, la ficha daba un
  // puesto mejor que el de la lista a quien empataba con otros mas veteranos.
  const porDelante = await prisma.brute.count({
    where: {
      isBot: false,
      OR: [
        { level: { gt: row.level } },
        { level: row.level, wins: { gt: row.wins } },
        { level: row.level, wins: row.wins, createdAt: { lt: row.createdAt } },
      ],
    },
  });
  return porDelante + 1;
}

/** Las rachas con detalle de la ficha: contra quien gana o pierde seguido (solo personas). */
async function detalleRachas(row: {
  id: string;
  mejorRacha: number;
  matagigantes: number;
  mejorMatagigantes: number;
}) {
  const contra = (racha: Prisma.IntFilter, orden: 'asc' | 'desc') =>
    prisma.rachaRival
      .findMany({
        where: { desdeId: row.id, racha, contra: { isBot: false } },
        orderBy: { racha: orden },
        take: 5,
        include: { contra: { select: { name: true, slug: true } } },
      })
      .then((filas) =>
        filas.map((f) => ({ name: f.contra.name, slug: f.contra.slug, racha: f.racha })),
      );
  const [domina, bestiaNegra] = await Promise.all([
    contra({ gte: RACHA_VISIBLE }, 'desc'),
    contra({ lte: -RACHA_VISIBLE }, 'asc'),
  ]);
  return {
    mejorRacha: row.mejorRacha,
    matagigantes: row.matagigantes,
    mejorMatagigantes: row.mejorMatagigantes,
    domina,
    bestiaNegra,
  };
}

type FilaFicha = Prisma.BruteGetPayload<{ include: typeof bruteInclude }>;

export async function perfilDe(row: FilaFicha): Promise<BruteProfile> {
  // Los bots no compiten en el ranking ni llevan rachas: sin puesto ni detalle.
  if (row.isBot) return rowToProfile(row);
  const [rank, rachas, cintas, podios, vecesPrimero] = await Promise.all([
    puestoDe(row),
    detalleRachas(row),
    cintasDeAyer(),
    podiosDe(row.id),
    vecesPrimeroDe(row.id),
  ]);
  const cinta = cintas.get(row.id);
  return rowToProfile(row, { rank, rachas, cinta, podios, vecesPrimero });
}

/** Una tanda de sus peleas, la mas nueva primero. `cursor`: la ultima ya vista, y suya. */
export async function historialDe(
  bruteId: string,
  limit = PELEAS_POR_TANDA,
  cursor?: string,
): Promise<FightList> {
  const fights = await prisma.fight.findMany({
    where: { OR: [{ bruteAId: bruteId }, { bruteBId: bruteId }] },
    include: { bruteA: true, bruteB: true },
    omit: SIN_REPETICION,
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
  });

  const page = fights.slice(0, limit);
  return {
    fights: page.map((fight) => {
      const atacaste = fight.bruteAId === bruteId;
      const opponent = atacaste ? fight.bruteB : fight.bruteA;
      const won = fight.winnerId === bruteId;
      return {
        id: fight.id,
        createdAt: fight.createdAt.toISOString(),
        opponent: { name: opponent.name, slug: opponent.slug, level: opponent.level },
        won,
        atacaste,
        rachaCortada: rachaCortada(won, atacaste ? fight.rachaAntesA : fight.rachaAntesB),
      };
    }),
    nextCursor: fights.length > limit ? (page.at(-1)?.id ?? null) : null,
  };
}

/** Lo que lleva dentro el HTML de la ficha; nulo si no hay nadie con ese nombre. */
export async function fichaDe(slug: string) {
  const row = await prisma.brute.findUnique({ where: { slug }, include: bruteInclude });
  if (row === null) return null;
  const [brute, fights] = await Promise.all([perfilDe(row), historialDe(row.id)]);
  return { slug, brute, fights };
}
