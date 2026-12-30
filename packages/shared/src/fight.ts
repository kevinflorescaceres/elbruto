/**
 * Esquemas Zod de los eventos de combate (PLAN.md §7).
 *
 * La fuente de verdad son los tipos de `@camorra/engine`: el motor es quien
 * produce los eventos y no puede depender de zod (§12). Aqui se construye el
 * esquema encima y `assertSameShape` hace fallar `pnpm typecheck` si los dos
 * se desincronizan.
 */
import { z } from 'zod/mini';
import { entero, noNegativo, positivo } from './enteros.js';
import {
  RANGOS_APARIENCIA,
  type AparienciaElegida,
  type Appearance,
  type Brute,
  type FightEvent,
  type FightResult,
  type Side,
} from '@camorra/engine';

const id = z.string().check(z.minLength(1));
const sideSchema = z.enum(['A', 'B']);

export const fightEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start'), seed: entero }),
  z.object({
    type: z.literal('spawn'),
    id,
    name: z.string(),
    side: sideSchema,
    isPet: z.boolean(),
    hp: noNegativo,
    maxHp: positivo,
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
    amount: positivo,
    hp: noNegativo,
  }),
  z.object({
    type: z.literal('heal'),
    id,
    amount: positivo,
    hp: noNegativo,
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
  z.object({ type: z.literal('end'), winner: sideSchema, turns: positivo }),
]);

export const appearanceSchema = z.object({
  body: noNegativo,
  head: noNegativo,
  hair: noNegativo,
  skinColor: noNegativo,
  hairColor: noNegativo,
  clothColor: noNegativo,
  // Opcionales: los peleones creados antes no los tienen guardados y el arte
  // los deriva del slug (ARTE-Y-TOKENS.md §1.3).
  clothColor2: z.optional(noNegativo),
  brow: z.optional(noNegativo),
  mouth: z.optional(noNegativo),
  beard: z.optional(noNegativo),
  mark: z.optional(noNegativo),
  outfit: z.optional(noNegativo),
  gender: z.optional(z.enum(['male', 'female'])),
});

const hasta = (campo: keyof AparienciaElegida) =>
  z.int().check(z.gte(0), z.lte(RANGOS_APARIENCIA[campo]));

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
}) satisfies z.ZodMiniType<AparienciaElegida>;

/** Lo que el dueno decide sobre sus armas. Con valores por defecto: lo guardado sigue valiendo si crece. */
export const manejoSchema = z.object({
  enCasa: z._default(z.array(z.string().check(z.maxLength(40))).check(z.maxLength(100)), []),
  // Sin elegir, el motor pone los suyos (`MANEJO_INICIAL`): al azar, a veces y sin punos.
  /** 'mejor', 'azar', 'punos' o el id de un arma. */
  partida: z.optional(z.string().check(z.maxLength(40))),
  rotacion: z.optional(z.enum(['nunca', 'aveces', 'mucho'])),
  punos: z.optional(z.boolean()),
  /** Las mañas apagadas. Sin el campo, van prendidas las primeras que caben. */
  apagadas: z.optional(z.array(z.string().check(z.maxLength(40))).check(z.maxLength(100))),
});

export const bruteSchema = z.object({
  name: z.string(),
  slug: z.string(),
  level: positivo,
  xp: noNegativo,
  endurance: entero,
  strength: entero,
  agility: entero,
  speed: entero,
  weapons: z.array(z.string()),
  skills: z.array(z.string()),
  pets: z.array(z.string()),
  appearance: appearanceSchema,
  manejo: z.optional(manejoSchema),
});

export const fightResultSchema = z.object({
  engineVersion: positivo,
  seed: entero,
  winner: sideSchema,
  turns: positivo,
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
