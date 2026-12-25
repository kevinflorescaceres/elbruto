/**
 * La imagen de vista previa de cada combate: los peleones de verdad, en guardia
 * y sin desvelar quien gano. El dibujo (SVG) es de la web (`art/ogCombate.ts`);
 * aqui solo se rasteriza.
 *
 * En produccion no esta el codigo de la web ni sus dependencias, solo `dist-og/`,
 * que la web empaqueta al construirse. En desarrollo y en los tests se usa el
 * codigo fuente, asi que lo que se prueba es lo que se dibuja.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import type { Appearance } from '@camorra/engine';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from './db.js';
import { peleaVisible } from './torneo.js';

export interface LuchadorOg {
  slug: string;
  appearance: Appearance;
  weapons: string[];
}

/** Lo que exporta `art/ogCombate.ts`. */
interface Dibujos {
  ogCombateSvg: (a: LuchadorOg[], b: LuchadorOg[]) => string;
  ogRetoSvg: (retador: LuchadorOg) => string;
  ogFichaSvg: (peleon: LuchadorOg, ficha: FichaOg) => string;
}

export interface FichaOg {
  level: number;
  wins: number;
  losses: number;
}

const WEB = resolve(import.meta.dirname, '../../web');
const FUENTE = resolve(WEB, 'src/art/ogCombate.ts');
const PAQUETE = resolve(WEB, 'dist-og/ogCombate.mjs');

let dibujos: Promise<Dibujos | null> | undefined;

function cargarDibujos(): Promise<Dibujos | null> {
  dibujos ??= (async () => {
    const ruta = existsSync(FUENTE) ? FUENTE : existsSync(PAQUETE) ? PAQUETE : null;
    if (ruta === null) return null;
    return (await import(ruta)) as Dibujos;
  })();
  return dibujos;
}

/** Las letras de la marca, sacadas de los `@fontsource` de la web (latin: basta para el texto fijo). */
const FUENTES = ['alegreya-latin-800.ttf', 'alegreya-sans-latin-500.ttf'].map((f) =>
  resolve(import.meta.dirname, '../fuentes', f),
);

/**
 * PNG de 1200x630, o null si no hay con que dibujar. Sin fuentes del sistema: un
 * texto en una letra que no se cargo no sale, en vez de salir en otra sin avisar.
 */
async function png(dibujar: (d: Dibujos) => string): Promise<Buffer | null> {
  const d = await cargarDibujos();
  if (d === null) return null;
  const svg = dibujar(d);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { fontFiles: FUENTES, loadSystemFonts: false, defaultFontFamily: 'Alegreya Sans' },
  });
  return resvg.render().asPng();
}

export const ogCombatePng = (a: LuchadorOg[], b: LuchadorOg[]): Promise<Buffer | null> =>
  png((d) => d.ogCombateSvg(a, b));

export const ogRetoPng = (retador: LuchadorOg): Promise<Buffer | null> =>
  png((d) => d.ogRetoSvg(retador));

export const ogFichaPng = (peleon: LuchadorOg, ficha: FichaOg): Promise<Buffer | null> =>
  png((d) => d.ogFichaSvg(peleon, ficha));

let version: string | undefined;

/**
 * Va en la URL de cada imagen (`?v=`): Cloudflare guarda por URL entera, asi que si
 * un despliegue cambia el dibujo, la URL cambia y las imagenes viejas dejan de
 * servirse solas. Sale del paquete; en desarrollo no hay paquete y no hace falta.
 */
export function versionDelDibujo(): string {
  version ??=
    existsSync(FUENTE) || !existsSync(PAQUETE)
      ? 'dev'
      : createHash('sha256').update(readFileSync(PAQUETE)).digest('hex').slice(0, 10);
  return version;
}

/** Las ultimas dibujadas, por si varios rastreadores piden la misma a la vez. */
const recientes = new Map<string, Buffer>();
const MAX_RECIENTES = 50;

/** Un combate no cambia: su imagen se guarda para siempre. Un peleon si (armas, atuendo, nivel). */
const PARA_SIEMPRE = 'public, max-age=31536000, immutable';
const UN_DIA = 'public, max-age=86400';

/**
 * Cuantas imagenes nuevas dibuja cada IP por minuto. Solo cuentan las que hay que
 * dibujar: las que ya estan en `recientes` no cuestan nada, y el rastreador de
 * WhatsApp sale de pocas IPs, asi que contarlo todo lo dejaria sin imagen justo
 * cuando mas se comparte.
 */
function topeDeDibujos(max: number, ventanaMs = 60_000): (ip: string) => boolean {
  const cuentas = new Map<string, { n: number; hasta: number }>();
  return (ip) => {
    const ahora = Date.now();
    let cuenta = cuentas.get(ip);
    if (cuenta === undefined || cuenta.hasta <= ahora) {
      // Que el mapa no crezca sin fin con IPs que ya no vuelven.
      if (cuentas.size > 10_000) {
        for (const [k, v] of cuentas) if (v.hasta <= ahora) cuentas.delete(k);
      }
      cuenta = { n: 0, hasta: ahora + ventanaMs };
      cuentas.set(ip, cuenta);
    }
    cuenta.n += 1;
    return cuenta.n <= max;
  };
}

interface Pedido {
  /** Identifica el dibujo: si lo que sale en el cambia, la clave tambien. */
  clave: string;
  png: () => Promise<Buffer | null>;
}

/** `buscar` da null si no existe lo pedido. */
async function servir(
  request: FastifyRequest,
  reply: FastifyReply,
  { cache, puedeDibujar }: { cache: string; puedeDibujar: (ip: string) => boolean },
  buscar: () => Promise<Pedido | null>,
): Promise<FastifyReply> {
  const pedido = await buscar();
  // Sin guardar: lo que hoy no existe puede existir en un rato (una pelea del torneo antes de su hora).
  if (pedido === null) {
    return reply.code(404).header('Cache-Control', 'no-store').send({ error: 'Eso no existe' });
  }
  let imagen = recientes.get(pedido.clave);
  if (imagen === undefined) {
    if (!puedeDibujar(request.ip)) {
      return reply
        .code(429)
        .header('Retry-After', '60')
        .header('Cache-Control', 'no-store')
        .send({ error: 'Demasiadas imágenes seguidas. Espera un rato y vuelve a probar.' });
    }
    const dibujada = await pedido.png();
    if (dibujada === null) return reply.code(404).send({ error: 'Sin imagen' });
    imagen = dibujada;
    recientes.set(pedido.clave, imagen);
    if (recientes.size > MAX_RECIENTES) recientes.delete(recientes.keys().next().value ?? '');
  }
  // Cloudflare la guarda y la sirve sin volver a dibujarla.
  return reply.type('image/png').header('Cache-Control', cache).send(imagen);
}

const luchador = (snapshot: unknown): LuchadorOg => {
  const s = snapshot as Partial<LuchadorOg>;
  return {
    slug: s.slug ?? '',
    appearance: s.appearance as Appearance,
    weapons: s.weapons ?? [],
  };
};

/**
 * `og:image` de los combates, la ficha y el enlace de reclutar. Las rutas las pone
 * `metaFor` (web.ts). Dibujar bloquea el proceso ~100 ms: sin tope, pedir muchas
 * imagenes distintas seria una forma barata de ocuparlo (`topeDeDibujos`).
 */
export function registerOg(app: FastifyInstance, { ogLimit }: { ogLimit: number }): void {
  const puedeDibujar = topeDeDibujos(ogLimit);
  const siempre = { cache: PARA_SIEMPRE, puedeDibujar };
  const unDia = { cache: UN_DIA, puedeDibujar };

  app.get<{ Params: { id: string } }>('/og/fight/:id.png', (request, reply) =>
    servir(request, reply, siempre, async () => {
      const fight = await prisma.fight.findUnique({
        where: { id: request.params.id },
        select: { snapshotA: true, snapshotB: true },
      });
      if (fight === null) return null;
      return {
        clave: `fight/${request.params.id}`,
        png: () => ogCombatePng([luchador(fight.snapshotA)], [luchador(fight.snapshotB)]),
      };
    }),
  );

  app.get<{ Params: { id: string } }>('/og/torneo/:id.png', (request, reply) =>
    servir(request, reply, siempre, async () => {
      // Antes de su hora es nula: como si no existiera.
      const pelea = await peleaVisible(request.params.id);
      if (pelea === null) return null;
      return {
        clave: `torneo/${pelea.id}`,
        png: () => ogCombatePng([luchador(pelea.snapshotA)], [luchador(pelea.snapshotB)]),
      };
    }),
  );

  app.get<{ Params: { id: string } }>('/og/2v2/:id.png', (request, reply) =>
    servir(request, reply, siempre, async () => {
      const fight = await prisma.teamFight.findUnique({
        where: { id: request.params.id },
        include: { members: { orderBy: [{ side: 'asc' }, { slot: 'asc' }] } },
      });
      if (fight === null) return null;
      const de = (side: string) =>
        fight.members.filter((m) => m.side === side).map((m) => luchador(m.snapshot));
      return { clave: `2v2/${request.params.id}`, png: () => ogCombatePng(de('A'), de('B')) };
    }),
  );

  app.get<{ Params: { slug: string } }>('/og/reclutar/:slug.png', (request, reply) =>
    servir(request, reply, unDia, async () => {
      const brute = await prisma.brute.findUnique({
        where: { slug: request.params.slug },
        select: { slug: true, appearance: true, weapons: true },
      });
      if (brute === null) return null;
      const retador = luchador(brute);
      // En la clave va lo que se ve: si estrena atuendo o arma, se dibuja de nuevo.
      return { clave: `reclutar/${JSON.stringify(retador)}`, png: () => ogRetoPng(retador) };
    }),
  );

  app.get<{ Params: { slug: string } }>('/og/b/:slug.png', (request, reply) =>
    servir(request, reply, unDia, async () => {
      const brute = await prisma.brute.findUnique({
        where: { slug: request.params.slug },
        select: {
          slug: true,
          appearance: true,
          weapons: true,
          level: true,
          wins: true,
          losses: true,
        },
      });
      if (brute === null) return null;
      const peleon = luchador(brute);
      const ficha = { level: brute.level, wins: brute.wins, losses: brute.losses };
      return {
        clave: `b/${JSON.stringify([peleon, ficha])}`,
        png: () => ogFichaPng(peleon, ficha),
      };
    }),
  );
}
