/**
 * Los rivales que la portada recomienda a un peleon: el gratis de hoy, uno que le debe
 * la revancha y uno que va por encima en la tabla. Quien sale lo decide el motor.
 *
 * El gratis es su rival del dia, elegido por el motor con una semilla del peleon y del
 * dia. Se guarda al verse por primera vez para que no cambie aunque cambien los demas;
 * si se va de su rango o el peleon sube de nivel, se elige otro. Se busca entre los de su nivel y los de
 * uno por delante; si no hay, en todo su rango. La primera pelea del dia contra el no
 * gasta pelea del dia y, si la pierde, da 1 de XP de mas (`xpExtraRivalDelDia`).
 */
import type { FastifyInstance } from 'fastify';
import {
  elegirRecomendadas,
  elegirRivalDelDia,
  encajaRivalDelDia,
  NIVELES_ABAJO,
  NIVELES_ARRIBA,
  PODIO,
  puedeAtacar,
  RECOMENDADAS_PELEAS,
  tablasDelDia,
  tramoDeNivel,
  vencidosDelDia,
} from '@camorra/engine';
import { recomendadasQuery, type Recomendadas } from '@camorra/shared';
import {
  bruteInclude,
  fightsLeftToday,
  gameDay,
  gratisUsadaHoy,
  inicioDelDia,
  prisma,
  rowToProfile,
} from './db.js';
import { cintasDe, podioDeAyer } from './podios.js';
import { ataquesDeHoy, preciosDe } from './tablas.js';
import { loadOwnBrute } from './routes.js';
import { z } from 'zod';

const slugParams = z.object({ slug: z.string().min(1) });

/**
 * Los slugs entre los que se elige: primero gente, luego bots, y en cada caso
 * primero los de su nivel o uno por delante; si no hay, cualquiera que pueda atacar.
 * A los que ya vencio hoy, solo si no queda nadie mas: repetir victoria no suma en la tabla.
 */
async function candidatos(row: {
  id: string;
  level: number;
  keeperId: string | null;
}): Promise<string[]> {
  const rango = { gte: row.level - NIVELES_ABAJO, lte: row.level + NIVELES_ARRIBA };
  const gente = await prisma.brute.findMany({
    where: {
      level: rango,
      isBot: false,
      id: { not: row.id },
      // Con NULL, un `not: keeperId` a secas descartaria a los que no tienen guardian.
      OR: [{ keeperId: null }, { keeperId: { not: row.keeperId ?? '' } }],
    },
    select: { slug: true, level: true },
  });
  const bots = await prisma.brute.findMany({
    where: { level: rango, isBot: true },
    select: { slug: true, level: true },
  });
  const encajan = (lista: { slug: string; level: number }[]) =>
    lista.filter((b) => encajaRivalDelDia(row.level, b.level));
  const ganadas = await prisma.fight.findMany({
    where: { bruteAId: row.id, winnerId: row.id, createdAt: { gte: inicioDelDia() } },
    select: { bruteB: { select: { slug: true } } },
  });
  const vencidos = new Set(ganadas.map((f) => f.bruteB.slug));
  const grupos = [encajan(gente), encajan(bots), gente, bots];
  const sinVencer = grupos.map((lista) => lista.filter((b) => !vencidos.has(b.slug)));
  for (const lista of [...sinVencer, ...grupos]) {
    if (lista.length > 0) return lista.map((b) => b.slug);
  }
  return [];
}

type Fila = Awaited<ReturnType<typeof loadOwnBrute>>;

/** El rival del dia guardado o, si no vale, uno nuevo. Guardarlo es lo que hace gratis su pelea. */
async function rivalDeHoy(row: Fila): Promise<string | null> {
  const hoy = gameDay();
  if (row.rivalDia === hoy && row.rivalDiaId !== null) {
    const rival = await prisma.brute.findUnique({
      where: { id: row.rivalDiaId },
      select: { slug: true, level: true, keeperId: true },
    });
    // Pudo pasar a ser mio despues de elegirlo.
    const vale = rival !== null && rival.keeperId !== row.keeperId;
    if (vale && puedeAtacar(row.level, rival.level)) return rival.slug;
  }
  const lista = await candidatos(row);
  // Sin dia pero con rival: acaba de subir de nivel. Ese solo repite si no hay otro.
  const anterior =
    row.rivalDia === null && row.rivalDiaId !== null
      ? await prisma.brute.findUnique({ where: { id: row.rivalDiaId }, select: { slug: true } })
      : null;
  const otros = lista.filter((s) => s !== anterior?.slug);
  const elegido = elegirRivalDelDia(otros.length > 0 ? otros : lista, `${row.slug}|${hoy}`);
  if (elegido === null) return null;
  const rival = await prisma.brute.findUnique({ where: { slug: elegido }, select: { id: true } });
  if (rival === null) return null;
  await prisma.brute.update({
    where: { id: row.id },
    data: { rivalDiaId: rival.id, rivalDia: hoy },
  });
  return elegido;
}

export function registerRecomendadas(app: FastifyInstance): void {
  app.get('/api/brutes/:slug/recomendadas', async (request): Promise<Recomendadas> => {
    const { slug } = slugParams.parse(request.params);
    const { excluir } = recomendadasQuery.parse(request.query);
    const row = await loadOwnBrute(request, slug);
    // Con una mejora por elegir no se puede pelear: ni se elige rival del dia.
    if (row.levelUpChoice !== null) return { recomendadas: [], vencidos: [] };

    const lado = { select: { slug: true, level: true, keeperId: true } };
    const [gratis, peleas, ataques, podio] = await Promise.all([
      gratisUsadaHoy(prisma, row.id).then((usada) => (usada ? null : rivalDeHoy(row))),
      prisma.fight.findMany({
        where: { OR: [{ bruteAId: row.id }, { bruteBId: row.id }] },
        select: { bruteAId: true, winnerId: true, bruteA: lado, bruteB: lado },
        orderBy: { createdAt: 'desc' },
        take: RECOMENDADAS_PELEAS,
      }),
      ataquesDeHoy(),
      podioDeAyer(),
    ]);
    const tablas = tablasDelDia(ataques);
    const cintas = cintasDe(podio);
    // Solo su tabla: pasar a uno de la otra no le acerca a ningun puesto.
    const conPuesto = tablas[tramoDeNivel(row.level)].filter((f) => f.rank !== null);
    const puestos = new Map([...tablas.bajo, ...tablas.alto].map((f) => [f.peleon, f.rank]));
    // De la otra tabla solo hacen falta los del podio, por si tienen precio.
    const delPodio = [...puestos].flatMap(([id, rank]) =>
      rank !== null && rank <= PODIO ? [id] : [],
    );
    const ids = [...conPuesto.map((f) => f.peleon), ...delPodio, ...podio.map((p) => p.bruteId)];
    const datos = new Map(
      (
        await prisma.brute.findMany({
          where: { id: { in: [...new Set(ids)] } },
          select: { id: true, slug: true, level: true, keeperId: true },
        })
      ).map((b) => [b.id, b]),
    );
    const idGratis = [...datos.values()].find((b) => b.slug === gratis)?.id ?? null;
    const precios = preciosDe(ataques, podio, { id: row.id, gratis: idGratis });
    const elegidas = elegirRecomendadas({
      slug: row.slug,
      nivel: row.level,
      quedanPeleas: fightsLeftToday(row, row._count.pupils, cintas.get(row.id)) > 0,
      mejoraPendiente: false,
      gratis,
      peleas: peleas.map((p) => {
        const rival = p.bruteAId === row.id ? p.bruteB : p.bruteA;
        return {
          rival: rival.slug,
          nivelRival: rival.level,
          gano: p.winnerId === row.id,
          propio: rival.keeperId === row.keeperId,
        };
      }),
      tabla: conPuesto.flatMap(({ peleon, rank, wins }) => {
        const b = datos.get(peleon);
        return b === undefined || rank === null
          ? []
          : [{ slug: b.slug, level: b.level, rank, wins, propio: b.keeperId === row.keeperId }];
      }),
      conPrecio: [...precios.keys()].flatMap((id) => {
        const b = datos.get(id);
        if (b === undefined) return [];
        const propio = b.keeperId === row.keeperId;
        return [{ slug: b.slug, level: b.level, puesto: puestos.get(id) ?? null, propio }];
      }),
      excluir,
    });

    const [rivales, vencidos] = await Promise.all([
      prisma.brute.findMany({
        where: { slug: { in: elegidas.map((e) => e.slug) } },
        include: bruteInclude,
      }),
      prisma.brute.findMany({
        where: { id: { in: [...vencidosDelDia(tablas, row.id)] } },
        select: { slug: true },
      }),
    ]);
    return {
      vencidos: vencidos.map((v) => v.slug),
      recomendadas: elegidas.flatMap(({ slug: elegido, motivo, puesto }) => {
        const rival = rivales.find((r) => r.slug === elegido);
        if (rival === undefined) return [];
        const cinta = cintas.get(rival.id);
        const precio = precios.get(rival.id) ?? null;
        return [{ motivo, puesto, precio, rival: rowToProfile(rival, { cinta }) }];
      }),
    };
  });
}
