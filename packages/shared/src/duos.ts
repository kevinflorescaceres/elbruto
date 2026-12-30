/** DTOs del 2v2. Se validan en los dos lados de la red, como los de `api.ts`. */
import { z } from 'zod/mini';
import { entero, noNegativo, positivo } from './enteros.js';
import { bruteProfileSchema } from './api.js';
import { appearanceSchema, fightEventSchema } from './fight.js';

const slug = z.string().check(z.minLength(1));

/** Un peleon tal como se ensena al formar equipo o al elegir rival. */
export const duoBruteSchema = z.object({
  name: z.string(),
  slug: z.string(),
  level: positivo,
  appearance: appearanceSchema,
  pendingLevelUp: z.boolean(),
  /** Tiene el nivel y no le espera una mejora: puede formar equipo. */
  elegible: z.boolean(),
});

// --- GET /api/2v2/me ---
export const duoMeSchema = z.object({
  /** Tiene al menos dos peleones elegibles. */
  elegible: z.boolean(),
  /** Cuantos peleones elegibles le faltan para entrar. */
  faltan: noNegativo,
  nivelMinimo: positivo,
  /** Todos los suyos, elegibles o no: la pagina explica por que no lo son. */
  peleones: z.array(duoBruteSchema),
});

/** A quien se reta: un guardian (por el slug de uno de sus peleones) o dos bots. */
export const duoRivalRefSchema = z.union([
  z.object({ ref: slug }),
  z.object({ bots: z.tuple([slug, slug]) }),
]);

// --- GET /api/2v2/rivals?team=a,b ---
export const duoRivalSchema = z.object({
  rival: duoRivalRefSchema,
  bots: z.boolean(),
  /** Con un guardian, sus peleones elegibles: la pareja sale al azar al pelear. */
  peleones: z.array(duoBruteSchema),
});
export const duoRivalsSchema = z.object({ rivals: z.array(duoRivalSchema) });

// --- POST /api/2v2 ---
export const startDuoBody = z.object({
  team: z.tuple([slug, slug]).check(z.refine(([a, b]) => a !== b, 'Elige dos peleones distintos')),
  rival: duoRivalRefSchema,
});
export const startDuoResponse = z.object({ id: z.string(), won: z.boolean() });

// --- GET /api/2v2/:id ---
const equipo = z.tuple([bruteProfileSchema, bruteProfileSchema]);
export const duoReplaySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  seed: entero,
  engineVersion: entero,
  winner: z.enum(['A', 'B']),
  /** Puesto 0 y 1 de cada lado: en el log son A0, A1, B0 y B1. */
  teamA: equipo,
  teamB: equipo,
  log: z.array(fightEventSchema),
});

// --- GET /api/2v2 (historial del guardian) ---
const miembro = z.object({ name: z.string(), slug: z.string(), level: entero });
export const duoSummarySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  /** Fue el retado, no el que reto. */
  retado: z.boolean(),
  won: z.boolean(),
  mios: z.tuple([miembro, miembro]),
  rivales: z.tuple([miembro, miembro]),
});
export const duoListSchema = z.object({
  fights: z.array(duoSummarySchema),
  nextCursor: z.nullable(z.string()),
});

export type DuoBrute = z.infer<typeof duoBruteSchema>;
export type DuoMe = z.infer<typeof duoMeSchema>;
export type DuoRival = z.infer<typeof duoRivalSchema>;
export type DuoRivalRef = z.infer<typeof duoRivalRefSchema>;
export type DuoReplay = z.infer<typeof duoReplaySchema>;
export type DuoSummary = z.infer<typeof duoSummarySchema>;
