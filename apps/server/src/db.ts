/** Cliente Prisma y traduccion entre fila de BD y tipos del motor. */
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient, type Brute as BruteRow } from '@prisma/client';
import {
  combatStats,
  maxHpFor,
  PELEAS_DEL_PODIO,
  xpForLevel,
  type Brute,
  type Cinta,
} from '@camorra/engine';
import {
  appearanceSchema,
  FIGHTS_PER_DAY,
  MAX_PUPIL_BONUS,
  manejoSchema,
  type BruteProfile,
  type DetalleRachas,
} from '@camorra/shared';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://camorra:camorra@localhost:5432/camorra';

export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/** Para listar peleas: el log y las copias pesan unos 6 KB por pelea y solo los usa la repeticion. */
export const SIN_REPETICION = {
  log: true,
  snapshotA: true,
  snapshotB: true,
} satisfies Prisma.FightOmit;

// Crearlos es lo caro (decimas de milisegundo), y se usan varias veces por peticion.
const timeZone = process.env.GAME_TIMEZONE ?? 'America/Santiago';
const FECHA = new Intl.DateTimeFormat('en-CA', { timeZone });
const HORA = new Intl.DateTimeFormat('en-GB', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/** Dia de juego "YYYY-MM-DD" en GAME_TIMEZONE. en-CA ya da ese formato. */
export function gameDay(now: Date = new Date()): string {
  return FECHA.format(now);
}

/**
 * Cada pupilo reclutado da al maestro una pelea diaria mas, hasta este tope
 * (PLAN.md, fases futuras). Es la recompensa por traer gente. Y una mas para quien lleva
 * cinta, la del podio de ayer.
 */
export const fightsPerDay = (pupils: number, cinta?: Cinta): number =>
  FIGHTS_PER_DAY + Math.min(pupils, MAX_PUPIL_BONUS) + (cinta === undefined ? 0 : PELEAS_DEL_PODIO);

/**
 * Cuando vuelven las peleas: la medianoche siguiente en GAME_TIMEZONE.
 *
 * ponytail: se calcula restando la hora local de 24 h. En el dia del cambio de
 * horario se desvia una hora. Si molesta, hace falta una libreria de zonas.
 */
export function nextReset(now: Date = new Date()): Date {
  const partes = HORA.format(now);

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

/**
 * De cuando a cuando va un dia de juego; `hasta` ya es del siguiente. Exacto tambien en los
 * cambios de hora: lo que se guarda al cerrar no se puede corregir despues.
 */
export function limitesDelDia(dia: string): { desde: Date; hasta: Date } {
  return { desde: comienzoDe(dia), hasta: comienzoDe(diaSiguiente(dia)) };
}

/** Las 00:00 de ese dia o, la noche en que el reloj se adelanta y no existen, la 01:00. */
function comienzoDe(dia: string): Date {
  // 16:00 UTC es mediodia en Chile, con horario de verano o sin el.
  const mediodia = Date.parse(`${dia}T16:00:00Z`);
  // Desde la vispera y desde el propio dia: con cambio de hora, una de las dos se queda corta.
  const vispera = nextReset(new Date(mediodia - 24 * 60 * 60 * 1000));
  const propio = inicioDelDia(new Date(mediodia));
  return vispera > propio ? vispera : propio;
}

/** "YYYY-MM-DD" del dia de despues. Solo calendario: no lo mueve ningun horario. */
export function diaSiguiente(dia: string): string {
  const fecha = new Date(`${dia}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + 1);
  return fecha.toISOString().slice(0, 10);
}

export const fightsLeftToday = (
  row: Pick<BruteRow, 'fightsToday' | 'lastFightDay'>,
  pupils = 0,
  cinta?: Cinta,
): number => {
  const tope = fightsPerDay(pupils, cinta);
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
    // En los bots, en los de antes y en los snapshots viejos no hay: se lleva todo.
    ...(row.manejo == null ? {} : { manejo: manejoSchema.parse(row.manejo) }),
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
    pendingManas?: boolean;
    puntosPorRepartir?: number;
    cambioAspecto?: boolean;
    rank?: number | null;
    racha: number | null;
    rachas: DetalleRachas | null;
    cinta: Cinta | null;
    podios: Record<Cinta, number> | null;
    vecesPrimero: number;
    pupils: number;
    master: { name: string; slug: string } | null;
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
    pendingOutfit: false,
    nextResetAt: nextReset().toISOString(),
    rank: extra.rank ?? null,
    ...extra,
    pendingManas: extra.pendingManas ?? false,
    puntosPorRepartir: extra.puntosPorRepartir ?? 0,
    cambioAspecto: extra.cambioAspecto ?? false,
  };
}

/** Ficha a partir de una fila, con los contadores ya resueltos. */
/** Lo que la ficha necesita saber y no vive en la fila del luchador. */
/** Lo que hay que traer con un peleon para sacar su perfil (`rowToProfile`). */
export const bruteInclude = {
  levelUpChoice: true,
  // El recuento de pupilos decide cuantas peleas diarias tiene.
  _count: { select: { pupils: true } },
  master: { select: { name: true, slug: true } },
} as const;

export type BruteRowConExtras = BruteRow & {
  levelUpChoice?: { dejarManas: boolean } | null;
  _count?: { pupils: number };
  master?: { name: string; slug: string } | null;
};

export function rowToProfile(
  row: BruteRowConExtras,
  /**
   * Objeto y no un numero suelto a proposito: `brutes.map(rowToProfile)` pasaba
   * el indice del array aqui y el primer peleon salia con el puesto 0.
   */
  opciones: {
    rank?: number;
    rachas?: DetalleRachas;
    /** Tambien da una pelea mas: en los propios hay que pasarla (`perfilMio`). */
    cinta?: Cinta | undefined;
    podios?: Record<Cinta, number>;
    vecesPrimero?: number;
  } = {},
): BruteProfile {
  const pupils = row._count?.pupils ?? 0;
  return toProfile(toEngineBrute(row), {
    wins: row.wins,
    losses: row.losses,
    isBot: row.isBot,
    fightsLeftToday: fightsLeftToday(row, pupils, opciones.cinta),
    pendingLevelUp: row.levelUpChoice != null,
    pendingManas: row.levelUpChoice?.dejarManas === true,
    puntosPorRepartir: row.puntosPorRepartir,
    // Los de la casa no tienen dueno que lo gaste.
    cambioAspecto: row.cambioAspecto && !row.isBot,
    rank: opciones.rank ?? null,
    racha: row.isBot ? null : row.racha,
    rachas: opciones.rachas ?? null,
    cinta: opciones.cinta ?? null,
    podios: opciones.podios ?? null,
    vecesPrimero: opciones.vecesPrimero ?? 0,
    pupils,
    master: row.master ?? null,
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
    cinta: null,
    podios: null,
    vecesPrimero: 0,
    pupils: 0,
    master: null,
  });

export { maxHpFor };

/** Si el peleon ya uso hoy su pelea gratis contra el rival del dia (una al dia). */
export async function gratisUsadaHoy(
  db: Pick<Prisma.TransactionClient, 'fight'>,
  bruteId: string,
): Promise<boolean> {
  const usada = await db.fight.findFirst({
    where: { bruteAId: bruteId, rivalDelDia: true, createdAt: { gte: inicioDelDia() } },
    select: { id: true },
  });
  return usada !== null;
}

/** Prisma exige un tipo JSON con index signature; nuestros tipos son concretos. */
export const asJson = <T>(value: T): Prisma.InputJsonValue =>
  value as unknown as Prisma.InputJsonValue;
