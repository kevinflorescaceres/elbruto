import { describe, expect, it } from 'vitest';
import { chispaDe, enGuardiaEn, INSTANTE, momentoDe, poseEn, VUELTA } from './pelea.js';
import { animacion } from './poses.js';

describe('la pelea de la portada', () => {
  it('poseEn pasa por los fotogramas de la animacion y mezcla entre ellos', () => {
    const hit = animacion('hit');
    expect(poseEn(hit, 0.12).parts.torso?.rot).toBeCloseTo(0.3);
    // Los brazos no salen en 0.42: van de camino de 0.12 a 1.
    const brazo = poseEn(hit, 0.42).parts.forearmBack?.rot ?? 0;
    expect(brazo).toBeLessThan(-1.1);
    const medio = poseEn(hit, 0.06).parts.torso?.rot ?? 0;
    expect(medio).toBeGreaterThan(0);
    expect(medio).toBeLessThanOrEqual(0.3);
  });

  it('la vuelta empieza y acaba en guardia, sin salto', () => {
    for (const quien of [0, 1] as const) {
      expect(momentoDe(quien, 0)).toEqual(enGuardiaEn(0, quien * 0.7));
      expect(momentoDe(quien, VUELTA - 0.001).cara).toBe('neutral');
      expect(momentoDe(quien, VUELTA - 0.001).avanza).toBe(0);
    }
  });

  it('se pegan los dos: no gana siempre el mismo', () => {
    const dados = new Set<number>();
    for (let t = 0; t < VUELTA; t += 0.05) {
      const c = chispaDe(t);
      if (c !== null) dados.add(c.a);
    }
    expect(dados).toEqual(new Set([0, 1]));
  });

  it('quieta, ensena el golpe ya dado', () => {
    expect(chispaDe(INSTANTE)?.a).toBe(1);
    expect(momentoDe(1, INSTANTE).cara).toBe('dolor');
  });
});
