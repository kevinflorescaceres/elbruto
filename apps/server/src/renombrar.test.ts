import { afterAll, describe, expect, it } from 'vitest';
import { createBrute, RANGOS_APARIENCIA } from '@camorra/engine';
import { asJson, prisma } from './db.js';
import { renombrar } from './renombrar.js';

let n = 0;
const unico = (prefijo: string) => `${prefijo} ${Date.now().toString(36)}${n++}`;

afterAll(() => prisma.$disconnect());

async function guardar(appearance?: object) {
  const b = createBrute(unico('Viejo'));
  await prisma.brute.create({
    data: { ...b, manejo: undefined, appearance: asJson(appearance ?? b.appearance) },
  });
  return b;
}
const cara = async (slug: string) =>
  (await prisma.brute.findUniqueOrThrow({ where: { slug } })).appearance;

describe('renombrar', () => {
  it('conserva la cara elegida', async () => {
    const elegida = { ...RANGOS_APARIENCIA, gender: 'female' };
    const { slug } = await guardar(elegida);
    const nombre = unico('Nuevo');
    const nuevo = await renombrar(slug, nombre);
    expect(nuevo).not.toBe(slug);
    expect(await cara(nuevo)).toEqual(elegida);
    expect((await prisma.brute.findUniqueOrThrow({ where: { slug: nuevo } })).name).toBe(nombre);
  });

  it('a uno sin todos los campos le deja los que ya se le veian', async () => {
    const b = createBrute('Cualquiera').appearance;
    const { body, head, hair, skinColor, hairColor, clothColor } = b;
    const vieja = { body, head, hair, skinColor, hairColor, clothColor };
    const { slug, appearance } = await guardar(vieja);
    const { brow, mouth, beard, mark, outfit, clothColor2 } = appearance;
    expect(await cara(await renombrar(slug, unico('Otro')))).toEqual({
      ...vieja,
      ...{ brow, mouth, beard, mark, outfit, clothColor2 },
      gender: 'male',
    });
  });

  it('no acepta un nombre que no vale', async () => {
    const { slug } = await guardar();
    await expect(renombrar(slug, '!!')).rejects.toThrow();
  });
});
