import { z } from 'zod/mini';

/** Los tres enteros de casi todos los DTOs. */
export const entero = z.int();
export const positivo = z.int().check(z.positive());
export const noNegativo = z.int().check(z.nonnegative());
