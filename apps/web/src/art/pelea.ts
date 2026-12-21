/**
 * La pelea en bucle de la portada: las animaciones del combate puestas en un tiempo, sin
 * Pixi ni GSAP. Puro: dado un instante, dice la pose, la cara y el sitio de cada uno.
 * Es una muestra, no un combate: no gana nadie.
 */
import type { Expresion, PartName } from './parts.js';
import {
  animacion,
  COMBATE,
  type Animation,
  type AnimName,
  type Frame,
  type Pose,
} from './poses.js';

type Curva = (u: number) => number;

/** Las curvas que usa `poses.ts`, con los nombres de GSAP. */
function curva(nombre = 'power1.inOut'): Curva {
  const [familia = '', modo = 'out'] = nombre.split('.');
  if (familia === 'none') return (u) => u;
  const entra: Curva =
    familia === 'sine'
      ? (u) => 1 - Math.cos((u * Math.PI) / 2)
      : familia === 'expo'
        ? (u) => (u === 0 ? 0 : 2 ** (10 * u - 10))
        : (u) => u ** (Number(familia.replace('power', '')) + 1);
  if (modo === 'in') return entra;
  if (modo === 'out') return (u) => 1 - entra(1 - u);
  return (u) => (u < 0.5 ? entra(2 * u) / 2 : 1 - entra(2 - 2 * u) / 2);
}

/** La pose de una animacion en `u` (0 a 1). Lo que no menciona se queda en guardia. */
export function poseEn(anim: Animation, u: number): Frame {
  const parts: Frame['parts'] = { ...COMBATE.parts };
  const campos = new Set<string>();
  for (const f of anim.frames)
    for (const [parte, pose] of Object.entries(f.parts))
      for (const campo of Object.keys(pose)) campos.add(`${parte}.${campo}`);

  for (const clave of campos) {
    const [parte, campo] = clave.split('.') as [PartName, keyof Pose];
    // Cada campo va de un fotograma que lo dice al siguiente que lo dice.
    const hitos = anim.frames.filter((f) => f.parts[parte]?.[campo] !== undefined);
    const despues = hitos.find((f) => f.t >= u) ?? hitos.at(-1);
    const antes = hitos.filter((f) => f.t <= u).at(-1) ?? despues;
    if (antes === undefined || despues === undefined) continue;
    const de = antes.parts[parte]?.[campo] ?? 0;
    const a = despues.parts[parte]?.[campo] ?? 0;
    const tramo = despues.t - antes.t;
    const k = tramo <= 0 ? 1 : curva(despues.ease)((u - antes.t) / tramo);
    parts[parte] = { ...parts[parte], [campo]: de + (a - de) * k };
  }
  return { t: u, parts };
}

interface Gesto {
  quien: 0 | 1;
  anim: AnimName;
  /** Cuando empieza y cuanto dura, en segundos. */
  en: number;
  dura: number;
  cara: Expresion;
  /** Lo que se acerca al rival para pegar, en unidades del dibujo. */
  avanza?: number;
}

/** Un golpe que llega en `contacto`; el gesto arranca antes. */
const golpe = (
  quien: 0 | 1,
  anim: AnimName,
  contacto: number,
  dura: number,
  avanza: number,
): Gesto => ({
  quien,
  anim,
  en: contacto - (animacion(anim).contacto ?? 0.5) * dura,
  dura,
  cara: 'esfuerzo',
  avanza,
});

/** Uno-dos de la primera, banquetazo al aire del segundo y, a la siguiente, la caza. */
const GESTOS: readonly Gesto[] = [
  golpe(0, 'attackRapida', 0.8, 0.8, 26),
  { quien: 1, anim: 'hit', en: 0.8, dura: 0.55, cara: 'dolor' },
  golpe(0, 'attackCruzado', 1.45, 0.95, 26),
  { quien: 1, anim: 'hit', en: 1.45, dura: 0.8, cara: 'dolor' },
  golpe(1, 'attackPesada', 3.15, 1.3, 14),
  { quien: 0, anim: 'evade', en: 2.75, dura: 0.95, cara: 'neutral' },
  golpe(1, 'attackPesada', 4.75, 1.2, 14),
  { quien: 0, anim: 'hit', en: 4.75, dura: 0.9, cara: 'dolor' },
];

/** Cuando un golpe entra, y a quien. */
const IMPACTOS: readonly { en: number; a: 0 | 1 }[] = [
  { en: 0.8, a: 1 },
  { en: 1.45, a: 1 },
  { en: 4.75, a: 0 },
];
const DURA_CHISPA = 0.28;

/** El cielo de `plaza.svg` (plaza.test.ts lo ata): si el hero crece mas que el dibujo, sigue. */
export const CIELO = '#cfd3c4';

/** Lo que dura una vuelta, en segundos. Empieza y acaba en guardia. */
export const VUELTA = 6.4;
/** El instante que se ensena quieto: el primer punetazo, recien dado. */
export const INSTANTE = 0.88;

export interface Momento {
  frame: Frame;
  cara: Expresion;
  avanza: number;
}

/** En guardia, respirando. */
export function enGuardiaEn(t: number, desfase = 0): Momento {
  const idle = animacion('idle');
  return { frame: poseEn(idle, ((t + desfase) % 1.8) / 1.8), cara: 'neutral', avanza: 0 };
}

export function momentoDe(quien: 0 | 1, segundos: number): Momento {
  const t = segundos % VUELTA;
  // El ultimo que empezo manda: un golpe corta al anterior.
  const gesto = GESTOS.filter((g) => g.quien === quien && t >= g.en && t < g.en + g.dura).at(-1);
  if (gesto === undefined) return enGuardiaEn(t, quien * 0.7);
  const anim = animacion(gesto.anim);
  const u = (t - gesto.en) / gesto.dura;
  const contacto = anim.contacto ?? 0.5;
  // Entra con el golpe y vuelve a su sitio despues.
  const cerca = u < contacto ? (u / contacto) ** 2 : 1 - Math.max(0, (u - 0.6) / 0.4);
  return {
    frame: poseEn(anim, u),
    cara: gesto.cara,
    avanza: (gesto.avanza ?? 0) * Math.min(1, cerca),
  };
}

/** La chispa que toca ahora: a quien le dan y cuanto lleva, de 0 a 1. */
export function chispaDe(segundos: number): { a: 0 | 1; u: number } | null {
  const t = segundos % VUELTA;
  const i = IMPACTOS.find((x) => t >= x.en && t < x.en + DURA_CHISPA);
  return i === undefined ? null : { a: i.a, u: (t - i.en) / DURA_CHISPA };
}
