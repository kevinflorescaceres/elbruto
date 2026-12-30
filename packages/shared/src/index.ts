import { z } from 'zod/mini';
import { positivo } from './enteros.js';

/** Respuesta de GET /api/health. Primer DTO: valida el cableado del monorepo. */
export const healthSchema = z.object({
  ok: z.literal(true),
  engineVersion: positivo,
});

export type Health = z.infer<typeof healthSchema>;
export * from './fight.js';
export * from './api.js';
export * from './tokens.js';
export * from './duos.js';
export * from './push.js';
export * from './reglas.js';
