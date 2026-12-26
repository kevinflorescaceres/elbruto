/**
 * Esquemas Zod de los eventos de combate (PLAN.md §7).
 *
 * La fuente de verdad son los tipos de `@camorra/engine`: el motor es quien
 * produce los eventos y no puede depender de zod (§12). Aqui se construye el
 * esquema encima y `assertSameShape` hace fallar `pnpm typecheck` si los dos
 * se desincronizan.
 */
import { z } from 'zod';
import {
  RANGOS_APARIENCIA,
  type AparienciaElegida,
  type Appearance,
  type Brute,
  type FightEvent,
  type FightResult,
  type Side,
} from '@camorra/engine';

const id = z.string().min(1);
const sideSchema = z.enum(['A', 'B']);

export const fightEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start'), seed: z.number().int() }),
  z.object({
    type: z.literal('spawn'),
    id,
    name: z.string(),
    side: sideSchema,
    isPet: z.boolean(),
    hp: z.number().int().nonnegative(),
    maxHp: z.number().int().positive(),
    weapon: z.string(),
  }),
  z.object({ type: z.literal('turn'), id }),
  z.object({ type: z.literal('move'), id, target: id }),
  z.object({ type: z.literal('attack'), id, target: id, weapon: z.string() }),
  z.object({ type: z.literal('hit'), id, target: id }),
  z.object({ type: z.literal('evade'), id }),
  z.object({ type: z.literal('block'), id }),
  z.object({ type: z.literal('counter'), id, target: id }),
  z.object({
    type: z.literal('damage'),
    id,
    amount: z.number().int().positive(),
    hp: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('heal'),
    id,
    amount: z.number().int().positive(),
    hp: z.number().int().nonnegative(),
  }),
  z.object({ type: z.literal('drawWeapon'), id, weapon: z.string() }),
  z.object({ type: z.literal('throwWeapon'), id, target: id, weapon: z.string() }),
  z.object({ type: z.literal('disarm'), id, target: id, weapon: z.string() }),
  z.object({
    type: z.literal('weaponLost'),
    id,
    weapon: z.string(),
    reason: z.enum(['rota', 'agotada', 'soltada']),
  }),
  z.object({ type: z.literal('skill'), id, skill: z.string() }),
  z.object({ type: z.literal('death'), id }),
  z.object({ type: z.literal('end'), winner: sideSchema, turns: z.number().int().positive() }),
]);

export const appearanceSchema = z.object({
  body: z.number().int().nonnegative(),
  head: z.number().int().nonnegative(),
  hair: z.number().int().nonnegative(),
  skinColor: z.number().int().nonnegative(),
  hairColor: z.number().int().nonnegative(),
  clothColor: z.number().int().nonnegative(),
  // Opcionales: los peleones creados antes no los tienen guardados y el arte
  // los deriva del slug (ARTE-Y-TOKENS.md §1.3).
  clothColor2: z.number().int().nonnegative().optional(),
  brow: z.number().int().nonnegative().optional(),
  mouth: z.number().int().nonnegative().optional(),
  beard: z.number().int().nonnegative().optional(),
  mark: z.number().int().nonnegative().optional(),
  outfit: z.number().int().nonnegative().optional(),
  gender: z.enum(['male', 'female']).optional(),
});

const hasta = (campo: keyof AparienciaElegida) =>
  z.number().int().min(0).max(RANGOS_APARIENCIA[campo]);

/** La que elige el jugador: entera y solo con lo que el arte sabe dibujar. El sexo va aparte. */
export const aparienciaElegidaSchema = z.object({
  body: hasta('body'),
  head: hasta('head'),
  hair: hasta('hair'),
  skinColor: hasta('skinColor'),
  hairColor: hasta('hairColor'),
  clothColor: hasta('clothColor'),
  clothColor2: hasta('clothColor2'),
  brow: hasta('brow'),
  mouth: hasta('mouth'),
  beard: hasta('beard'),
  mark: hasta('mark'),
  outfit: hasta('outfit'),
}) satisfies z.ZodType<AparienciaElegida>;

/** Lo que el dueno decide sobre sus armas. Con valores por defecto: lo guardado sigue valiendo si crece. */
export const manejoSchema = z.object({
  enCasa: z.array(z.string().max(40)).max(100).default([]),
  // Sin elegir, el motor pone los suyos (`MANEJO_INICIAL`): al azar, a veces y sin punos.
  /** 'mejor', 'azar', 'punos' o el id de un arma. */
  partida: z.string().max(40).optional(),
  rotacion: z.enum(['nunca', 'aveces', 'mucho']).optional(),
  punos: z.boolean().optional(),
  /** Las mañas apagadas. Sin el campo, van prendidas las primeras que caben. */
  apagadas: z.array(z.string().max(40)).max(100).optional(),
});

export const bruteSchema = z.object({
  name: z.string(),
  slug: z.string(),
  level: z.number().int().positive(),
  xp: z.number().int().nonnegative(),
  endurance: z.number().int(),
  strength: z.number().int(),
  agility: z.number().int(),
  speed: z.number().int(),
  weapons: z.array(z.string()),
  skills: z.array(z.string()),
  pets: z.array(z.string()),
  appearance: appearanceSchema,
  manejo: manejoSchema.optional(),
});

export const fightResultSchema = z.object({
  engineVersion: z.number().int().positive(),
  seed: z.number().int(),
  winner: sideSchema,
  turns: z.number().int().positive(),
  log: z.array(fightEventSchema),
});

/**
 * Falla en compilacion si el esquema y el tipo del motor dejan de coincidir,
 * en cualquiera de las dos direcciones.
 */
type AssertSame<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

export type _EventsMatch = AssertSame<z.infer<typeof fightEventSchema>, FightEvent>;
export type _ResultMatch = AssertSame<z.infer<typeof fightResultSchema>, FightResult>;
export type _BruteMatch = AssertSame<z.infer<typeof bruteSchema>, Brute>;
export type _AppearanceMatch = AssertSame<z.infer<typeof appearanceSchema>, Appearance>;
export type _SideMatch = AssertSame<z.infer<typeof sideSchema>, Side>;

const _checks: [_EventsMatch, _ResultMatch, _BruteMatch, _AppearanceMatch, _SideMatch] = [
  true,
  true,
  true,
  true,
  true,
];
void _checks;
