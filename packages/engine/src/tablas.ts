// Las tablas del dia: una por tramo de nivel, solo con lo que cada uno hace atacando.
// Lo que le hacen otros no mueve a nadie, ni para arriba ni para abajo.
import { xpExtraRivalDelDia, xpPorPelea } from './brute.js';
import { NIVELES_ARRIBA } from './emparejamiento.js';

export type TramoId = 'bajo' | 'alto';

export interface Tramo {
  id: TramoId;
  desde: number;
  /** Nulo: sin techo. */
  hasta: number | null;
}

/**
 * El corte se mide, no se deduce: con el del 2026-12-22 quedan unos veinte atacantes al dia
 * en cada tabla. Los peleones siguen subiendo, asi que habra que moverlo.
 */
export const TRAMOS: readonly [Tramo, Tramo] = [
  { id: 'bajo', desde: 1, hasta: 8 },
  { id: 'alto', desde: 9, hasta: null },
];

/** Los ataques normales que cuentan, como los que tiene cualquiera: los de reclutas, no. */
export const ATAQUES_DE_TABLA = 6;
/** Los peleones de una misma persona que pueden tener puesto en una tabla. */
export const PELEONES_POR_PERSONA = 2;
export const PODIO = 3;
/** Con menos peleas, un porcentaje de victorias no dice nada: con dos ganadas ya es del 100 %. */
export const PELEAS_PARA_TEMIDO = 50;
/** Sin pelear en estos dias se sale de las tablas donde quedarse quieto conserva el puesto. */
export const DIAS_SIN_PELEAR = 7;
/** Los niveles con gente que salen en la escalera de los mas altos. */
export const PELDANOS = 5;

/** Por que vale mas ganarle a alguien: va primero hoy, va en el podio o quedo en el de ayer. */
export type Precio = 'primero' | 'podio' | 'ayer';
/** Lo que suma en la tabla ganarle a alguien con precio. No es experiencia. */
export const PUNTOS_PRECIO = 2;

const CINTAS = ['oro', 'plata', 'bronce'] as const;
/** El premio del podio: se lleva todo el dia siguiente y no da ninguna ventaja. */
export type Cinta = (typeof CINTAS)[number];

export function cintaDePuesto(puesto: number): Cinta | null {
  return CINTAS[puesto - 1] ?? null;
}

/** Las peleas de mas que da la cinta ese dia. Pasan de `ATAQUES_DE_TABLA`: no suman puntos. */
export const PELEAS_DEL_PODIO = 1;

/** El primero lleva la Defensora mientras lleva la cinta de oro, y solo cuando lo atacan. */
export const llevaArmaDeCampeon = (cinta: Cinta | null | undefined): boolean => cinta === 'oro';

export function tramoDeNivel(nivel: number): TramoId {
  return nivel < TRAMOS[1].desde ? 'bajo' : 'alto';
}

export interface AtaqueDelDia {
  peleon: string;
  /** Nulo: sin guardian. */
  dueno: string | null;
  rival: string;
  /** Los dos niveles, los de la pelea. */
  nivel: number;
  nivelRival: number;
  /** El que tiene ahora: decide su tabla, y al subir puede no ser el de la pelea. */
  nivelActual: number;
  gano: boolean;
  /** La pelea gratis contra su rival del dia. */
  gratis: boolean;
  /** El que tenia el rival al empezar la pelea, se gane o se pierda. */
  precio: Precio | null;
}

export interface FilaTabla {
  peleon: string;
  dueno: string | null;
  /** Nulo: sin victorias, o con el cupo de su dueno ya lleno por delante. */
  rank: number | null;
  wins: number;
  losses: number;
  puntos: number;
  /** Le gano al que iba primero, en un ataque que cuenta. */
  bajoAlPrimero: boolean;
  /** Ataques que aun le cuentan hoy, con la gratis si no la ha usado. */
  quedan: number;
  /** Uno de los que quedan es la gratis. */
  gratis: boolean;
  /** Los rivales cuya victoria ya le sumo hoy: ganarles otra vez no le suma. */
  vencidos: readonly string[];
}

interface Cuenta extends Omit<FilaTabla, 'vencidos'> {
  tramo: TramoId;
  vencidos: Set<string>;
  normales: number;
  gratisUsada: boolean;
  /** Posicion en el dia de su ultimo ataque que suma. */
  llego: number;
}

function comparar(a: Cuenta, b: Cuenta): number {
  return (
    b.puntos - a.puntos ||
    b.wins - a.wins ||
    a.losses - b.losses ||
    a.llego - b.llego ||
    (a.peleon < b.peleon ? -1 : 1)
  );
}

/** Los de un ataque que cuenta: su experiencia y, si gana, el precio del rival. */
function puntosDelAtaque({ nivel, nivelRival, gano, gratis, precio }: AtaqueDelDia): number {
  return (
    xpPorPelea(nivel, nivelRival, gano) +
    xpExtraRivalDelDia(gano, gratis) +
    (gano && precio !== null ? PUNTOS_PRECIO : 0)
  );
}

/** Los que tienen puesto, delante y en orden; los demas, detras. */
function clasificar(cuentas: Cuenta[]): FilaTabla[] {
  const conPuesto: FilaTabla[] = [];
  const sinPuesto: FilaTabla[] = [];
  const porDueno = new Map<string, number>();
  for (const c of cuentas.sort(comparar)) {
    const { peleon, dueno, wins, losses, puntos, bajoAlPrimero, normales, gratisUsada } = c;
    const suyos = dueno === null ? 0 : (porDueno.get(dueno) ?? 0);
    const entra = wins > 0 && suyos < PELEONES_POR_PERSONA;
    if (entra && dueno !== null) porDueno.set(dueno, suyos + 1);
    (entra ? conPuesto : sinPuesto).push({
      peleon,
      dueno,
      rank: entra ? conPuesto.length + 1 : null,
      wins,
      losses,
      puntos,
      bajoAlPrimero,
      quedan: ATAQUES_DE_TABLA - normales + (gratisUsada ? 0 : 1),
      gratis: !gratisUsada,
      vencidos: [...c.vencidos],
    });
  }
  return [...conPuesto, ...sinPuesto];
}

/**
 * Las tablas con los ataques del dia, del mas antiguo al mas reciente. Cada uno va en la de
 * su nivel actual: si sube a la otra, se lleva las victorias y los ataques que ya gasto.
 */
export function tablasDelDia(ataques: readonly AtaqueDelDia[]): Record<TramoId, FilaTabla[]> {
  const cuentas = new Map<string, Cuenta>();
  ataques.forEach((a, i) => {
    let c = cuentas.get(a.peleon);
    if (c === undefined) {
      c = {
        peleon: a.peleon,
        dueno: a.dueno,
        tramo: tramoDeNivel(a.nivelActual),
        rank: null,
        wins: 0,
        losses: 0,
        puntos: 0,
        bajoAlPrimero: false,
        quedan: 0,
        gratis: true,
        vencidos: new Set(),
        normales: 0,
        gratisUsada: false,
        llego: 0,
      };
      cuentas.set(a.peleon, c);
    }
    if (a.gratis) c.gratisUsada = true;
    else if (c.normales >= ATAQUES_DE_TABLA) return;
    else c.normales += 1;

    // Si no, bastaria con repetir seis veces al rival mas facil. Gasta cupo igual.
    if (c.vencidos.has(a.rival)) return;
    c.puntos += puntosDelAtaque(a);
    c.llego = i;
    if (!a.gano) {
      c.losses += 1;
      return;
    }
    c.vencidos.add(a.rival);
    c.wins += 1;
    if (a.precio === 'primero') c.bajoAlPrimero = true;
  });
  const de = (tramo: TramoId) => clasificar([...cuentas.values()].filter((c) => c.tramo === tramo));
  return { bajo: de('bajo'), alto: de('alto') };
}

/** Lo que le suma a su peleon un ataque puesto al final del dia. */
export function puntosDe(ataques: readonly AtaqueDelDia[], nuevo: AtaqueDelDia): number {
  // Los de los demas no cambian sus puntos.
  const suyos = ataques.filter((a) => a.peleon === nuevo.peleon);
  const puntos = (lista: readonly AtaqueDelDia[]) => {
    const { bajo, alto } = tablasDelDia(lista);
    return [...bajo, ...alto][0]?.puntos ?? 0;
  };
  return puntos([...suyos, nuevo]) - puntos(suyos);
}

/**
 * Los rivales a los que a este peleon le vale mas ganar ahora, del mas al menos valioso. El
 * podio de hoy vale con tres con puesto: antes, el primero seria quien gano la primera pelea.
 * `gratis`: su rival del dia, si aun no ha usado la pelea gratis.
 */
export function preciosPara(
  ataques: readonly AtaqueDelDia[],
  podioAyer: ReadonlySet<string>,
  { peleon, gratis }: { peleon: string; gratis: string | null },
): Map<string, Precio> {
  const podios = Object.values(tablasDelDia(ataques))
    .map((tabla) => tabla.filter((f) => f.rank !== null && f.rank <= PODIO))
    .filter((podio) => podio.length === PODIO);
  const precios = new Map<string, Precio>();
  for (const podio of podios) if (podio[0]) precios.set(podio[0].peleon, 'primero');
  for (const { peleon: id } of podios.flat()) if (!precios.has(id)) precios.set(id, 'podio');
  for (const id of podioAyer) if (!precios.has(id)) precios.set(id, 'ayer');

  const suyos = ataques.filter((a) => a.peleon === peleon);
  for (const [rival, precio] of precios) {
    // Si ganarle no le suma nada, ya le gano hoy o no le quedan ataques que cuenten.
    const victoria: AtaqueDelDia = {
      peleon,
      dueno: null,
      rival,
      nivelActual: 1,
      nivel: 1,
      nivelRival: 1,
      gano: true,
      gratis: rival === gratis,
      precio,
    };
    if (rival === peleon || puntosDe(suyos, victoria) === 0) precios.delete(rival);
  }
  return precios;
}

/** El de un rival concreto. `gratis`: esta pelea es la gratis. */
export function precioDe(
  ataques: readonly AtaqueDelDia[],
  podioAyer: ReadonlySet<string>,
  { peleon, rival, gratis }: { peleon: string; rival: string; gratis: boolean },
): Precio | null {
  const precios = preciosPara(ataques, podioAyer, { peleon, gratis: gratis ? rival : null });
  return precios.get(rival) ?? null;
}

/** Lo mas que puede sumar un ataque: ganarle a un gigante con precio. */
const MAXIMO_POR_ATAQUE = xpPorPelea(1, 1 + NIVELES_ARRIBA, true) + PUNTOS_PRECIO;

/**
 * Cuantos puntos mas le hacen falta para el podio: 0 si ya esta. Siempre uno mas que el
 * tercero, sin prometer desempates, y al menos uno: sin victorias no hay puesto aunque sobren.
 * Nulo si no le alcanzan los ataques que le cuentan, o si por delante ya van los que caben de
 * su dueno. Quien no ha atacado no sale en la tabla.
 */
export function faltanParaPodio(
  tabla: readonly FilaTabla[],
  peleon: string,
  dueno: string | null,
): number | null {
  const mio = tabla.find((f) => f.peleon === peleon);
  const rank = mio?.rank ?? Infinity;
  if (rank <= PODIO) return 0;
  const delante = tabla.filter((f) => f.rank !== null && f.rank < rank);
  const puntos = mio?.puntos ?? 0;
  // Sin victorias va detras de todos, pero solo le tapan los suyos con mas puntos: a los demas
  // los adelanta con ganar una.
  const suyos = delante.filter(
    (f) => dueno !== null && f.dueno === dueno && (mio?.wins !== 0 || f.puntos > puntos),
  );
  if (suyos.length >= PELEONES_POR_PERSONA) return null;
  const tercero = delante[PODIO - 1];
  const faltan = tercero === undefined ? 1 : Math.max(1, tercero.puntos - puntos + 1);
  return faltan <= ataquesQueQuedan(tabla, peleon).quedan * MAXIMO_POR_ATAQUE ? faltan : null;
}

/** A quienes ya vencio hoy ese peleon, este en la tabla que este. */
export function vencidosDelDia(
  tablas: Record<TramoId, readonly FilaTabla[]>,
  peleon: string,
): ReadonlySet<string> {
  const fila = [...tablas.bajo, ...tablas.alto].find((f) => f.peleon === peleon);
  return new Set(fila?.vencidos);
}

/** Ataques que aun le cuentan hoy. Quien no sale en la tabla los tiene todos, con la gratis. */
export function ataquesQueQuedan(
  tabla: readonly FilaTabla[],
  peleon: string,
): Pick<FilaTabla, 'quedan' | 'gratis'> {
  const { quedan, gratis } = tabla.find((f) => f.peleon === peleon) ?? {
    quedan: ATAQUES_DE_TABLA + 1,
    gratis: true,
  };
  return { quedan, gratis };
}
