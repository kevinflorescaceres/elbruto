/**
 * Las tablas del dia, una por tramo de nivel. Quien va en cual, que cuenta y en que
 * orden lo decide el motor; los ataques se leen en `tablas.ts`.
 */
import type { FastifyInstance } from 'fastify';
import {
  ataquesQueQuedan,
  faltanParaPodio,
  TRAMOS,
  type Cinta,
  type FilaTabla,
  type TramoId,
} from '@camorra/engine';
import { appearanceSchema, type FilaTramo, type Rankings } from '@camorra/shared';
import { nextReset, prisma } from './db.js';
import { currentKeeperId } from './keeper.js';
import { cintasDe, podioDeAyer } from './podios.js';
import { tablasDeHoy, tramoDe } from './tablas.js';
import { conCopa } from './torneo.js';

/** Filas de cada tabla. */
export const RANKINGS_MAX = 10;

const DATOS_FILA = {
  id: true,
  name: true,
  slug: true,
  level: true,
  keeperId: true,
  appearance: true,
  isBot: true,
} as const;

interface Peleon {
  id: string;
  name: string;
  slug: string;
  level: number;
  keeperId: string | null;
  appearance: unknown;
  isBot: boolean;
}

const aFila = (
  b: Peleon,
  f: FilaTabla | undefined,
  cintas: ReadonlyMap<string, Cinta>,
  campeonId: string | undefined,
): FilaTramo => ({
  rank: f?.rank ?? null,
  name: b.name,
  slug: b.slug,
  level: b.level,
  wins: f?.wins ?? 0,
  losses: f?.losses ?? 0,
  appearance: appearanceSchema.parse(b.appearance),
  cinta: cintas.get(b.id) ?? null,
  copa: !b.isBot && b.id === campeonId,
});

export function registerRankings(app: FastifyInstance): void {
  app.get('/api/rankings', async (request): Promise<Rankings> => {
    const keeperId = await currentKeeperId(request);
    const [tablas, podio, campeonId] = await Promise.all([tablasDeHoy(), podioDeAyer(), conCopa()]);
    const cintas = cintasDe(podio);
    const ganadores = podio.filter((p) => p.puesto === 1);
    const primeras = (id: TramoId) =>
      tablas[id].filter((f) => f.rank !== null).slice(0, RANKINGS_MAX);
    const [enTabla, mios] = await Promise.all([
      prisma.brute.findMany({
        where: {
          id: {
            in: [
              ...TRAMOS.flatMap((t) => primeras(t.id)).map((f) => f.peleon),
              ...ganadores.map((g) => g.bruteId),
            ],
          },
        },
        select: DATOS_FILA,
      }),
      keeperId === null
        ? []
        : prisma.brute.findMany({
            where: { keeperId },
            select: DATOS_FILA,
            orderBy: [{ level: 'desc' }, { createdAt: 'asc' }],
          }),
    ]);
    const porId = new Map(enTabla.map((b) => [b.id, b]));

    const ganoAyer = (tramo: TramoId) => {
      const b = porId.get(ganadores.find((g) => g.tramo === tramo)?.bruteId ?? '');
      if (b === undefined) return null;
      return { name: b.name, slug: b.slug, appearance: appearanceSchema.parse(b.appearance) };
    };

    return {
      tramos: TRAMOS.map((t) => ({
        ...t,
        participantes: tablas[t.id].length,
        ganoAyer: ganoAyer(t.id),
        filas: primeras(t.id).flatMap((f) => {
          const b = porId.get(f.peleon);
          return b === undefined ? [] : [aFila(b, f, cintas, campeonId)];
        }),
      })),
      // Primero los que tienen puesto; los demas quedan por nivel.
      mios: mios
        .map((b) => {
          const tramo = tramoDe(tablas, b);
          const fila = tablas[tramo].find((f) => f.peleon === b.id);
          return {
            ...aFila(b, fila, cintas, campeonId),
            tramo,
            faltan: faltanParaPodio(tablas[tramo], b.id, b.keeperId),
            ...ataquesQueQuedan(tablas[tramo], b.id),
          };
        })
        .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || 0),
      cierraA: nextReset().toISOString(),
    };
  });
}
