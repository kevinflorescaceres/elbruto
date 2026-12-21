/**
 * El golpe congelado de «Cómo va», en la portada: uno acaba de conectar un punetazo y el otro lo
 * encaja. Sale de las animaciones del combate, no de poses propias, y como texto SVG
 * (`figuraDe`): la portada no carga Pixi.
 */
import type { Appearance } from '@camorra/engine';
import { TOKENS } from '@camorra/shared';
import { GROSOR, lookFrom, TRAZO, type PartName } from './parts.js';
import { animacion, COMBATE, type Animation, type Frame, type Pose } from './poses.js';
import { figuraDe } from './svg.js';

export interface Luchador {
  appearance: Appearance;
  slug: string;
}

/** Quien pega, en x 0; quien encaja, aqui. Con los pies en y 0. */
const DISTANCIA = 77;
/** Donde cae el puno: el centro de la chispa. */
const CONTACTO = { x: 50, y: -86 };

export const GOLPE_VIEWBOX = '-50 -126 176 132';

/**
 * La pose de una animacion en `t`: los fotogramas solo dicen lo que cambia, asi que se
 * acumulan sobre la guardia. No interpola: `t` es el de un fotograma.
 */
export function frameEn(anim: Animation, t: number): Frame {
  const parts: Frame['parts'] = { ...COMBATE.parts };
  for (const frame of anim.frames) {
    if (frame.t > t) break;
    for (const [name, pose] of Object.entries(frame.parts) as [PartName, Pose][]) {
      parts[name] = { ...parts[name], ...pose };
    }
  }
  return { t, parts };
}

/** Centrada en el origen. La misma estrella que `makeImpacto` (pixiScene.ts): ocho puntas, una de cada dos mas corta. */
export function chispaSvg(): string {
  const puntas = 8;
  const puntos = Array.from({ length: puntas * 2 }, (_, i) => {
    const radio = i % 2 === 1 ? 12 : i % 4 === 0 ? 34 : 34 * 0.68;
    const angulo = (Math.PI * i) / puntas - Math.PI / 2;
    return `${(Math.cos(angulo) * radio).toFixed(1)} ${(Math.sin(angulo) * radio).toFixed(1)}`;
  });
  return (
    `<path d="M${puntos.join('L')}Z" ` +
    `fill="${TOKENS.papelClaro}" stroke="${TRAZO}" stroke-width="${GROSOR}" stroke-linejoin="round"/>`
  );
}

/** Tres trozos ya colocados en `GOLPE_VIEWBOX`, por separado para poder animarlos. */
export function golpeSvg(
  pega: Luchador,
  encaja: Luchador,
): { pega: string; encaja: string; chispa: string } {
  const ataque = animacion('attackRapida');
  const golpe = frameEn(ataque, ataque.contacto ?? 0);
  const encajado = frameEn(animacion('hit'), 0.12);
  return {
    pega: `<g>${figuraDe(lookFrom(pega.appearance, pega.slug), golpe, undefined, 'esfuerzo')}</g>`,
    encaja: `<g transform="translate(${DISTANCIA} 0) scale(-1 1)">${figuraDe(lookFrom(encaja.appearance, encaja.slug), encajado, undefined, 'dolor')}</g>`,
    chispa: `<g transform="translate(${CONTACTO.x} ${CONTACTO.y}) scale(0.8)">${chispaSvg()}</g>`,
  };
}
