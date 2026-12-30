/**
 * Avisos al entrar: las peleas 1v1 que otros jugadores empezaron contra mis
 * peleones desde la ultima vez que lo vi, y como les fue ayer en la competencia. Solo consulta: no decide nada del juego.
 * Ninguna de las rutas crea guardian; sin cookie no hay nada que avisar.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  appearanceSchema,
  competenciaVistaBody,
  avisoPeleasQuery,
  peleasVistasBody,
  type AvisoCompetencia,
  type AvisoPeleas,
} from '@camorra/shared';
import { puedeAtacar, rachaCortada, vencidosDelDia, type TramoId } from '@camorra/engine';
import { ayerDeJuego, inicioDelDia, prisma, SIN_REPETICION } from './db.js';
import { currentKeeperId } from './keeper.js';
import { podioDeAyer } from './podios.js';
import { tablasDeHoy } from './tablas.js';

/** Las filas del modal son compactas: caben 10 sin que se haga largo. */
export const AVISO_MAX = 10;
/** Quien nunca ha visto el aviso (p.ej. al desplegarlo) no recibe su historial entero. */
export const VENTANA_PRIMERA_VEZ_MS = 7 * 24 * 60 * 60 * 1000;
/** Los podios de antes de ayer que aun se cuentan a quien falto unos dias. */
export const PODIOS_DIAS = 7;

const VACIO: AvisoPeleas = { peleas: [], total: 0, hasta: null };

export function registerAvisos(app: FastifyInstance): void {
  app.get('/api/avisos/peleas', async (request): Promise<AvisoPeleas> => {
    const { hoy, desde: ensenadas } = avisoPeleasQuery.parse(request.query);
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return VACIO;

    const keeper = await prisma.keeper.findUnique({
      where: { id: keeperId },
      select: { peleasVistasHasta: true, peleasDescartadasHasta: true },
    });
    const tope = Date.now() - VENTANA_PRIMERA_VEZ_MS;
    const cortes = [keeper?.peleasVistasHasta?.getTime() ?? tope];
    // En la portada no se van al verlas: si no, desaparecian al recargar o al volver de una.
    if (hoy !== undefined) cortes.push(inicioDelDia().getTime());
    if (ensenadas !== undefined) cortes.push(Math.max(tope, new Date(ensenadas).getTime()));
    // Lo descartado con «Ya lo vi» no vuelve por ninguno de esos caminos.
    const descartadas = keeper?.peleasDescartadasHasta?.getTime() ?? 0;
    const desde = new Date(Math.max(descartadas, Math.min(...cortes)));
    const where = {
      createdAt: { gt: desde },
      bruteB: { keeperId },
      // Con NULL, un `not: keeperId` a secas descartaria al atacante sin guardian.
      bruteA: { OR: [{ keeperId: null }, { keeperId: { not: keeperId } }] },
    };

    const [total, fights] = await Promise.all([
      prisma.fight.count({ where }),
      prisma.fight.findMany({
        where,
        include: { bruteA: true, bruteB: true },
        omit: SIN_REPETICION,
        orderBy: { createdAt: 'desc' },
        take: AVISO_MAX,
      }),
    ]);

    // Las que ya le devolvieron: victorias de los mios atacando a esos mismos rivales.
    const vueltas =
      fights.length === 0
        ? []
        : await prisma.fight.findMany({
            where: {
              createdAt: { gt: desde },
              bruteAId: { in: fights.map((f) => f.bruteBId) },
              bruteBId: { in: fights.map((f) => f.bruteAId) },
            },
            select: { bruteAId: true, bruteBId: true, winnerId: true, createdAt: true },
          });

    const tablas = fights.length === 0 ? null : await tablasDeHoy();

    return {
      peleas: fights.map((fight) => ({
        id: fight.id,
        createdAt: fight.createdAt.toISOString(),
        mio: { name: fight.bruteB.name, slug: fight.bruteB.slug },
        rival: {
          name: fight.bruteA.name,
          slug: fight.bruteA.slug,
          level: fight.bruteA.level,
          appearance: appearanceSchema.parse(fight.bruteA.appearance),
        },
        gane: fight.winnerId === fight.bruteBId,
        atacable: puedeAtacar(fight.bruteB.level, fight.bruteA.level),
        cobrada: vueltas.some(
          (v) =>
            v.bruteAId === fight.bruteBId &&
            v.bruteBId === fight.bruteAId &&
            v.winnerId === v.bruteAId &&
            v.createdAt > fight.createdAt,
        ),
        vencidoHoy: tablas !== null && vencidosDelDia(tablas, fight.bruteBId).has(fight.bruteAId),
        rachaCortada: rachaCortada(fight.winnerId === fight.bruteBId, fight.rachaAntesB),
      })),
      total,
      hasta: fights[0]?.createdAt.toISOString() ?? null,
    };
  });

  app.post('/api/avisos/peleas/vistas', (request) => avanzar(request, 'peleasVistasHasta'));
  // «Ya lo vi» en la portada, que ensena las de hoy aunque esten vistas.
  app.post('/api/avisos/peleas/descartadas', (request) =>
    avanzar(request, 'peleasDescartadasHasta'),
  );

  app.get('/api/avisos/competencia', async (request): Promise<AvisoCompetencia> => {
    const dia = ayerDeJuego();
    const keeperId = await currentKeeperId(request);
    if (keeperId === null) return { dia, resultados: [], podios: [] };
    const keeper = await prisma.keeper.findUnique({
      where: { id: keeperId },
      select: { competenciaVistaHasta: true },
    });
    const visto = keeper?.competenciaVistaHasta ?? '';
    if (visto >= dia) return { dia, resultados: [], podios: [] };

    // Cierra el dia si es la primera visita tras la medianoche; despues sale de memoria.
    await podioDeAyer();
    const primero = new Date(`${dia}T00:00:00Z`);
    primero.setUTCDate(primero.getUTCDate() - PODIOS_DIAS);
    const brute = { select: { name: true, slug: true, appearance: true } };
    const [resultados, podios] = await Promise.all([
      prisma.resultado.findMany({
        where: {
          dia,
          brute: { keeperId },
          // Gano y no tiene puesto: ya entraban dos de los suyos. No se cuenta.
          NOT: { puesto: null, ganadas: { gt: 0 } },
        },
        include: { brute },
        orderBy: [
          { puesto: { sort: 'asc', nulls: 'last' } },
          { puntos: { sort: 'desc', nulls: 'last' } },
          { ganadas: 'desc' },
        ],
      }),
      prisma.podio.findMany({
        where: {
          dia: { gt: visto, gte: primero.toISOString().slice(0, 10), lte: dia },
          brute: { keeperId },
        },
        include: { brute },
        orderBy: [{ dia: 'desc' }, { puesto: 'asc' }],
      }),
    ]);
    const deAyer = new Set(resultados.map((r) => r.bruteId));
    return {
      dia,
      resultados: resultados.map((r) => ({
        name: r.brute.name,
        slug: r.brute.slug,
        appearance: appearanceSchema.parse(r.brute.appearance),
        tramo: r.tramo as TramoId,
        puesto: r.puesto,
        ganadas: r.ganadas,
        perdidas: r.perdidas,
        puntos: r.puntos,
      })),
      // Los dias cerrados antes de que se guardaran los resultados solo tienen el podio.
      podios: podios
        .filter((p) => p.dia !== dia || !deAyer.has(p.bruteId))
        .map((p) => ({ dia: p.dia, name: p.brute.name, slug: p.brute.slug, puesto: p.puesto })),
    };
  });

  // Solo avanza, y nunca mas alla de ayer: si no, taparia competencias por cerrar.
  app.post('/api/avisos/competencia/descartada', async (request): Promise<{ ok: true }> => {
    const { dia } = competenciaVistaBody.parse(request.body);
    const keeperId = await currentKeeperId(request);
    const ayer = ayerDeJuego();
    const corte = dia < ayer ? dia : ayer;
    if (keeperId !== null) {
      await prisma.keeper.updateMany({
        where: {
          id: keeperId,
          OR: [{ competenciaVistaHasta: null }, { competenciaVistaHasta: { lt: corte } }],
        },
        data: { competenciaVistaHasta: corte },
      });
    }
    return { ok: true };
  });
}

/** Solo avanza: un corte viejo (otra pestana, otro dispositivo) no hace volver nada. */
async function avanzar(
  request: FastifyRequest,
  campo: 'peleasVistasHasta' | 'peleasDescartadasHasta',
): Promise<{ ok: true }> {
  const { hasta } = peleasVistasBody.parse(request.body);
  const keeperId = await currentKeeperId(request);
  if (keeperId !== null) {
    const corte = new Date(hasta);
    await prisma.keeper.updateMany({
      where: { id: keeperId, OR: [{ [campo]: null }, { [campo]: { lt: corte } }] },
      data: { [campo]: corte },
    });
  }
  return { ok: true };
}
