/** DTOs del torneo diario. Se validan en los dos lados de la red, como los de `api.ts`. */
import { z } from 'zod';
import { fightReplaySchema } from './api.js';
import { appearanceSchema } from './fight.js';

/** Un peleon tal como sale en el cuadro y en la lista de inscritos. */
export const torneoLuchadorSchema = z.object({
  name: z.string(),
  slug: z.string(),
  level: z.number().int().positive(),
  appearance: appearanceSchema,
});

export const torneoCruceSchema = z.object({
  ronda: z.number().int(),
  puesto: z.number().int(),
  /** ISO. */
  empieza: z.string(),
  /** Nulo: aun no se juega, o pase directo. */
  id: z.string().nullable(),
  directo: z.boolean(),
  /** Nulo: por definir. Cada lado por su cuenta: quien pasa directo se sabe antes que su rival. */
  a: torneoLuchadorSchema.nullable(),
  b: torneoLuchadorSchema.nullable(),
  gana: z.enum(['A', 'B']).nullable(),
});

// --- GET /api/torneo ---
export const torneoSchema = z.object({
  /** Nulo: hoy no hay torneo. */
  hoy: z
    .object({
      dia: z.string(),
      rondas: z.number().int(),
      cruces: z.array(torneoCruceSchema),
      /** ISO. Nulo: no queda ninguna. */
      proximaRonda: z.string().nullable(),
    })
    .nullable(),
  /** El torneo que se esta inscribiendo. */
  manana: z.object({
    dia: z.string(),
    /** ISO. */
    cierraA: z.string(),
    minimo: z.number().int(),
    porPersona: z.number().int(),
    inscritos: z.array(torneoLuchadorSchema),
  }),
  /** Los peleones de este guardian, y si ya van inscritos para manana. */
  mios: z.array(torneoLuchadorSchema.extend({ inscrito: z.boolean() })),
  /** El campeon vigente, con su final y el dia en que la gano. */
  campeon: torneoLuchadorSchema.extend({ peleaId: z.string(), dia: z.string() }).nullable(),
});

// --- POST /api/torneo/inscripcion y .../inscripcion/quitar ---
export const torneoInscripcionBody = z.object({
  slug: z.string().min(1),
  /** El dia en que se juega, el que venia en `manana.dia`. */
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// --- GET /api/torneo/peleas/:id ---
export const torneoReplaySchema = fightReplaySchema.extend({
  dia: z.string(),
  ronda: z.number().int(),
  rondas: z.number().int(),
});

export type TorneoLuchador = z.infer<typeof torneoLuchadorSchema>;
export type TorneoCruce = z.infer<typeof torneoCruceSchema>;
export type Torneo = z.infer<typeof torneoSchema>;
export type TorneoInscripcionBody = z.infer<typeof torneoInscripcionBody>;
export type TorneoReplay = z.infer<typeof torneoReplaySchema>;
