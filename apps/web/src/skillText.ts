import type { Pet, Skill, Weapon, WeaponCategory } from '@camorra/engine';
import { getWeapon, intervaloDeBicho, PUNTO_DE_ARMA, puntosDeArma } from '@camorra/engine';
import { ESTADISTICAS } from './ui.js';

const STAT_NAMES: Record<string, string> = Object.fromEntries(
  ESTADISTICAS.map(([etiqueta, campo]) => [campo, etiqueta]),
);

/** «+2 de Fuerza»: lo que suma esta arma a quien ya lleva `weapons`. */
export function puntoDe(id: string, weapons: string[]): string {
  const campo = PUNTO_DE_ARMA[getWeapon(id).category];
  return `+${puntosDeArma({ weapons })} de ${STAT_NAMES[campo] ?? campo}`;
}

/**
 * Que hace una mania, en una frase. Sale del `effect` del motor, asi que si
 * cambia un numero del catalogo, cambia el texto: no hay tabla aparte.
 */
export function describeSkill(skill: Skill): string {
  const effect = skill.effect;
  switch (effect.kind) {
    case 'lastStand':
      return 'Una vez por pelea, aguanta de pie con 1 de vida el golpe que lo tumbaría.';
    case 'secondWind':
      return `Por debajo del ${effect.below}% de vida, +${effect.speed} de ${STAT_NAMES.speed ?? 'Ritmo'} el resto de la pelea.`;
    case 'afterDodge':
      return `Tras esquivar, su siguiente ataque no se puede esquivar y encadena más (+${effect.combo}%).`;
    case 'firstBlow':
      return `Su primer ataque de la pelea hace ${veces(effect.multiplier)}. Si se lo esquivan o se lo paran, lo pierde.`;
    case 'armor':
      return `Los golpes que recibe hacen un ${effect.amount}% menos de daño, salvo los de armas pesadas.`;
    case 'block':
      return `${effect.chance}% de parar un golpe en seco.`;
    case 'counter':
      return `${effect.chance}% de devolver el golpe tras esquivarlo o encajarlo.`;
    case 'heal':
      return `Cura el ${effect.percent}% de la vida al bajar de la mitad, una vez por pelea.`;
    case 'flurry':
      return `Ataca ${effect.attacks} veces seguidas sin dar respiro, una vez por pelea.`;
    case 'disarm':
      return 'Una patada en las piernas que no se puede esquivar, una vez por pelea: el rival pierde su siguiente turno y suelta el arma.';
  }
}

/** "el doble de daño", "dos veces y media el daño": un multiplicador como lo diria alguien. */
function veces(multiplicador: number): string {
  if (multiplicador === 2) return 'el doble de daño';
  if (multiplicador === 2.5) return 'dos veces y media el daño';
  if (multiplicador === 3) return 'el triple de daño';
  return `×${String(multiplicador).replace('.', ',')} de daño`;
}

/**
 * Cada cuanto golpea, en palabras: "intervalo 132" no le decia nada a nadie.
 * En femenino para un arma ("rapida"), en masculino para un ataque ("rapido").
 */
export function cadencia(intervalo: number, genero: 'f' | 'm' = 'f'): string {
  const o = genero === 'f' ? 'a' : 'o';
  // Mas bajo es mas rapido. Los punos van a 66; la mas pesada, a 150.
  if (intervalo <= 60) return `muy rápid${o}`;
  if (intervalo <= 80) return `rápid${o}`;
  if (intervalo <= 105) return 'cadencia normal';
  if (intervalo <= 135) return `lent${o}`;
  return `muy lent${o}`;
}

/**
 * Como lee el jugador cada categoria. El id del motor se queda; "rapida" se lee
 * "ligera" porque la cadencia ya dice rapida y salian las dos en la misma linea.
 */
export const CATEGORIA: Record<WeaponCategory, string> = {
  rapida: 'ligera',
  media: 'media',
  larga: 'larga',
  pesada: 'pesada',
  arrojadiza: 'arrojadiza',
};

/** A partir de este peso, avisa de que se lanza a menudo. */
const SE_LANZA_MUCHO = 13;
/** A partir de aqui un arma se rompe lo bastante como para avisar. */
const FRAGIL = 15;

/** Que es un arma, en una linea: categoria, dano, cadencia y si se gasta. */
export function describeWeapon(weapon: Weapon): string {
  const partes = [
    `Arma ${CATEGORIA[weapon.category]}`,
    `${weapon.damage} de daño`,
    cadencia(weapon.interval),
  ];
  // De mano y lanzable: el jugador tiene que saber que puede quedarse sin ella.
  // Desde el motor 9 se lanzan todas: solo avisa de las que se lanzan mucho.
  if (weapon.category !== 'arrojadiza' && weapon.throwWeight >= SE_LANZA_MUCHO)
    partes.push('se lanza a menudo');
  if (weapon.stock === 1) partes.push('un solo uso');
  else if (weapon.stock !== null) partes.push(`${weapon.stock} lanzamientos`);
  if (weapon.breakChance >= FRAGIL) partes.push('frágil');
  return partes.join(' · ');
}

/** Que es un bicho, en una linea: vida, dano, cadencia y lo que cuesta llevarlo. */
export function describePet(pet: Pet): string {
  const paso = cadencia(intervaloDeBicho(pet), 'm');
  const aguante = STAT_NAMES.endurance ?? 'Aguante';
  return [
    `${pet.hp} de vida`,
    `${pet.damage} de daño`,
    paso === 'cadencia normal' ? paso : `ataque ${paso}`,
    `quita ${pet.enduranceCost} de ${aguante}`,
  ].join(' · ');
}
