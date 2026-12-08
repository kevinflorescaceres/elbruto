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

type OgCombateSvg = (a: LuchadorOg[], b: LuchadorOg[]) => string;

const WEB = resolve(import.meta.dirname, '../../web');
const FUENTE = resolve(WEB, 'src/art/ogCombate.ts');
const PAQUETE = resolve(WEB, 'dist-og/ogCombate.mjs');

let dibujo: Promise<OgCombateSvg | null> | undefined;

function cargarDibujo(): Promise<OgCombateSvg | null> {
  dibujo ??= (async () => {
    const ruta = existsSync(FUENTE) ? FUENTE : existsSync(PAQUETE) ? PAQUETE : null;
    if (ruta === null) return null;
    const mod = (await import(ruta)) as { ogCombateSvg: OgCombateSvg };
    return mod.ogCombateSvg;
  })();
  return dibujo;
}

/** Las letras de la marca, sacadas de los `@fontsource` de la web (latin: basta para el texto fijo). */
const FUENTES = ['alegreya-latin-800.ttf', 'alegreya-sans-latin-500.ttf'].map((f) =>
  resolve(import.meta.dirname, '../fuentes', f),
);

/**
 * PNG de 1200x630, o null si no hay con que dibujar. Sin fuentes del sistema: un
 * texto en una letra que no se cargo no sale, en vez de salir en otra sin avisar.
 */
export async function ogCombatePng(a: LuchadorOg[], b: LuchadorOg[]): Promise<Buffer | null> {
  const svg = (await cargarDibujo())?.(a, b);
  if (svg === undefined) return null;
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { fontFiles: FUENTES, loadSystemFonts: false, defaultFontFamily: 'Alegreya Sans' },
  });
  return resvg.render().asPng();
}

/** Las ultimas dibujadas, por si varios rastreadores piden la misma a la vez. */
const recientes = new Map<string, Buffer>();
const MAX_RECIENTES = 50;

async function servir(
  reply: FastifyReply,
  clave: string,
  lados: () => Promise<[LuchadorOg[], LuchadorOg[]] | null>,
): Promise<FastifyReply> {
  let png = recientes.get(clave);
  if (png === undefined) {
    const encontrados = await lados();
    if (encontrados === null) return reply.code(404).send({ error: 'Ese combate no existe' });
    const dibujado = await ogCombatePng(...encontrados);
    if (dibujado === null) return reply.code(404).send({ error: 'Sin imagen' });
    png = dibujado;
    recientes.set(clave, png);
    if (recientes.size > MAX_RECIENTES) recientes.delete(recientes.keys().next().value ?? '');
  }
  return (
    reply
      .type('image/png')
      // Un combate no cambia: la imagen tampoco. Cloudflare la guarda y la
      // sirve sin volver a dibujarla.
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .send(png)
  );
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
 * `og:image` de los combates. Las rutas las pone `metaFor` (web.ts). Con tope
 * propio: dibujar bloquea el proceso ~100 ms, y sin el, pedir muchos combates
 * distintos seria una forma barata de ocuparlo. Los rastreadores piden una por
 * enlace, y Cloudflare sirve las que ya tiene sin llegar aqui.
 */
export function registerOg(app: FastifyInstance, { ogLimit }: { ogLimit: number }): void {
  const limite = { config: { rateLimit: { max: ogLimit, timeWindow: '1 minute' } } };
  app.get<{ Params: { id: string } }>('/og/fight/:id.png', limite, (request, reply) =>
    servir(reply, `fight/${request.params.id}`, async () => {
      const fight = await prisma.fight.findUnique({
        where: { id: request.params.id },
        select: { snapshotA: true, snapshotB: true },
      });
      if (fight === null) return null;
      return [[luchador(fight.snapshotA)], [luchador(fight.snapshotB)]];
    }),
  );

  app.get<{ Params: { id: string } }>('/og/2v2/:id.png', limite, (request, reply) =>
    servir(reply, `2v2/${request.params.id}`, async () => {
      const fight = await prisma.teamFight.findUnique({
        where: { id: request.params.id },
        include: { members: { orderBy: [{ side: 'asc' }, { slot: 'asc' }] } },
      });
      if (fight === null) return null;
      const de = (side: string) =>
        fight.members.filter((m) => m.side === side).map((m) => luchador(m.snapshot));
      return [de('A'), de('B')];
    }),
  );
}
