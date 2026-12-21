import { createBrute } from '@camorra/engine';
import { describe, expect, it } from 'vitest';
import { frameEn, golpeSvg } from './golpe.js';
import { lookFrom } from './parts.js';
import { animacion, COMBATE } from './poses.js';
import { figuraDe } from './svg.js';

const pega = createBrute('Rosca la Brava', 'female');
const encaja = createBrute('Matías Puñetas', 'male');

describe('el golpe de la portada', () => {
  it('frameEn acumula las partes que el fotograma no menciona', () => {
    // En t 0.42 «hit» solo trae torso, cabeza y cadera: los brazos siguen donde los dejo 0.12.
    const { parts } = frameEn(animacion('hit'), 0.42);
    expect(parts.torso?.rot).toBe(0.24);
    expect(parts.forearmBack?.rot).toBe(-1.1);
    expect(parts.legBack?.rot).toBe(COMBATE.parts.legBack?.rot);
  });

  it('el golpe no es la guardia, y cada uno tiene su pose', () => {
    const golpe = golpeSvg(pega, encaja);
    expect(golpe.pega).not.toContain(figuraDe(lookFrom(pega.appearance, pega.slug), COMBATE));
    expect(golpe.pega).not.toBe(golpe.encaja);
  });

  it('sale igual cada vez', () => {
    expect(golpeSvg(pega, encaja)).toEqual(golpeSvg(pega, encaja));
  });
});
