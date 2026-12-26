import { aparienciaCompleta } from '@camorra/engine';
import { appearanceSchema } from '@camorra/shared';
import { asJson, prisma } from './db.js';
import { checkName } from './names.js';

/**
 * Cambia el nombre de un peleon sin tocarle la cara, que puede ser elegida. Devuelve el slug nuevo.
 * A los de antes les faltan campos que el arte saca del slug: se guardan con el de antes.
 */
export async function renombrar(slug: string, nuevo: string): Promise<string> {
  const nombre = nuevo.trim();
  const check = checkName(nombre);
  if (!check.ok) throw new Error(check.reason);

  const actual = await prisma.brute.findUniqueOrThrow({ where: { slug } });
  const appearance = aparienciaCompleta(appearanceSchema.parse(actual.appearance), slug);
  await prisma.brute.update({
    where: { slug },
    data: { name: nombre, slug: check.slug, appearance: asJson(appearance) },
  });
  return check.slug;
}
