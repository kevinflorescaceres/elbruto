/**
 * Nombres de los bots del seed: un nombre y un apodo con sabor chileno, sin
 * numero de nivel. Son datos, no reglas de juego: por eso viven aqui y no en
 * el motor.
 *
 * Cada bot tiene un indice global k = (nivel - 1) * 8 + i. El candidato base
 * es NOMBRES[k % 40] + APODOS[k % 17]; como 40 y 17 son coprimos, los 680
 * primeros k dan combinaciones distintas. Si un candidato no vale (largo,
 * bloqueado u ocupado por un jugador), se prueba el siguiente apodo.
 */
import { slugify } from '@camorra/engine';

export const BOTS_POR_NIVEL = 8;
export const BOT_NIVEL_MAX = 30;

export const BOT_NOMBRES: readonly string[] = [
  'Choro',
  'Bacán',
  'Seco',
  'Picante',
  'Pillo',
  'Bravo',
  'Terco',
  'Porfiado',
  'Lolo',
  'Cabro',
  'Pirquinero',
  'Pampino',
  'Huaso',
  'Arriero',
  'Guaripola',
  'Patiperro',
  'Pelusa',
  'Chilote',
  'Nortino',
  'Porteño',
  'Sureño',
  'Serrano',
  'Zorro',
  'Chuncho',
  'Cóndor',
  'Quique',
  'Chato',
  'Moreno',
  'Organillero',
  'Chinchinero',
  'Feriante',
  'Lanchero',
  'Afilador',
  'Tiuque',
  'Huemul',
  'Puma',
  'Cachorro',
  'Pancho',
  'Lucho',
  'Toño',
];

export const BOT_APODOS: readonly string[] = [
  'del Cerro',
  'de la Chimba',
  'del Puerto',
  'de la Vega',
  'del Mapocho',
  'de la Pampa',
  'de la Estación',
  'el Gallo',
  'de Yungay',
  'del Matadero',
  'de Chiloé',
  'del Cajón',
  'de la Quebrada',
  'de Lota',
  'de la Frontera',
  'del Valle',
  'de la Caleta',
];

/** Candidato numero `intento` para el bot de indice global `k`. */
export function botCandidato(k: number, intento: number): string {
  const nombre = BOT_NOMBRES[k % BOT_NOMBRES.length];
  const apodo = BOT_APODOS[(k + intento) % BOT_APODOS.length];
  return `${nombre} ${apodo}`;
}

/** Primer candidato que sea valido y cuyo slug no este ocupado. */
export function elegirNombreBot(
  k: number,
  ocupado: (slug: string) => boolean,
  valido: (name: string) => boolean,
): string {
  for (let intento = 0; intento < BOT_APODOS.length; intento++) {
    const name = botCandidato(k, intento);
    if (valido(name) && !ocupado(slugify(name))) return name;
  }
  throw new Error(`Ningun nombre libre para el bot ${k}`);
}

/**
 * Los bots de antes llevaban el nivel al final del nombre; los de ahora no
 * llevan numeros. Asi se reconocen sin tener que nombrar los nombres viejos.
 */
export function esSlugBotAntiguo(slug: string, level: number): boolean {
  return slug.endsWith(`-${level}`);
}
