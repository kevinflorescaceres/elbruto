import { FISTS, PETS, SKILLS, WEAPONS, type Pet, type Skill, type Weapon } from '@camorra/engine';
import { CATEGORIA, describePet, describeSkill, describeWeapon, ritmo } from './skillText.js';
import { ESTADISTICAS } from './ui.js';

/**
 * El glosario, como datos: que se ensena de cada arma, mana y bicho. Todo sale
 * del catalogo del motor; aqui solo se ponen nombres a los campos. Nada de
 * formulas: se ensena el campo, no la probabilidad final.
 */

export type TipoGlosario = 'arma' | 'mana' | 'bicho';

export interface EntradaGlosario {
  tipo: TipoGlosario;
  id: string;
  nombre: string;
  resumen: string;
  cifras: [etiqueta: string, valor: string][];
}

/** Lo que deja la ficha al enlazar al glosario (estado del router): a donde lleva «Volver». */
export interface DesdeFicha {
  ficha: string;
  nombre: string;
}

/** El estado del historial puede ser cualquier cosa: solo vale si es el de la ficha. */
export function desdeFicha(state: unknown): DesdeFicha | null {
  if (typeof state !== 'object' || state === null) return null;
  const { ficha, nombre } = state as Record<string, unknown>;
  if (typeof ficha !== 'string' || typeof nombre !== 'string') return null;
  return { ficha, nombre };
}

/** El id del elemento en la pagina, sin la almohadilla. */
export const anclaGlosario = (tipo: TipoGlosario, id: string): string => `${tipo}-${id}`;

const ETIQUETA: Record<string, string> = Object.fromEntries(
  ESTADISTICAS.map(([etiqueta, campo]) => [campo, etiqueta]),
);

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const conSigno = (n: number) => (n > 0 ? `+${n}` : String(n));

function entradaArma(weapon: Weapon): EntradaGlosario {
  const cifras: EntradaGlosario['cifras'] = [
    ['Categoría', mayuscula(CATEGORIA[weapon.category])],
    ['Daño', String(weapon.damage)],
    ['Fuerza que suma', `${weapon.strengthScale}%`],
    ['Ritmo', `${mayuscula(ritmo(weapon.interval))} (${weapon.interval})`],
    ['Encadenar', `${weapon.comboRate}%`],
    ['Precisión extra', conSigno(weapon.accuracyBonus)],
  ];
  // Una arrojadiza siempre se lanza: lo que importa es cuantas veces.
  if (weapon.stock === null) cifras.push(['Se lanza', weapon.throwWeight > 0 ? 'Sí' : 'No']);
  else cifras.push(['Lanzamientos', String(weapon.stock)]);
  cifras.push(['Rotura por golpe', `${weapon.breakChance}%`]);
  return {
    tipo: 'arma',
    id: weapon.id,
    nombre: weapon.name,
    resumen: describeWeapon(weapon),
    cifras,
  };
}

function entradaMana(skill: Skill): EntradaGlosario {
  return {
    tipo: 'mana',
    id: skill.id,
    nombre: skill.name,
    resumen: describeSkill(skill),
    cifras: [['Tipo', skill.type === 'pasiva' ? 'Pasiva' : 'Activa']],
  };
}

function entradaBicho(pet: Pet): EntradaGlosario {
  return {
    tipo: 'bicho',
    id: pet.id,
    nombre: pet.name,
    resumen: describePet(pet),
    cifras: [
      ['Vida', String(pet.hp)],
      ['Daño', String(pet.damage)],
      ['Precisión extra', conSigno(pet.accuracyBonus)],
      ['Ritmo', `${mayuscula(ritmo(pet.interval, 'm'))} (${pet.interval})`],
      [ETIQUETA.agility ?? 'Reflejos', String(pet.agility)],
      [`Coste de ${ETIQUETA.endurance ?? 'Aguante'}`, String(pet.enduranceCost)],
    ],
  };
}

export function entradasGlosario(): {
  armas: EntradaGlosario[];
  manas: EntradaGlosario[];
  bichos: EntradaGlosario[];
} {
  return {
    armas: [FISTS, ...WEAPONS].map(entradaArma),
    manas: SKILLS.map(entradaMana),
    bichos: PETS.map(entradaBicho),
  };
}
