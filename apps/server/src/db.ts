/** Cliente Prisma y traduccion entre fila de BD y tipos del motor. */
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient, type Brute as BruteRow } from '@prisma/client';
import { combatStats, maxHpFor, outfitPending, xpForLevel, type Brute } from '@camorra/engine';
import { appearanceSchema, type BruteProfile, type DetalleRachas } from '@camorra/shared';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://camorra:camorra@localhost:5432/camorra';

export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/** Dia de juego "YYYY-MM-DD" en GAME_TIMEZONE. en-CA ya da ese formato. */
export function gameDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.GAME_TIMEZONE ?? 'America/Santiago',
  }).format(now);
}

export const FIGHTS_PER_DAY = 6;

/**
 * Cada pupilo reclutado da al maestro una pelea diaria mas, hasta este tope
 * (PLAN.md, fases futuras). Es la recompensa por traer gente.
 */
export const MAX_PUPIL_BONUS = 6;

export const fightsPerDay = (pupils: number): number =>
  FIGHTS_PER_DAY + Math.min(pupils, MAX_PUPIL_BONUS);

/**
 * Cuando vuelven las peleas: la medianoche siguiente en GAME_TIMEZONE.
 *
 * ponytail: se calcula restando la hora local de 24 h. En el dia del cambio de
 * horario se desvia una hora. Si molesta, hace falta una libreria de zonas.
 */
export function nextReset(now: Date = new Date()): Date {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.GAME_TIMEZONE ?? 'America/Santiago',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const [h = 0, m = 0, sec = 0] = partes.split(':').map(Number);
  const faltan = 86400 - (h * 3600 + m * 60 + sec);
  // Sin los milisegundos de `now`: la medianoche justa, no 0,7 s despues.
  return new Date(now.getTime() + faltan * 1000 - now.getMilliseconds());
}

/** Cuando empezo el dia de juego actual. Misma salvedad de horario que `nextReset`. */
export const inicioDelDia = (now: Date = new Date()): Date =>
  new Date(nextReset(now).getTime() - 24 * 60 * 60 * 1000);

/**
 * El dia de juego anterior a `now`, "YYYY-MM-DD". Se mira a mediodia de ayer,
 * no un instante antes de medianoche: asi no lo mueve el cambio de horario.
 */
export const ayerDeJuego = (now: Date = new Date()): string =>
  gameDay(new Date(inicioDelDia(now).getTime() - 12 * 60 * 60 * 1000));

export const fightsLeftToday = (
  row: Pick<BruteRow, 'fightsToday' | 'lastFightDay'>,
  pupils = 0,
): number => {
  const tope = fightsPerDay(pupils);
  return row.lastFightDay === gameDay() ? Math.max(0, tope - row.fightsToday) : tope;
};

/** Fila de BD -> luchador del motor. Es lo unico que `simulate()` necesita. */
export function toEngineBrute(row: BruteRow): Brute {
  return {
    name: row.name,
    slug: row.slug,
    level: row.level,
    xp: row.xp,
    endurance: row.endurance,
    strength: row.strength,
    agility: row.agility,
    speed: row.speed,
    weapons: row.weapons,
    skills: row.skills,
    pets: row.pets,
    appearance: appearanceSchema.parse(row.appearance),
  };
}

/** Luchador del motor -> ficha publica. `row` aporta lo que el motor no sabe. */
export function toProfile(
  brute: Brute,
  extra: {
    wins: number;
    losses: number;
    isBot: boolean;
    fightsLeftToday: number;
    pendingLevelUp: boolean;
    rank?: number | null;
    racha: number | null;
    rachas: DetalleRachas | null;
    pupils: number;
    master: { name: string; slug: string } | null;
    status: 'ACTIVE' | 'DISABLED' | 'BANNED';
    statusHistory?: Array<{
      status: 'ACTIVE' | 'DISABLED' | 'BANNED';
      initiator: 'USER' | 'ADMIN';
      reason: string | null;
      createdAt: string;
    }>;
  },
): BruteProfile {
  return {
    name: brute.name,
    slug: brute.slug,
    level: brute.level,
    xp: brute.xp,
    xpToNextLevel: xpForLevel(brute.level),
    maxHp: combatStats(brute).maxHp,
    endurance: brute.endurance,
    strength: brute.strength,
    agility: brute.agility,
    speed: brute.speed,
    weapons: brute.weapons,
    skills: brute.skills,
    pets: brute.pets,
    appearance: brute.appearance,
    // Los de la casa no tienen dueno que elija: llevan el que les sale.
    pendingOutfit: !extra.isBot && outfitPending(brute.appearance, brute.slug),
    nextResetAt: nextReset().toISOString(),
    rank: extra.rank ?? null,
    ...extra,
    status: extra.status,
    statusHistory: extra.statusHistory,
  };
}

/** Ficha a partir de una fila, con los contadores ya resueltos. */
/** Lo que la ficha necesita saber y no vive en la fila del luchador. */
export type BruteRowConExtras = BruteRow & {
  levelUpChoice?: unknown | null;
  _count?: { pupils: number };
  master?: { name: string; slug: string } | null;
  statusHistory?: Array<{
    status: 'ACTIVE' | 'DISABLED' | 'BANNED';
    initiator: 'USER' | 'ADMIN';
    reason: string | null;
    createdAt: Date;
  }>;
};

export function rowToProfile(
  row: BruteRowConExtras,
  /**
   * Objeto y no un numero suelto a proposito: `brutes.map(rowToProfile)` pasaba
   * el indice del array aqui y el primer peleon salia con el puesto 0.
   */
  opciones: { rank?: number; rachas?: DetalleRachas } = {},
): BruteProfile {
  const pupils = row._count?.pupils ?? 0;
  return toProfile(toEngineBrute(row), {
    wins: row.wins,
    losses: row.losses,
    isBot: row.isBot,
    fightsLeftToday: fightsLeftToday(row, pupils),
    pendingLevelUp: row.levelUpChoice != null,
    rank: opciones.rank ?? null,
    racha: row.isBot ? null : row.racha,
    rachas: opciones.rachas ?? null,
    pupils,
    master: row.master ?? null,
    status: row.status,
    statusHistory: row.statusHistory?.map((h) => ({
      status: h.status,
      initiator: h.initiator,
      reason: h.reason,
      createdAt: h.createdAt.toISOString(),
    })),
  });
}

/** Solo para la repeticion: el snapshot no lleva record ni contadores. */
export const snapshotToProfile = (brute: Brute): BruteProfile =>
  toProfile(brute, {
    wins: 0,
    losses: 0,
    isBot: false,
    fightsLeftToday: 0,
    pendingLevelUp: false,
    rank: null,
    racha: null,
    rachas: null,
    pupils: 0,
    master: null,
    status: 'ACTIVE' as const,
    statusHistory: [],
  });

export { maxHpFor };

/** Prisma exige un tipo JSON con index signature; nuestros tipos son concretos. */
export const asJson = <T>(value: T): Prisma.InputJsonValue =>
  value as unknown as Prisma.InputJsonValue;
