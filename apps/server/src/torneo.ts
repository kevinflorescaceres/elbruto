/**
 * El torneo diario. Se resuelve entero en la primera visita tras la medianoche y se va
 * ensenando por rondas: nada con `visibleDesde` futuro sale de este archivo.
 */
import { randomInt } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  ENGINE_VERSION,
  jugarTorneo,
  rondasDe,
  TORNEO_HORA_FINAL,
  TORNEO_MINIMO,
  TORNEO_POR_PERSONA,
  type Brute,
} from '@camorra/engine';
import type { Torneo, TorneoCruce, TorneoLuchador } from '@camorra/shared';
import { asJson, diaSiguiente, gameDay, limitesDelDia, prisma, toEngineBrute } from './db.js';

const HORA_MS = 60 * 60 * 1000;

/** Cuando se ve la ronda. La noche en que el reloj se atrasa puede correrse una hora. */
export const inicioDeRonda = (dia: string, ronda: number, rondas: number): Date =>
  new Date(
    limitesDelDia(dia).hasta.getTime() - (24 - TORNEO_HORA_FINAL + rondas - ronda) * HORA_MS,
  );

/** El dia al que se inscribe la gente en ese momento. */
export const diaDeInscripcion = (ahora: Date): string => diaSiguiente(gameDay(ahora));

// --- Resolver ---

/**
 * Inscribir y quitar lo toman compartido, y cerrar el dia, en exclusiva: una inscripcion
 * que llega justo a medianoche entra en el cierre o ve que ya esta cerrado.
 */
export const bloquearInscripciones = (tx: Prisma.TransactionClient) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext('torneo'))`;
const bloquearCierre = (tx: Prisma.TransactionClient) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('torneo'))`;

const inscripcionesDe = (dia: string, db: Prisma.TransactionClient = prisma) =>
  db.torneoInscripcion.findMany({
    where: { dia },
    include: { brute: true },
    orderBy: [{ createdAt: 'asc' }, { bruteId: 'asc' }],
  });
type Inscripcion = Awaited<ReturnType<typeof inscripcionesDe>>[number];

/** Sin guardian (se borro su cuenta), cada peleon responde por si mismo. */
const duenoDe = ({ brute }: Inscripcion): string => brute.keeperId ?? brute.id;

/**
 * Los primeros de cada persona, hasta el tope, contando los que ya tenga en `previas`.
 * Al inscribir ya se mira, pero dos guardianes con dos cada uno pueden juntarse despues.
 */
function conTope(
  inscripciones: readonly Inscripcion[],
  previas: readonly Inscripcion[] = [],
): Inscripcion[] {
  const cuantos = new Map<string, number>();
  const cabe = (i: Inscripcion): boolean => {
    const n = (cuantos.get(duenoDe(i)) ?? 0) + 1;
    cuantos.set(duenoDe(i), n);
    return n <= TORNEO_POR_PERSONA;
  };
  previas.forEach(cabe);
  return inscripciones.filter(cabe);
}

/** El dia mas antiguo por cerrar, hasta `hoy`. */
async function diaPendiente(hoy: string): Promise<string | null> {
  const [fila] = await prisma.$queryRaw<{ dia: string | null }[]>`
    SELECT min(i."dia") AS dia FROM "TorneoInscripcion" i
    WHERE i."dia" <= ${hoy}
      AND NOT EXISTS (SELECT 1 FROM "Torneo" t WHERE t."dia" = i."dia")`;
  return fila?.dia ?? null;
}

/** Sin gente para jugar: las inscripciones, ya borradas de `dia`, pasan al siguiente. */
async function pasarAlSiguiente(
  tx: Prisma.TransactionClient,
  dia: string,
  inscritas: readonly Inscripcion[],
): Promise<void> {
  const siguiente = diaSiguiente(dia);
  const previas = await inscripcionesDe(siguiente, tx);
  const yaEstan = new Set(previas.map((i) => i.bruteId));
  const nuevas = conTope(
    inscritas.filter((i) => !yaEstan.has(i.bruteId)),
    previas,
  );
  await tx.torneoInscripcion.createMany({
    data: nuevas.map(({ bruteId, createdAt }) => ({ dia: siguiente, bruteId, createdAt })),
  });
}

async function cerrarTorneo(dia: string): Promise<void> {
  const inscritas = await inscripcionesDe(dia);
  const entran = conTope(inscritas);
  const rondas = rondasDe(entran.length);
  const alAzar = () => randomInt(0, 2 ** 31 - 1);
  const seed = alAzar();
  // Fuera de la transaccion: simular es lo lento, y dentro tendria a todos esperando.
  // Cada pelea con su semilla: ni el sorteo ni una pelea ya vista dicen nada de las que faltan.
  const peleas = jugarTorneo(
    entran.map((i) => ({ id: i.bruteId, dueno: duenoDe(i), brute: toEngineBrute(i.brute) })),
    seed,
    alAzar,
  );

  await prisma.$transaction(async (tx) => {
    await bloquearCierre(tx);
    // Alguien entro, salio o se borro mientras se simulaba: no se guarda y se repite.
    const ahora = await tx.torneoInscripcion.findMany({ where: { dia } });
    const siguen = new Set(ahora.map((i) => i.bruteId));
    if (siguen.size !== inscritas.length || inscritas.some((i) => !siguen.has(i.bruteId))) return;

    const { count } = await tx.torneo.createMany({
      data: [{ dia, seed, rondas }],
      skipDuplicates: true,
    });
    if (count === 0) return;
    // Ya no hacen falta, y asi buscar dias pendientes no recorre todo el historial.
    await tx.torneoInscripcion.deleteMany({ where: { dia } });
    if (rondas === 0) {
      await pasarAlSiguiente(tx, dia, inscritas);
      return;
    }
    await tx.torneoPelea.createMany({
      data: peleas.map(({ ronda, puesto, a, b, gana, seed: semilla, result }) => ({
        dia,
        ronda,
        puesto,
        esFinal: ronda === rondas,
        bruteAId: a.id,
        bruteBId: b?.id ?? null,
        snapshotA: asJson(a.brute),
        ...(b === null ? {} : { snapshotB: asJson(b.brute) }),
        gana,
        seed: semilla,
        engineVersion: result?.engineVersion ?? ENGINE_VERSION,
        ...(result === null ? {} : { log: asJson(result.log) }),
        visibleDesde: inicioDeRonda(dia, ronda, rondas),
      })),
    });
  });
}

/** Resuelve los dias que falten hasta hoy, aunque nadie entrara en varios. */
export async function cerrarTorneos(ahora: Date = new Date()): Promise<void> {
  const hoy = gameDay(ahora);
  // Acaba siempre: cada vuelta cierra un dia, y lo que la hace repetir solo pasa antes de cerrarlo.
  for (let dia = await diaPendiente(hoy); dia !== null; dia = await diaPendiente(hoy)) {
    await cerrarTorneo(dia);
  }
}

// --- Leer ---

const nombres = { select: { name: true, slug: true } } as const;

/** La copia de medianoche, con el nombre de ahora: uno renombrado no puede seguir saliendo. */
export function copiaConNombre(
  snapshot: Prisma.JsonValue,
  actual: { name: string; slug: string } | null,
): Brute {
  return { ...toEngineBrute(snapshot as never), ...actual };
}

const luchador = ({ name, slug, level, appearance }: Brute): TorneoLuchador => ({
  name,
  slug,
  level,
  appearance,
});

/** El cuadro tal como se ve en `ahora`. */
async function cuadroDe(dia: string, ahora: Date): Promise<Torneo['hoy']> {
  const torneo = await prisma.torneo.findUnique({ where: { dia } });
  if (torneo === null || torneo.rondas === 0) return null;
  const peleas = await prisma.torneoPelea.findMany({
    where: { dia },
    select: {
      id: true,
      ronda: true,
      puesto: true,
      visibleDesde: true,
      gana: true,
      snapshotA: true,
      snapshotB: true,
      bruteA: nombres,
      bruteB: nombres,
    },
    orderBy: [{ ronda: 'asc' }, { puesto: 'asc' }],
  });
  type Fila = (typeof peleas)[number];
  const enSuSitio = new Map(peleas.map((p) => [`${p.ronda}-${p.puesto}`, p]));
  const ladoA = (p: Fila) => luchador(copiaConNombre(p.snapshotA, p.bruteA));
  const ladoB = (p: Fila) =>
    p.snapshotB === null ? null : luchador(copiaConNombre(p.snapshotB, p.bruteB));
  /**
   * Quien sale de ese cruce, si ya se sabe: un pase directo, desde medianoche; una pelea, a su
   * hora. Se lee del cruce de origen y no de la ronda siguiente, que aun no puede ensenarse.
   */
  const pasaDe = (ronda: number, puesto: number): TorneoLuchador | null => {
    const origen = enSuSitio.get(`${ronda}-${puesto}`);
    if (origen === undefined) return null;
    if (origen.snapshotB === null) return ladoA(origen);
    if (origen.visibleDesde > ahora) return null;
    return origen.gana === 'B' ? ladoB(origen) : ladoA(origen);
  };

  const cruces = peleas.map((p): TorneoCruce => {
    const { ronda, puesto } = p;
    const vacio = { ronda, puesto, empieza: p.visibleDesde.toISOString(), id: null, gana: null };
    if (ronda === 1 && p.snapshotB === null)
      return { ...vacio, directo: true, a: ladoA(p), b: null, gana: 'A' };
    const a = ronda === 1 ? ladoA(p) : pasaDe(ronda - 1, puesto * 2);
    const b = ronda === 1 ? ladoB(p) : pasaDe(ronda - 1, puesto * 2 + 1);
    const cruce = { ...vacio, directo: false, a, b };
    if (p.visibleDesde > ahora) return cruce;
    return { ...cruce, id: p.id, gana: p.gana === 'B' ? 'B' : 'A' };
  });
  const proxima = peleas.find((p) => p.visibleDesde > ahora);
  return {
    dia,
    rondas: torneo.rondas,
    cruces,
    proximaRonda: proxima?.visibleDesde.toISOString() ?? null,
  };
}

async function campeonDe(ahora: Date): Promise<Torneo['campeon']> {
  const campeon = await campeonActual(ahora);
  if (campeon === null) return null;
  const row = await prisma.brute.findUnique({ where: { id: campeon.bruteId } });
  const { peleaId, dia } = campeon;
  return row === null ? null : { ...luchador(toEngineBrute(row)), peleaId, dia };
}

/** No cierra el dia: quien lo pide llama antes a `cerrarTorneos`. */
export async function leerTorneo(ahora: Date, keeperId: string | null): Promise<Torneo> {
  const hoy = gameDay(ahora);
  const dia = diaSiguiente(hoy);
  const [cuadro, inscritas, mios, campeon] = await Promise.all([
    cuadroDe(hoy, ahora),
    inscripcionesDe(dia),
    keeperId === null
      ? []
      : prisma.brute.findMany({ where: { keeperId }, orderBy: { createdAt: 'asc' } }),
    campeonDe(ahora),
  ]);
  const dentro = new Set(inscritas.map((i) => i.bruteId));
  return {
    hoy: cuadro,
    manana: {
      dia,
      cierraA: limitesDelDia(hoy).hasta.toISOString(),
      minimo: TORNEO_MINIMO,
      porPersona: TORNEO_POR_PERSONA,
      inscritos: inscritas.map((i) => luchador(toEngineBrute(i.brute))),
    },
    mios: mios.map((row) => ({ ...luchador(toEngineBrute(row)), inscrito: dentro.has(row.id) })),
    campeon,
  };
}

const conTorneo = {
  torneo: { select: { rondas: true } },
  bruteA: nombres,
  bruteB: nombres,
} as const;

export type PeleaVisible = Prisma.TorneoPeleaGetPayload<{ include: typeof conTorneo }>;

/** Una pelea que ya se puede ver. Nulo si no existe, si no es su hora o si fue pase directo. */
export function peleaVisible(id: string, ahora: Date = new Date()): Promise<PeleaVisible | null> {
  return prisma.torneoPelea.findFirst({
    where: { id, visibleDesde: { lte: ahora }, seed: { not: null } },
    include: conTorneo,
  });
}

/** Quien gano la ultima final ya vista. Si se borro, nadie: no la hereda el segundo. */
export async function campeonActual(
  ahora: Date = new Date(),
): Promise<{ bruteId: string; peleaId: string; dia: string } | null> {
  const final = await prisma.torneoPelea.findFirst({
    where: { esFinal: true, visibleDesde: { lte: ahora } },
    orderBy: { visibleDesde: 'desc' },
    select: { id: true, dia: true, gana: true, bruteAId: true, bruteBId: true },
  });
  if (final === null) return null;
  const bruteId = final.gana === 'B' ? final.bruteBId : final.bruteAId;
  return bruteId === null ? null : { bruteId, peleaId: final.id, dia: final.dia };
}

/** Cuantos torneos ha ganado, sin contar una final que aun no se ve. */
export function copasDe(bruteId: string, ahora: Date = new Date()): Promise<number> {
  return prisma.torneoPelea.count({
    where: {
      esFinal: true,
      visibleDesde: { lte: ahora },
      OR: [
        { bruteAId: bruteId, gana: 'A' },
        { bruteBId: bruteId, gana: 'B' },
      ],
    },
  });
}

// Para decorar fichas y listas: sin copa se juega igual, como las cintas (podios.ts).

const sinCopa = <T>(lectura: Promise<T>): Promise<T | undefined> =>
  lectura.catch((error: unknown) => {
    console.error('No se ha podido leer la copa', error);
    return undefined;
  });

/** El id de quien la lleva. */
export const conCopa = async (): Promise<string | undefined> =>
  (await sinCopa(campeonActual()))?.bruteId;

/** `copasDe`, o nada si no se puede leer. */
export const copasParaFicha = (bruteId: string): Promise<number | undefined> =>
  sinCopa(copasDe(bruteId));
