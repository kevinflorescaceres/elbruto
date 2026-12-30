import {
  ARMA_CAMPEON,
  FISTS,
  PETS,
  SKILLS,
  WEAPONS,
  type Weapon,
  type WeaponCategory,
} from '@camorra/engine';
import { CATEGORIA, cadencia, describeSkill } from './skillText.js';
import { ESTADISTICAS } from './ui.js';

/**
 * El glosario, como datos: que se ensena de cada arma, mana y bicho. Todo sale
 * del catalogo del motor; aqui solo se ponen nombres a los campos. Nada de
 * formulas: se ensena el campo, no la probabilidad final.
 */

export type TipoGlosario = 'arma' | 'mana' | 'bicho';

/** Una columna de una tabla del glosario, con lo que significa (la leyenda). */
export interface Columna {
  titulo: string;
  ayuda: string;
}

/** Una fila: un arma o un bicho. Su ancla es `anclaGlosario(tipo, id)`. */
export interface Fila {
  tipo: TipoGlosario;
  id: string;
  nombre: string;
  /** Un valor por columna, en el mismo orden. */
  valores: string[];
  /** Lo que las columnas no dicen ("Se puede lanzar"). Vacio si no hay nada. */
  notas: string;
}

export interface Tabla {
  columnas: Columna[];
  /** Grupos de filas; `titulo` null cuando la tabla no se agrupa. */
  grupos: { titulo: string | null; filas: Fila[] }[];
}

export interface EntradaMana {
  id: string;
  nombre: string;
  tipo: 'Pasiva' | 'Activa';
  resumen: string;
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

/**
 * La cadencia en su celda: la columna ya se llama Cadencia, asi que "Normal" a secas.
 * Se llamaba Ritmo hasta que Ritmo paso a ser la estadistica (antes Brio).
 */
const celdaCadencia = (intervalo: number, genero: 'f' | 'm') =>
  `${mayuscula(cadencia(intervalo, genero).replace('cadencia normal', 'normal'))} (${intervalo})`;
/** Con signo de verdad: el menos tipografico, no el guion. */
const conSigno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');

/** Las columnas de cadencia y precision valen igual para armas y bichos. */
const CADENCIA: Columna = {
  titulo: 'Cadencia',
  ayuda: 'Lo que tarda entre un ataque y el siguiente: cuanto más bajo el número, más veces pega.',
};
const PRECISION: Columna = {
  titulo: 'Precisión',
  ayuda: 'Lo que cuesta esquivarlo: puntos que resta a la probabilidad de que el rival lo esquive.',
};

const COLUMNAS_ARMAS: Columna[] = [
  { titulo: 'Daño', ayuda: 'Lo que quita cada golpe, antes de sumar la Fuerza.' },
  { titulo: 'Fuerza', ayuda: 'Qué parte de tu Fuerza se suma al daño de cada golpe.' },
  CADENCIA,
  {
    titulo: 'Encadenar',
    ayuda: 'Probabilidad de meter otro golpe seguido sin dar tiempo al rival.',
  },
  PRECISION,
  { titulo: 'Rotura', ayuda: 'Probabilidad de que se rompa en cada golpe que mete.' },
];

function notasArma(weapon: Weapon): string {
  if (weapon.stock === 1) return 'Un solo uso';
  if (weapon.stock !== null) return `${weapon.stock} lanzamientos`;
  if (weapon.throwWeight > 0) return 'Se puede lanzar';
  return '';
}

function filaArma(weapon: Weapon): Fila {
  return {
    tipo: 'arma',
    id: weapon.id,
    nombre: weapon.name,
    valores: [
      String(weapon.damage),
      `${weapon.strengthScale}%`,
      celdaCadencia(weapon.interval, 'f'),
      `${weapon.comboRate}%`,
      conSigno(weapon.accuracyBonus),
      `${weapon.breakChance}%`,
    ],
    notas: notasArma(weapon),
  };
}

/** Las armas en una tabla, agrupadas por categoria en el orden del catalogo. */
export function tablaArmas(): Tabla {
  const grupos = new Map<WeaponCategory, Fila[]>();
  for (const weapon of [FISTS, ...WEAPONS]) {
    const filas = grupos.get(weapon.category) ?? [];
    filas.push(filaArma(weapon));
    grupos.set(weapon.category, filas);
  }
  return {
    columnas: COLUMNAS_ARMAS,
    grupos: [
      ...[...grupos].map(([categoria, filas]) => ({
        titulo: `${mayuscula(CATEGORIA[categoria])}s`,
        filas,
      })),
      { titulo: 'Del campeón, solo cuando lo atacan', filas: [filaArma(ARMA_CAMPEON)] },
    ],
  };
}

/** Los bichos en una tabla, sin grupos: son pocos. */
export function tablaBichos(): Tabla {
  const reflejos = ETIQUETA.agility ?? 'Reflejos';
  const ritmo = ETIQUETA.speed ?? 'Ritmo';
  const aguante = ETIQUETA.endurance ?? 'Aguante';
  return {
    columnas: [
      { titulo: 'Vida', ayuda: 'Lo que aguanta antes de caer.' },
      { titulo: 'Daño', ayuda: 'Lo que quita cada mordisco.' },
      PRECISION,
      { titulo: reflejos, ayuda: 'Cuánto esquiva.' },
      { titulo: ritmo, ayuda: 'Cada cuánto muerde y cuánto encadena, como el de tu peleón.' },
      {
        titulo: aguante,
        ayuda: `Lo que le quita a tu peleón de su ${aguante} por llevarlo.`,
      },
    ],
    grupos: [
      {
        titulo: null,
        filas: PETS.map((pet) => ({
          tipo: 'bicho' as const,
          id: pet.id,
          nombre: pet.name,
          valores: [
            String(pet.hp),
            String(pet.damage),
            conSigno(pet.accuracyBonus),
            String(pet.agility),
            String(pet.speed),
            // Es un coste: en negativo, para que no se lea como algo que da.
            conSigno(-pet.enduranceCost),
          ],
          notas: '',
        })),
      },
    ],
  };
}

/** Las manas en dos grupos, con lo que significa cada uno (el motor: `Skill.type`). */
export function gruposManas(): {
  titulo: 'Pasivas' | 'Activas';
  ayuda: string;
  manas: EntradaMana[];
}[] {
  const manas = listaManas();
  return [
    {
      titulo: 'Pasivas',
      ayuda:
        'Van con el peleón desde que empieza la pelea: no hay que hacer nada para que funcionen.',
      manas: manas.filter((m) => m.tipo === 'Pasiva'),
    },
    {
      titulo: 'Activas',
      ayuda: 'Se gastan: el peleón las usa una vez por pelea.',
      manas: manas.filter((m) => m.tipo === 'Activa'),
    },
  ];
}

/** Las manas no tienen cifras que comparar: nombre, si es pasiva o activa y que hace. */
export function listaManas(): EntradaMana[] {
  return SKILLS.map((skill) => ({
    id: skill.id,
    nombre: skill.name,
    tipo: skill.type === 'pasiva' ? 'Pasiva' : 'Activa',
    resumen: describeSkill(skill),
  }));
}

/** Las secciones de la pagina: tambien son anclas validas. */
export const SECCIONES_GLOSARIO = ['armas', 'manas', 'bichos'] as const;

const QUE_ERA: Record<TipoGlosario, { esa: string; todas: string }> = {
  arma: { esa: 'Esa arma', todas: 'todas' },
  mana: { esa: 'Esa maña', todas: 'todas' },
  bicho: { esa: 'Ese bicho', todas: 'todos' },
};

/**
 * Que decir si se llega con un ancla que no esta: un enlace viejo, de antes de que
 * un arma cambiara de id. Sin esto la pagina se abria arriba sin explicar nada.
 * `null` si no hay ancla o si existe.
 */
export function avisoAncla(ancla: string): string | null {
  if (ancla === '' || (SECCIONES_GLOSARIO as readonly string[]).includes(ancla)) return null;
  const conocidas = new Set([
    ...[tablaArmas(), tablaBichos()].flatMap((t) =>
      t.grupos.flatMap((g) => g.filas.map((f) => anclaGlosario(f.tipo, f.id))),
    ),
    ...listaManas().map((m) => anclaGlosario('mana', m.id)),
  ]);
  if (conocidas.has(ancla)) return null;
  const tipo = (Object.keys(QUE_ERA) as TipoGlosario[]).find((t) => ancla.startsWith(`${t}-`));
  if (tipo === undefined)
    return 'Eso no está en el glosario. Aquí tienes todas las armas, mañas y bichos.';
  const { esa, todas } = QUE_ERA[tipo];
  return `${esa} ya no está en el glosario: puede que haya cambiado de nombre. Aquí tienes ${todas}.`;
}
