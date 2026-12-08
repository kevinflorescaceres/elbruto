/**
 * La imagen de vista previa de cada combate: los peleones de verdad, en guardia
 * y sin desvelar quien gano. El dibujo (SVG) es de la web (`art/ogCombate.ts`);
 * aqui solo se rasteriza.
 *
 * En produccion no esta el codigo de la web ni sus dependencias, solo `dist-og/`,
 * que la web empaqueta al construirse. En desarrollo y en los tests se usa el
 * codigo fuente, asi que lo que se prueba es lo que se dibuja.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import type { Appearance } from '@camorra/engine';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { prisma } from './db.js';

export interface LuchadorOg {
  slug: string;
  appearance: Appearance;
  weapons: string[];
}

/** Lo que exporta `art/ogCombate.ts`. */
interface Dibujos {
  ogCombateSvg: (a: LuchadorOg[], b: LuchadorOg[]) => string;
  ogRetoSvg: (retador: LuchadorOg) => string;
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

/** Las ultimas dibujadas, por si varios rastreadores piden la misma a la vez. */
const recientes = new Map<string, Buffer>();
const MAX_RECIENTES = 50;

/** Un combate no cambia: su imagen se guarda para siempre. Un peleon si (armas, atuendo). */
const PARA_SIEMPRE = 'public, max-age=31536000, immutable';
const UN_DIA = 'public, max-age=86400';

/**
 * `dibujar` da null si no existe lo pedido. `clave` identifica el dibujo: si lo
 * que sale en el cambia, la clave tambien.
 */
async function servir(
  reply: FastifyReply,
  cache: string,
  dibujar: () => Promise<{ clave: string; png: () => Promise<Buffer | null> } | null>,
): Promise<FastifyReply> {
  const pedido = await dibujar();
  if (pedido === null) return reply.code(404).send({ error: 'Eso no existe' });
  let imagen = recientes.get(pedido.clave);
  if (imagen === undefined) {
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
 * `og:image` de los combates y del enlace de reclutar. Las rutas las pone `metaFor` (web.ts). Con tope
 * propio: dibujar bloquea el proceso ~100 ms, y sin el, pedir muchos combates
 * distintos seria una forma barata de ocuparlo. Los rastreadores piden una por
 * enlace, y Cloudflare sirve las que ya tiene sin llegar aqui.
 */
export function registerOg(app: FastifyInstance, { ogLimit }: { ogLimit: number }): void {
  const limite = { config: { rateLimit: { max: ogLimit, timeWindow: '1 minute' } } };
  app.get<{ Params: { id: string } }>('/og/fight/:id.png', limite, (request, reply) =>
    servir(reply, PARA_SIEMPRE, async () => {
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

  app.get<{ Params: { id: string } }>('/og/2v2/:id.png', limite, (request, reply) =>
    servir(reply, PARA_SIEMPRE, async () => {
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

  app.get<{ Params: { slug: string } }>('/og/reclutar/:slug.png', limite, (request, reply) =>
    servir(reply, UN_DIA, async () => {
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
}
