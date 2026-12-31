/** DTOs de la API (PLAN.md §8). Se validan en los dos lados de la red. */
import { z } from 'zod/mini';
import { entero, noNegativo, positivo } from './enteros.js';
import type { LevelUpOption } from '@camorra/engine';
import { aparienciaElegidaSchema, appearanceSchema, fightEventSchema } from './fight.js';

/**
 * Limites del nombre, en un unico sitio: los usan el esquema, la validacion del
 * servidor y el formulario de la web. Cambiarlos aqui los cambia en los tres.
 */
export const NAME_MIN = 3;
export const NAME_MAX = 24;

/** Letras, numeros, espacio, guion y guion bajo. */
export const NAME_PATTERN = new RegExp(`^[\\p{L}\\p{N} _-]{${NAME_MIN},${NAME_MAX}}$`, 'u');

export const NAME_HINT = `El nombre debe tener de ${NAME_MIN} a ${NAME_MAX} letras, números, guiones o espacios`;

export const nameSchema = z.string().check(
  z.trim(),
  z.refine((v) => NAME_PATTERN.test(v), NAME_HINT),
);

export const statsSchema = z.object({
  endurance: entero,
  strength: entero,
  agility: entero,
  speed: entero,
});

/** Una estadistica: a cual van los puntos de un arma. */
export const statSchema = z.enum(['endurance', 'strength', 'agility', 'speed']);

export const rachaContraSchema = z.object({
  name: z.string(),
  slug: z.string(),
  racha: entero,
});
/** Rachas con detalle: solo en la ficha de un peleon que no es bot. */
export const detalleRachasSchema = z.object({
  mejorRacha: noNegativo,
  matagigantes: noNegativo,
  mejorMatagigantes: noNegativo,
  /** A quienes les gana seguido, de mayor a menor racha. */
  domina: z.array(rachaContraSchema),
  /** Quienes le ganan seguido, de la peor racha a la menos mala. */
  bestiaNegra: z.array(rachaContraSchema),
});

/** La del podio de ayer. Se lleva un dia y no da ninguna ventaja. */
export const cintaSchema = z.enum(['oro', 'plata', 'bronce']);

/** Por que vale mas ganarle a un rival en la competencia de hoy. */
export const precioSchema = z.enum(['primero', 'podio', 'ayer']);

/** Ficha publica de un luchador. */
export const bruteProfileSchema = z.extend(statsSchema, {
  name: z.string(),
  slug: z.string(),
  level: positivo,
  xp: noNegativo,
  xpToNextLevel: positivo,
  maxHp: positivo,
  weapons: z.array(z.string()),
  skills: z.array(z.string()),
  pets: z.array(z.string()),
  appearance: appearanceSchema,
  wins: noNegativo,
  losses: noNegativo,
  isBot: z.boolean(),
  fightsLeftToday: noNegativo,
  pendingLevelUp: z.boolean(),
  /** Lo que le espera es elegir que manas se quedan (las tenia de antes del motor 9). */
  pendingManas: z._default(z.boolean(), false),
  /** Puntos de las armas que tenia de antes del motor 9, sin repartir. No le impiden pelear. */
  puntosPorRepartir: z._default(noNegativo, 0),
  /** Le queda su unico cambio de aspecto. Lo gasta tambien quien elige el aspecto al crear. */
  cambioAspecto: z._default(z.boolean(), false),
  /**
   * Retirado: siempre false. Se manda porque las pestañas abiertas con la version anterior lo
   * exigen; quitarlo un despliegue despues del 2026-12.
   */
  pendingOutfit: z._default(z.boolean(), false),
  /** Cuando vuelven las peleas. ISO, para que el cliente cuente hacia atras. */
  nextResetAt: z.string(),
  /** Puesto en el ranking. Nulo si no se ha calculado para esta respuesta. */
  rank: z.nullable(positivo),
  /** Victorias (+) o derrotas (-) seguidas. Nulo en los bots. */
  racha: z.nullable(entero),
  /** Detalle de rachas; solo lo llena GET /api/brutes/:slug, y no para bots. */
  rachas: z.nullable(detalleRachasSchema),
  /** Nula si no lleva, o si no se ha calculado para esta respuesta. */
  cinta: z._default(z.nullable(cintaSchema), null),
  /** Cuantas veces le gano al que iba primero; solo en GET /api/brutes/:slug. */
  vecesPrimero: z._default(noNegativo, 0),
  /** Cuantas veces ha quedado en cada puesto; solo en GET /api/brutes/:slug, y no para bots. */
  podios: z._default(
    z.nullable(
      z.object({
        oro: noNegativo,
        plata: noNegativo,
        bronce: noNegativo,
      }),
    ),
    null,
  ),
  /** Cuantos ha reclutado. Cada uno le da una pelea diaria mas. */
  pupils: noNegativo,
  /** Quien lo recluto a el, si alguien lo hizo. */
  master: z.nullable(z.object({ name: z.string(), slug: z.string() })),
});

export const levelUpOptionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('weapon'), id: z.string() }),
  z.object({ type: z.literal('skill'), id: z.string() }),
  z.object({ type: z.literal('pet'), id: z.string() }),
  z.object({
    type: z.literal('stat'),
    gains: z.partialRecord(z.enum(['endurance', 'strength', 'agility', 'speed']), entero),
  }),
]);

type AssertSame<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const _optionsMatch: AssertSame<z.infer<typeof levelUpOptionSchema>, LevelUpOption> = true;
void _optionsMatch;

// --- Cuentas (opcionales) ---
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Normalizado: sin espacios y en minusculas, para que el mismo correo sea la misma cuenta. */
export const emailSchema = z.pipe(
  z.string().check(z.trim(), z.toLowerCase()),
  z.email('Ese correo no es válido').check(z.maxLength(254, 'Ese correo es demasiado largo')),
);

export const passwordSchema = z
  .string()
  .check(
    z.minLength(
      PASSWORD_MIN,
      `La contraseña debe tener de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres`,
    ),
    z.maxLength(
      PASSWORD_MAX,
      `La contraseña debe tener de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres`,
    ),
  );

export const registerBody = z.object({ email: emailSchema, password: passwordSchema });
/**
 * Los peleones sin cuenta de este navegador se van con la cuenta solo si se pide:
 * quien entra con el enlace o la clave de otro no debe regalarle los suyos.
 */
const adoptar = z.optional(z.boolean());
export const loginBody = z.object({
  email: emailSchema,
  password: z.string().check(z.minLength(1), z.maxLength(PASSWORD_MAX)),
  adoptar,
});
export const loginLinkBody = z.object({ email: emailSchema });
export const useLoginLinkBody = z.object({ token: z.string().check(z.minLength(1)), adoptar });
/** GET /api/account/link/:token: a que cuenta lleva el enlace, antes de gastarlo. */
export const loginLinkPreview = z.object({
  email: z.string(),
  /** Es el de confirmar una cuenta nueva, no el de entrar en una que existe. */
  crea: z.boolean(),
  /** El guardian de este navegador ya es el del enlace: no hay peleones que pasar. */
  tuyo: z.boolean(),
});
export const passwordBody = z.object({
  password: passwordSchema,
  /** La actual. Sobra solo recien entrado con un enlace del correo. */
  actual: z.optional(z.string().check(z.maxLength(PASSWORD_MAX))),
});
export const accountSchema = z.object({
  email: z.string(),
  /** Recien entrado con un enlace: puede cambiar la clave sin escribir la actual. */
  cambiarSinClave: z.boolean(),
});

// --- GET /api/me ---
export const meSchema = z.object({
  brutes: z.array(bruteProfileSchema),
  /** Nulo si este navegador no ha entrado con una cuenta. */
  account: z.nullable(accountSchema),
  /** Dias seguidos peleando: la racha viva, la mejor y si hoy ya cuenta. */
  dias: z.object({
    seguidos: noNegativo,
    mejor: noNegativo,
    jugoHoy: z.boolean(),
  }),
});

// --- GET /api/nombres/propuesto ---
/** Un nombre libre para «Proponer uno». No queda reservado. */
export const nombrePropuestoSchema = z.object({ name: nameSchema });

// --- POST /api/brutes ---
export const createBruteBody = z.object({
  name: nameSchema,
  gender: z.enum(['male', 'female'], { error: 'Elige si es hombre o mujer.' }),
  /** Sin ella, la cara sale del nombre y le queda el cambio de aspecto. */
  appearance: z.optional(aparienciaElegidaSchema),
  /** Quien lo recluta, si viene de un enlace de invitacion. */
  masterSlug: z.optional(z.string().check(z.minLength(1))),
});
export const createBruteResponse = z.object({
  brute: bruteProfileSchema,
  /** Se muestra una sola vez: no se puede volver a consultar. */
  claimUrl: z.string(),
});

// --- GET /api/claim/:token ---
/** Lo que se ensena antes de mover el peleon: abrir el enlace no lo mueve. */
export const claimPreviewResponse = z.object({
  brute: bruteProfileSchema,
  /** Ya cuelga de la cookie de este navegador: no hay nada que mover. */
  tuyo: z.boolean(),
  /** Esta en una cuenta: solo se juega entrando en ella, el enlace no lo saca. */
  enCuenta: z.boolean(),
});

// --- POST /api/claim ---
export const claimBody = z.object({ token: z.string().check(z.minLength(1)) });
export const claimResponse = z.object({
  brute: bruteProfileSchema,
  /**
   * El enlace cambia al reclamar (el viejo deja de valer) y este es el nuevo, que
   * se ensena una sola vez. Nulo si el peleon ya era de este navegador.
   */
  claimUrl: z.nullable(z.string()),
});

// --- GET /api/logros, POST /api/logros/vistos ---
export const logroIdSchema = z.enum([
  'victorias',
  'racha',
  'defensa',
  'matagigantes',
  'aguafiestas',
  'abuso',
  'rasguno',
  'podios',
  'primero',
  'nivel',
  'dias',
  'reclutas',
]);
export const logroNuevoSchema = z.object({
  logro: logroIdSchema,
  nivel: positivo,
});
/** Los de este guardian, siempre todos. Privados: no se sirven de nadie mas. */
export const logrosSchema = z.object({
  logros: z.array(
    z.object({
      id: logroIdSchema,
      progreso: noNegativo,
      ganados: z.array(
        z.object({
          nivel: positivo,
          dia: z.iso.date(),
          /** Lo gano antes de `dia`, sin saber cuando. */
          antesDe: z.boolean(),
          /** Todavia no lo ha visto en «Mis logros». */
          nuevo: z.boolean(),
        }),
      ),
    }),
  ),
});
export type LogroNuevo = z.infer<typeof logroNuevoSchema>;
export type Logros = z.infer<typeof logrosSchema>;

// --- GET /api/reclutas ---
/** Uno que entro con el enlace de un peleon tuyo. */
export const reclutaSchema = z.extend(
  z.pick(bruteProfileSchema, {
    name: true,
    slug: true,
    level: true,
    wins: true,
    losses: true,
    weapons: true,
    appearance: true,
  }),
  { master: z.object({ name: z.string(), slug: z.string() }) },
);
/** Los reclutas de todos los peleones de este guardian; el ultimo en llegar, primero. */
export const reclutasSchema = z.object({ reclutas: z.array(reclutaSchema) });
export type Recluta = z.infer<typeof reclutaSchema>;
export type Reclutas = z.infer<typeof reclutasSchema>;

// --- GET /api/brutes/:slug/fights ---
export const fightSummarySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  opponent: z.object({ name: z.string(), slug: z.string(), level: entero }),
  won: z.boolean(),
  /** Si este peleon fue el que ataco (lado A) o el que defendio. */
  atacaste: z.boolean(),
  /** La racha de victorias que este peleon traia y esta derrota le cortó. */
  rachaCortada: z.nullable(positivo),
});
export type FightSummary = z.infer<typeof fightSummarySchema>;
export const fightListSchema = z.object({
  fights: z.array(fightSummarySchema),
  nextCursor: z.nullable(z.string()),
});

// --- GET /api/avisos/peleas ---
/**
 * Para la portada: `?hoy=1` suma a las no vistas todas las recibidas hoy, y `desde`, las
 * que este navegador ya estaba ensenando, para que no se vayan a media lectura. Las
 * descartadas con «Ya lo vi» no salen nunca.
 */
export const avisoPeleasQuery = z.object({
  hoy: z.optional(z.literal('1')),
  desde: z.optional(z.iso.datetime()),
});
/** Una pelea 1v1 que otro jugador empezo contra uno de mis peleones. */
export const peleaRecibidaSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  mio: z.object({ name: z.string(), slug: z.string() }),
  rival: z.object({
    name: z.string(),
    slug: z.string(),
    level: entero,
    appearance: appearanceSchema,
  }),
  gane: z.boolean(),
  /** El mio puede atacarle por nivel, con los niveles de ahora: cabe la revancha. */
  atacable: z.boolean(),
  /** El mio ya le ha ganado despues, atacandole el: no hay revancha pendiente. */
  cobrada: z.boolean(),
  /** El mio ya le gano hoy atacandole: otra victoria no le suma en la competencia. */
  vencidoHoy: z.boolean(),
  /** La racha de victorias que el defensor traia y esta derrota le cortó. */
  rachaCortada: z.nullable(positivo),
});
export const avisoPeleasSchema = z.object({
  /** Las mas recientes primero, como mucho AVISO_MAX. */
  peleas: z.array(peleaRecibidaSchema),
  /** Todas las que hay sin ver. */
  total: noNegativo,
  /** createdAt de la mas reciente: se devuelve tal cual al marcarlas vistas. */
  hasta: z.nullable(z.string()),
});

// --- GET /api/aviso ---
/** Lo que se dice a todos ahora mismo; nulo si no hay nada que decir. */
export const avisoGeneralSchema = z.object({
  aviso: z.nullable(z.object({ id: z.string(), texto: z.string() })),
});

// --- POST /api/avisos/peleas/vistas y /descartadas ---
export const peleasVistasBody = z.object({ hasta: z.iso.datetime() });

// --- GET /api/avisos/competencia ---
export const avisoCompetenciaSchema = z.object({
  /** El dia que se cuenta, el de ayer: se devuelve tal cual al descartarlo. */
  dia: z.iso.date(),
  /**
   * Los mios que compitieron ayer, del mejor puesto al peor y al final los que no ganaron. Sin
   * los que se quedaron fuera por tener ya dos companeros en la tabla.
   */
  resultados: z.array(
    z.object({
      name: z.string(),
      slug: z.string(),
      appearance: appearanceSchema,
      tramo: z.enum(['bajo', 'alto']),
      puesto: z.nullable(positivo),
      ganadas: noNegativo,
      perdidas: noNegativo,
      /** Nulo en los dias de antes de los puntos. */
      puntos: z._default(z.nullable(noNegativo), null),
    }),
  ),
  /** Podios sin descartar que no salen arriba, del mas reciente al mas antiguo. */
  podios: z.array(
    z.object({
      dia: z.iso.date(),
      name: z.string(),
      slug: z.string(),
      puesto: positivo,
    }),
  ),
});

// --- POST /api/avisos/competencia/descartada ---
export const competenciaVistaBody = z.object({ dia: z.iso.date() });

// --- GET /api/brutes/:slug/opponents ---
/** Un rival de la arena: su ficha y lo que hace falta para decidir si conviene. */
export const rivalArenaSchema = z.extend(bruteProfileSchema, {
  /** Puesto en la tabla del dia. Nulo si es bot o no ha peleado hoy. */
  puestoHoy: z.nullable(positivo),
  /** Tu racha contra el: positiva si le vienes ganando, negativa si te gana. Nula sin historial. */
  rachaContigo: z.nullable(entero),
  /** Ya le ganaste hoy: ganarle otra vez no suma en la competencia. */
  vencidoHoy: z.boolean(),
  /** Nulo tambien si a ti ya no te suma: le ganaste hoy o no te quedan ataques que cuenten. */
  precio: z._default(z.nullable(precioSchema), null),
});
export const opponentsSchema = z.object({ opponents: z.array(rivalArenaSchema) });
/** Rivales por tanda en la arena, contando el hueco del gigante. */
export const ARENA_RIVALES = 6;
/** Tope de rivales ya vistos que se pueden excluir: unas veinte tandas. */
export const EXCLUIR_MAX = 120;
/**
 * `?solo=bots` y `?solo=gigantes`: las otras dos pestanas de la arena. Sin parametro,
 * gente de tu nivel, con bots de relleno.
 * `?excluir=a,b,c`: slugs ya vistos; pide otra tanda sin repetirlos.
 * `?buscar=texto`: por nombre, entre todos los que puede atacar; no mira `solo`.
 */
export const BUSCAR_MAX = 40;
const soloSchema = z.enum(['bots', 'gigantes']);
export type SoloRivales = z.infer<typeof soloSchema>;
const excluirSchema = z.pipe(
  z.pipe(
    z.optional(z.string()),
    z.transform((s) => (s === undefined ? [] : s.split(',').filter((x) => x !== ''))),
  ),
  z.array(z.string()).check(z.maxLength(EXCLUIR_MAX)),
);
export const opponentsQuery = z.object({
  solo: z.optional(soloSchema),
  excluir: excluirSchema,
  buscar: z.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(BUSCAR_MAX))),
});

// --- POST /api/brutes/:slug/fights ---
export const startFightBody = z.object({ opponentSlug: z.string().check(z.minLength(1)) });
export const startFightResponse = z.object({
  fightId: z.string(),
  won: z.boolean(),
  xpGained: noNegativo,
  /** Lo que, dentro de `xpGained`, se debe a que era la gratis contra el rival del dia. */
  xpExtra: z._default(noNegativo, 0),
  /** Lo que suma en la competencia de hoy: 0 si ya no le cuenta. */
  puntos: z._default(noNegativo, 0),
  /** El del rival al empezar, se gane o se pierda. */
  precio: z._default(z.nullable(precioSchema), null),
  leveledUp: z.boolean(),
  /** Los niveles de logros que quien ataca acaba de ganar con esta pelea. */
  logros: z._default(z.array(logroNuevoSchema), []),
});

// --- GET|POST /api/brutes/:slug/level-up ---
export const levelUpSchema = z.object({
  level: positivo,
  options: z.tuple([levelUpOptionSchema, levelUpOptionSchema]),
  /** A nivel 5, las dos armas entre las que elige ademas de la mejora; si no, vacio. */
  armas: z.array(z.string()).check(z.maxLength(2)),
  /** El arma que recibio por sorpresa al llegar a este nivel. Ya la lleva, sin sus puntos. */
  recibida: z.nullable(z.string()),
});
/** En vez de la mejora: antes tiene que elegir que manas se quedan. */
export const pendienteSchema = z.union([z.object({ dejarManas: z.literal(true) }), levelUpSchema]);
const indice = z.union([z.literal(0), z.literal(1)]);
export const levelUpBody = z.object({
  choiceIndex: indice,
  armaIndex: z.optional(indice),
  /** Lo que sube el arma recibida o elegida aparte de la mejora (niveles 3 y 5). */
  puntoArma: z.optional(statSchema),
  /** Lo que sube la mejora, si es un arma. */
  puntoMejora: z.optional(statSchema),
});
export type LevelUpBody = z.infer<typeof levelUpBody>;
export const levelUpResponse = z.object({ brute: bruteProfileSchema });

// --- POST /api/brutes/:slug/manas ---
/** Las manas que se quedan. Las demas se cambian por puntos. */
export const manasBody = z.object({
  quedan: z.array(z.string().check(z.maxLength(40))).check(z.maxLength(10)),
});
export const manasResponse = z.object({ brute: bruteProfileSchema });

// --- POST /api/brutes/:slug/puntos ---
const cuantos = z.int().check(z.gte(0), z.lte(100));
/** Cuantos de sus `puntosPorRepartir` van a cada una. Van todos de una vez. */
export const puntosBody = z.object({
  endurance: cuantos,
  strength: cuantos,
  agility: cuantos,
  speed: cuantos,
});
export type PuntosBody = z.infer<typeof puntosBody>;
export const puntosResponse = z.object({ brute: bruteProfileSchema });

// --- POST /api/brutes/:slug/appearance ---
/** El cambio de aspecto, que es uno solo: va entero, con el sexo. */
export const aspectoBody = z.extend(aparienciaElegidaSchema, {
  gender: z.enum(['male', 'female']),
});
export type AspectoBody = z.infer<typeof aspectoBody>;
export const aspectoResponse = z.object({ brute: bruteProfileSchema });

// --- GET /api/fights/:id ---
export const fightReplaySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  seed: entero,
  engineVersion: entero,
  winner: z.enum(['A', 'B']),
  snapshotA: bruteProfileSchema,
  snapshotB: bruteProfileSchema,
  /** Lo que valian las rachas justo antes de esta pelea. */
  rachas: z.object({
    antesA: entero,
    antesB: entero,
    matagigantesAntesA: entero,
    matagigantesAntesB: entero,
    rivalAntesAB: entero,
  }),
  botA: z.boolean(),
  botB: z.boolean(),
  log: z.array(fightEventSchema),
});

// --- GET /api/ranking ---
export const rankingSchema = z.object({
  brutes: z.array(
    z.object({
      rank: positivo,
      name: z.string(),
      slug: z.string(),
      level: positivo,
      wins: noNegativo,
      losses: noNegativo,
      /** Solo desde RACHA_VISIBLE victorias seguidas. */
      racha: z.nullable(positivo),
      appearance: appearanceSchema,
    }),
  ),
  total: noNegativo,
});

// --- GET /api/ranking/hoy ---
/** Todas las peleas de hoy, atacando y defendiendo. No da premios: eso es la competencia. */
const filaRankingHoySchema = z.object({
  rank: positivo,
  name: z.string(),
  slug: z.string(),
  level: positivo,
  wins: positivo,
  losses: noNegativo,
  appearance: appearanceSchema,
});
export const rankingHoySchema = z.object({
  brutes: z.array(filaRankingHoySchema),
  /** Los que han ganado alguna hoy. */
  total: noNegativo,
  /** El mejor de quien pregunta, este o no entre los de arriba. */
  mio: z.nullable(filaRankingHoySchema),
  cierraA: z.iso.datetime(),
});

// --- GET /api/ranking/buscados ---
/** A quien atacan mas hoy: manda cuantos rivales distintos, no cuantas veces. */
const filaBuscadoSchema = z.object({
  rank: positivo,
  name: z.string(),
  slug: z.string(),
  level: positivo,
  /** Rivales distintos que lo han atacado hoy. */
  rivales: positivo,
  /** Como le fue defendiendose. */
  wins: noNegativo,
  losses: noNegativo,
  appearance: appearanceSchema,
});
export const buscadosSchema = z.object({
  brutes: z.array(filaBuscadoSchema),
  total: noNegativo,
  mio: z.nullable(filaBuscadoSchema),
  cierraA: z.iso.datetime(),
});

// --- GET /api/ranking/defensas ---
/**
 * Quien lleva mas defensas ganadas seguidas, desde RACHA_VISIBLE y si lo atacaron en los ultimos
 * DIAS_SIN_PELEAR. No cierra.
 */
const filaDefensasSchema = z.object({
  rank: positivo,
  name: z.string(),
  slug: z.string(),
  level: positivo,
  defensas: positivo,
  appearance: appearanceSchema,
});
export const defensasSchema = z.object({
  brutes: z.array(filaDefensasSchema),
  total: noNegativo,
  mio: z.nullable(filaDefensasSchema),
});

// --- GET /api/ranking/temidos ---
/** Quien gana mayor parte de sus peleas, desde PELEAS_PARA_TEMIDO. No cierra. */
const filaTemidoSchema = z.object({
  rank: positivo,
  name: z.string(),
  slug: z.string(),
  level: positivo,
  wins: noNegativo,
  losses: noNegativo,
  appearance: appearanceSchema,
});
export const temidosSchema = z.object({
  brutes: z.array(filaTemidoSchema),
  total: noNegativo,
  mio: z.nullable(filaTemidoSchema),
});

// --- GET /api/ranking/altos ---
/** Los niveles mas altos con gente, de arriba abajo. Dentro de cada uno, primero el mas nuevo. */
const quienAltoSchema = z.object({
  name: z.string(),
  slug: z.string(),
  appearance: appearanceSchema,
});
export const altosSchema = z.object({
  peldanos: z.array(
    z.object({
      level: positivo,
      /** Cuantos hay en ese nivel, salgan o no en `brutes`. */
      total: positivo,
      /** `creado`: el dia en que se creo, AAAA-MM-DD. */
      brutes: z.array(z.extend(quienAltoSchema, { creado: z.iso.date() })),
    }),
  ),
  /** El mas alto de quien pregunta. `faltan`: niveles hasta el ultimo peldano; 0, ya esta. */
  mio: z.nullable(z.extend(quienAltoSchema, { level: positivo, faltan: noNegativo })),
});

// --- GET /api/brutes/:slug/recomendadas ---
/** `?excluir=a,b`: los que ya tienen su «Revancha» en la portada. La gratis sale igual. */
export const recomendadasQuery = z.object({ excluir: excluirSchema });
const recomendadaSchema = z.object({
  /** gratis: su rival del dia. revancha: el ultimo que le gano. puesto: va por encima hoy. */
  motivo: z.enum(['gratis', 'revancha', 'puesto']),
  rival: bruteProfileSchema,
  /** Su puesto en la tabla del dia, solo con el motivo `puesto`. Nulo si su precio es de ayer. */
  puesto: z.nullable(positivo),
  /** Como en la arena; lo puede llevar con cualquier motivo. */
  precio: z._default(z.nullable(precioSchema), null),
});
export const recomendadasSchema = z.object({
  recomendadas: z.array(recomendadaSchema).check(z.maxLength(3)),
  /** Los slugs de todos a los que ya vencio hoy: repetir no suma en la competencia. */
  vencidos: z.array(z.string()),
});

// --- GET /api/hoy ---
/** Un peleon en la tabla del dia: victorias y derrotas solo de hoy. */
const filaHoySchema = z.object({
  rank: positivo,
  name: z.string(),
  slug: z.string(),
  level: positivo,
  wins: noNegativo,
  losses: noNegativo,
  appearance: appearanceSchema,
});

const ladoDestacadaSchema = z.object({
  name: z.string(),
  slug: z.string(),
  level: positivo,
});

export const destacadaSchema = z.object({
  id: z.string(),
  /** batacazo: gano el de menos nivel contra un gigante. racha: corto una racha visible. */
  tipo: z.enum(['batacazo', 'racha']),
  ganador: ladoDestacadaSchema,
  perdedor: ladoDestacadaSchema,
  /** La racha que se corto, solo en las de tipo racha. */
  racha: z.nullable(positivo),
});

export const hoySchema = z.object({
  /** Los que mas han ganado hoy, solo con alguna victoria. */
  ranking: z.array(filaHoySchema),
  /** Peleones de jugadores (no bots) que han peleado hoy. */
  participantes: noNegativo,
  /** Los peleones de quien pregunta que han peleado hoy, con su puesto. */
  mios: z.array(filaHoySchema),
  destacadas: z.array(destacadaSchema),
  /** El dia entero en numeros; los peleones van en `participantes`. */
  cifras: z.object({
    peleas: noNegativo,
    batacazos: noNegativo,
    rachasCortadas: noNegativo,
  }),
  /** Cuando se cierra el dia (y vuelven las peleas). */
  cierraA: z.iso.datetime(),
});

// --- GET /api/rankings: las tablas del dia, una por tramo de nivel ---
export const filaTramoSchema = z.object({
  /** Nulo: sin victorias hoy, o ya salen por delante los que caben de su dueno. */
  rank: z.nullable(positivo),
  name: z.string(),
  slug: z.string(),
  level: positivo,
  /** Solo atacando, y lo que cuenta para la tabla. */
  wins: noNegativo,
  losses: noNegativo,
  puntos: z._default(noNegativo, 0),
  /** Le gano hoy al que iba primero. */
  bajoAlPrimero: z._default(z.boolean(), false),
  appearance: appearanceSchema,
  cinta: z._default(z.nullable(cintaSchema), null),
});

const tramoIdSchema = z.enum(['bajo', 'alto']);

export const rankingsSchema = z.object({
  tramos: z.array(
    z.object({
      id: tramoIdSchema,
      desde: positivo,
      hasta: z.nullable(positivo),
      /** Los que han atacado hoy, tengan puesto o no. */
      participantes: noNegativo,
      filas: z.array(filaTramoSchema),
      /** El primero de ayer. Nulo si no hubo, o si ya no existe. */
      ganoAyer: z._default(
        z.nullable(z.object({ name: z.string(), slug: z.string(), appearance: appearanceSchema })),
        null,
      ),
    }),
  ),
  /** Todos los peleones de quien pregunta, tambien los que no han peleado. */
  mios: z.array(
    z.extend(filaTramoSchema, {
      tramo: tramoIdSchema,
      /** Puntos que faltan para el podio; 0 dentro, nulo si hoy ya no llega. */
      faltan: z.nullable(noNegativo),
      /** Ataques que aun le cuentan para la tabla. */
      quedan: noNegativo,
      /** Uno de ellos es la gratis, contra su rival del dia. */
      gratis: z.boolean(),
    }),
  ),
  /** Cuando se cierra el dia. */
  cierraA: z.iso.datetime(),
});

// --- POST /api/reports (PLAN.md §11) ---
export const reportBody = z.object({
  slug: z.string().check(z.minLength(1)),
  reason: z.string().check(z.trim(), z.minLength(3), z.maxLength(500)),
});

// --- POST /api/feedback: reportes de la beta ---
export const feedbackBody = z.object({
  message: z
    .string()
    .check(
      z.trim(),
      z.minLength(5, 'Cuéntanos un poco más qué ha pasado'),
      z.maxLength(2000, 'El texto es demasiado largo: máximo 2000 caracteres'),
    ),
  /** La ruta donde estaba el jugador al reportar, para reproducirlo. */
  /**
   * Ruta de la web donde se pulso, nunca una URL entera: el aviso de ntfy la
   * convierte en enlace, y una URL de fuera seria un enlace de phishing.
   */
  page: z
    .string()
    .check(z.maxLength(300), z.regex(/^\/(?![/\\])/, 'La página debe ser una ruta de la web')),
  /** "390x844": la mitad de los fallos de maqueta son de un ancho concreto. */
  viewport: z.optional(z.string().check(z.maxLength(20))),
  /** Opcional: un correo o usuario para responderle. */
  contact: z.optional(
    z.string().check(z.trim(), z.maxLength(200, 'El contacto es demasiado largo')),
  ),
});

export const okResponse = z.object({ ok: z.literal(true) });
/**
 * Como fue ver una pelea en ese equipo. Nada que diga quien ni que pelea: la pagina legal lo
 * promete, y por eso no se aceptan campos de mas.
 */
export const medidaPeleaBody = z.strictObject({
  /** Si abrio la pelea desde un enlace o venia de otra pagina. */
  entrada: z.enum(['enlace', 'dentro']),
  modo: z.enum(['1v1', '2v2']),
  /** Hasta que se pudo ver. */
  listaMs: z.int().check(z.gte(0), z.lte(300_000)),
  fps: z.int().check(z.gte(0), z.lte(500)),
  /** Fotogramas de mas de 50 ms. */
  tirones: z.int().check(z.gte(0), z.lte(100_000)),
  /** Lo que estuvo andando. */
  segundos: z.int().check(z.gte(0), z.lte(3600)),
  /** Lo que bajo la resolucion el vigia de ritmo; 1, nada. */
  rebaja: z.number().check(z.gte(0), z.lte(1)),
  densidad: z.number().check(z.gte(0.1), z.lte(10)),
  ancho: z.int().check(z.gte(0), z.lte(20_000)),
});
export type MedidaPelea = z.infer<typeof medidaPeleaBody>;

export type FeedbackBody = z.input<typeof feedbackBody>;

export type DetalleRachas = z.infer<typeof detalleRachasSchema>;
export type BruteProfile = z.infer<typeof bruteProfileSchema>;
export type FightList = z.infer<typeof fightListSchema>;
export type RivalArena = z.infer<typeof rivalArenaSchema>;
export type FightReplay = z.infer<typeof fightReplaySchema>;
export type Me = z.infer<typeof meSchema>;
export type AvisoGeneral = z.infer<typeof avisoGeneralSchema>;
export type AvisoPeleas = z.infer<typeof avisoPeleasSchema>;
export type AvisoCompetencia = z.infer<typeof avisoCompetenciaSchema>;
export type PeleaRecibida = z.infer<typeof peleaRecibidaSchema>;
export type Hoy = z.infer<typeof hoySchema>;
export type Ranking = z.infer<typeof rankingSchema>;
export type RankingHoy = z.infer<typeof rankingHoySchema>;
export type Buscados = z.infer<typeof buscadosSchema>;
export type Defensas = z.infer<typeof defensasSchema>;
export type Temidos = z.infer<typeof temidosSchema>;
export type Altos = z.infer<typeof altosSchema>;
export type Rankings = z.infer<typeof rankingsSchema>;
export type Precio = z.infer<typeof precioSchema>;
export type FilaTramo = z.infer<typeof filaTramoSchema>;
export type Recomendada = z.infer<typeof recomendadaSchema>;
export type Recomendadas = z.infer<typeof recomendadasSchema>;
export type Destacada = z.infer<typeof destacadaSchema>;
