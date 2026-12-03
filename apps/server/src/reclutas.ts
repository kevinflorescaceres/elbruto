import type { Prisma } from '@prisma/client';

/**
 * Un recluta solo da peleas extra a su maestro si son de duenos distintos. Al
 * crear ya se comprueba, pero un peleon puede cambiar de dueno despues (enlace de
 * recuperacion, adoptar al entrar en una cuenta): crearlos en otro navegador y
 * traerlos al propio seria un premio gratis. Tras cada cambio de dueno, los que
 * comparten guardian con su maestro dejan de ser sus reclutas.
 */
export async function soltarReclutasPropios(
  db: Pick<Prisma.TransactionClient, '$executeRaw'>,
  keeperId: string,
): Promise<void> {
  await db.$executeRaw`
    UPDATE "Brute" AS b SET "masterId" = NULL
    FROM "Brute" AS m
    WHERE b."masterId" = m."id" AND b."keeperId" = m."keeperId" AND b."keeperId" = ${keeperId}`;
}
