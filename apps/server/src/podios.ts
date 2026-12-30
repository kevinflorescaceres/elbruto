/**
 * Lo que queda de cada competencia: su podio, y la cinta que se lleva al dia siguiente.
 * El dia se cierra en la primera visita tras la medianoche, sin tarea programada.
 */
import { cintaDePuesto, PODIO, TRAMOS, type Cinta, type TramoId } from '@camorra/engine';
import type { BruteProfile } from '@camorra/shared';
import {
  ayerDeJuego,
  diaSiguiente,
  limitesDelDia,
  prisma,
  rowToProfile,
  type BruteRowConExtras,
} from './db.js';
import { apuntarLogros, registrarLogros, type Avance } from './logros.js';
import { tablasEntre } from './tablas.js';

export interface PuestoDeAyer {
  tramo: TramoId;
  puesto: number;
  bruteId: string;
}

/**
 * ponytail: una pelea que empieza antes de medianoche y se guarda despues de cerrar se
 * queda fuera del podio. Son milisegundos; si pasa, esperar un poco antes de cerrar.
 */
async function cerrarDia(dia: string): Promise<void> {
  const nuevos = await prisma.$transaction(async (tx) => {
    // La fila es el cerrojo: quien llega a la vez espera aqui y luego ve que ya esta.
    const { count } = await tx.diaCerrado.createMany({ data: [{ dia }], skipDuplicates: true });
    if (count === 0) return [];
    const { desde, hasta } = limitesDelDia(dia);
    const tablas = await tablasEntre(desde, hasta, tx);
    const podios = TRAMOS.flatMap(({ id: tramo }) =>
      tablas[tramo].flatMap(({ peleon, rank }) =>
        rank === null || rank > PODIO ? [] : [{ dia, tramo, puesto: rank, bruteId: peleon }],
      ),
    );
    await tx.podio.createMany({ data: podios });
    await tx.resultado.createMany({
      data: TRAMOS.flatMap(({ id: tramo }) =>
        tablas[tramo].map(({ peleon, rank, wins, losses, puntos }) => ({
          dia,
          tramo,
          bruteId: peleon,
          puesto: rank,
          ganadas: wins,
          perdidas: losses,
          puntos,
        })),
      ),
    });
    const peleones = await tx.brute.findMany({
      where: { id: { in: podios.map((p) => p.bruteId) } },
      select: { id: true, keeperId: true },
    });
    const dueno = new Map(peleones.map((b) => [b.id, b.keeperId]));
    return apuntarLogros(
      tx,
      podios.flatMap(({ bruteId, puesto }): Avance[] => {
        const keeperId = dueno.get(bruteId) ?? null;
        if (keeperId === null) return [];
        const podio: Avance = { keeperId, logro: 'podios', valor: 1, dia };
        return puesto === 1 ? [podio, { ...podio, logro: 'primero' }] : [podio];
      }),
    );
  });
  registrarLogros(nuevos);
}

/** Cierra los dias que falten hasta ayer, aunque nadie entrara en varios. */
export async function cerrarDias(now: Date = new Date()): Promise<void> {
  const ayer = ayerDeJuego(now);
  const ultimo = await prisma.diaCerrado.findFirst({ orderBy: { dia: 'desc' } });
  if (ultimo === null) {
    // La primera vez: los dias de antes no tenian premio, no se inventan sus podios.
    await prisma.diaCerrado.createMany({ data: [{ dia: ayer }], skipDuplicates: true });
    return;
  }
  for (let dia = diaSiguiente(ultimo.dia); dia <= ayer; dia = diaSiguiente(dia)) {
    await cerrarDia(dia);
  }
}

interface PodioLeido {
  ayer: string;
  podio: Promise<PuestoDeAyer[]>;
}

/** El podio de ayer, ya leido. Un dia cerrado no cambia: vale hasta la medianoche siguiente. */
let guardado: PodioLeido | null = null;

/** Solo para los tests, que vacian la base entre uno y otro. */
export function olvidarPodio(): void {
  guardado = null;
}

/**
 * Se pide en cada ficha, arena y tabla, asi que solo la primera vez del dia va a la base.
 * Si despues se borra un peleon, su id se queda aqui, pero ya no casa con nadie.
 */
export function podioDeAyer(now: Date = new Date()): Promise<PuestoDeAyer[]> {
  const ayer = ayerDeJuego(now);
  if (guardado?.ayer !== ayer) {
    const nuevo: PodioLeido = {
      ayer,
      podio: leerPodio(now).catch((error: unknown) => {
        // Sin cintas se juega igual: un fallo aqui no tumba la ficha ni la arena. No se
        // guarda, y la siguiente visita lo intenta otra vez.
        console.error('No se ha podido leer el podio de ayer', error);
        if (guardado === nuevo) guardado = null;
        return [];
      }),
    };
    guardado = nuevo;
  }
  return guardado.podio;
}

async function leerPodio(now: Date): Promise<PuestoDeAyer[]> {
  await cerrarDias(now);
  const filas = await prisma.podio.findMany({
    where: { dia: ayerDeJuego(now) },
    orderBy: [{ tramo: 'asc' }, { puesto: 'asc' }],
  });
  return filas.map(({ tramo, puesto, bruteId }) => ({ tramo: tramo as TramoId, puesto, bruteId }));
}

/** Quien lleva cinta hoy, por id: los del podio de ayer. */
export async function cintasDeAyer(now: Date = new Date()): Promise<Map<string, Cinta>> {
  return cintasDe(await podioDeAyer(now));
}

/** La ficha de uno propio: con su cinta, que da una pelea mas ese dia. */
export async function perfilMio(row: BruteRowConExtras): Promise<BruteProfile> {
  return rowToProfile(row, { cinta: (await cintasDeAyer()).get(row.id) });
}

export function cintasDe(podio: readonly PuestoDeAyer[]): Map<string, Cinta> {
  return new Map(
    podio.flatMap(({ bruteId, puesto }) => {
      const cinta = cintaDePuesto(puesto);
      return cinta === null ? [] : [[bruteId, cinta] as const];
    }),
  );
}

/** Cuantas veces ha quedado en cada puesto del podio. */
export async function podiosDe(bruteId: string): Promise<Record<Cinta, number>> {
  const veces = { oro: 0, plata: 0, bronce: 0 };
  const grupos = await prisma.podio.groupBy({ by: ['puesto'], where: { bruteId }, _count: true });
  for (const { puesto, _count } of grupos) {
    const cinta = cintaDePuesto(puesto);
    if (cinta !== null) veces[cinta] = _count;
  }
  return veces;
}

/** Cuantas veces le gano, atacando, al que iba primero. */
export const vecesPrimeroDe = (bruteId: string): Promise<number> =>
  prisma.fight.count({ where: { bruteAId: bruteId, winnerId: bruteId, precio: 'primero' } });
