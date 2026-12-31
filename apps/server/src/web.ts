/**
 * Sirve el frontend construido y le inyecta metadatos Open Graph.
 *
 * Un SPA no puede ponerlos por su cuenta: los rastreadores de WhatsApp, Twitter
 * o Slack no ejecutan JavaScript, asi que un enlace a un combate llegaria sin
 * titulo ni descripcion. Por eso el HTML sale del servidor ya con las etiquetas.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';
import type { AvisoGeneral } from '@camorra/shared';
import { meDeLaPeticion } from './account.js';
import { avisoVigente } from './avisoGeneral.js';
import { prisma } from './db.js';
import { repeticionDuo } from './duos.js';
import { fichaDe } from './ficha.js';
import { versionDelDibujo } from './ogImagen.js';
import { repeticion } from './repeticion.js';

const SITE = 'Camorra';

/**
 * Rutas que el frontend sabe pintar, con el fichero de su pagina en `apps/web/src/pages`.
 * Lo que no encaje es un 404 de verdad. Cada pagina nueva de `apps/web/src/main.tsx`
 * necesita aqui su entrada. La portada va en el trozo principal (`null`); las demas se
 * bajan aparte, y el HTML anuncia la suya para que baje a la vez que el, no despues.
 */
const RUTAS: [RegExp, string | null][] = [
  [/^\/$/, null],
  [/^\/reclutar\/[\w-]+$/, null],
  [/^\/legal$/, 'Legal'],
  [/^\/competencia$/, 'Competencia'],
  [/^\/ranking$/, 'Ranking'],
  [/^\/ranking\/hoy$/, 'RankingHoy'],
  [/^\/mis-peleones$/, 'MisPeleones'],
  [/^\/mis-logros$/, 'MisLogros'],
  [/^\/2v2$/, 'Duos'],
  [/^\/2v2\/[\w-]+$/, 'DuoFight'],
  [/^\/novedades$/, 'Novedades'],
  [/^\/glosario$/, 'Glosario'],
  [/^\/como-se-juega$/, 'ComoSeJuega'],
  // Un modal: entrando directo, debajo va la portada.
  [/^\/opciones$/, null],
  [/^\/b\/[\w-]+$/, 'Brute'],
  // Un modal: entrando directo, debajo va la ficha.
  [/^\/b\/[\w-]+\/arena$/, 'Brute'],
  [/^\/b\/[\w-]+\/level-up$/, 'LevelUp'],
  [/^\/fight\/[\w-]+$/, 'Fight'],
  // Sin token: la pagina lo saca de la URL al abrirse (tokenOculto.ts).
  [/^\/claim(\/[\w-]+)?$/, 'Claim'],
  [/^\/cuenta$/, 'Cuenta'],
  [/^\/entrar(\/[\w-]+)?$/, 'Entrar'],
];

/** El fichero de la pagina de esa ruta; `null` si va en el trozo principal o no existe. */
export const paginaDe = (pathname: string): string | null =>
  RUTAS.find(([r]) => r.test(pathname))?.[1] ?? null;

/** Una pelea dentro del HTML. `tipo` e `id` son su clave en la cache de la web. */
interface PeleaInicial {
  tipo: 'fight' | 'duo';
  id: string;
  datos: unknown;
}

/** Una ficha dentro del HTML: lo mismo que contestan `/api/brutes/:slug` y su `/fights`. */
type FichaInicial = NonNullable<Awaited<ReturnType<typeof fichaDe>>>;

/** Lo de la pagina que se abre; lo que no toca, nulo. */
interface DatosDePagina {
  pelea?: PeleaInicial | null;
  ficha?: FichaInicial | null;
  /** Lo mismo que contesta `/api/aviso`; sin el, la web lo pide. */
  aviso?: AvisoGeneral | null;
}

type Manifiesto = Record<string, { file: string; imports?: string[]; isEntry?: boolean }>;

/** El reproductor de la pelea, que se baja con `import()` (`reproductor.tsx`). */
const REPRODUCTOR = 'src/FightPlayer.tsx';

/**
 * El trozo que cada pagina pide siempre nada mas arrancar, ademas del suyo. Cada viaje al
 * servidor son unos 0,4 s: si el HTML lo anuncia, baja todo a la vez y no en cadena.
 */
const AL_ARRANCAR: Record<string, string> = { Fight: REPRODUCTOR, DuoFight: REPRODUCTOR };

/**
 * Las etiquetas `modulepreload` del trozo de la pagina de esa ruta y de lo que
 * importa, sin lo que ya trae el trozo principal (eso lo enlaza Vite en el HTML). Lo de
 * `AL_ARRANCAR` va detras y con prioridad baja: sin ello la pagina ya se puede pintar.
 */
export function precargas(manifiesto: Manifiesto, pathname: string): string[] {
  const pagina = paginaDe(pathname);
  if (pagina === null) return [];
  const yaEstan = new Set<string>();
  const marcar = (clave: string): void => {
    if (yaEstan.has(clave)) return;
    yaEstan.add(clave);
    for (const i of manifiesto[clave]?.imports ?? []) marcar(i);
  };
  for (const [clave, trozo] of Object.entries(manifiesto))
    if (trozo.isEntry === true) marcar(clave);
  let fuera: string[] = [];
  const visitar = (clave: string): void => {
    if (yaEstan.has(clave) || manifiesto[clave] === undefined) return;
    yaEstan.add(clave);
    fuera.push(manifiesto[clave].file);
    for (const i of manifiesto[clave].imports ?? []) visitar(i);
  };
  const etiquetas = (extra = ''): string[] =>
    fuera.map((f) => `<link rel="modulepreload" crossorigin${extra} href="/${escape(f)}" />`);

  visitar(`src/pages/${pagina}.tsx`);
  const dePagina = etiquetas();

  fuera = [];
  const trozo = AL_ARRANCAR[pagina];
  if (trozo !== undefined) {
    visitar(trozo);
    // Pixi elige el renderer al arrancar y lo pide aparte. El codigo ya viene con el
    // reproductor, pero ese trozo, casi vacio, era un viaje mas antes de dibujar.
    for (const clave of Object.keys(manifiesto))
      if (clave.endsWith('/WebGLRenderer.mjs')) visitar(clave);
  }
  return [...dePagina, ...etiquetas(' fetchpriority="low"')];
}

/**
 * La pelea de esa ruta, con el nombre que le da la cache de la web (main.tsx); nulo si la
 * ruta no es de una pelea o la pelea no existe.
 */
async function peleaDe(pathname: string): Promise<PeleaInicial | null> {
  const [, tipo, id] = /^\/(fight|2v2)\/([\w-]+)$/.exec(pathname) ?? [];
  if (id === undefined) return null;
  const datos = tipo === 'fight' ? await repeticion(id) : await repeticionDuo(id);
  return datos === null ? null : { tipo: tipo === 'fight' ? 'fight' : 'duo', id, datos };
}

/** La ficha de esa ruta, tambien con la arena encima; nula si no es de una o no existe. */
async function fichaDeLaRuta(pathname: string): Promise<FichaInicial | null> {
  const slug = /^\/b\/([\w-]+)(?:\/arena)?$/.exec(pathname)?.[1];
  return slug === undefined ? null : fichaDe(slug);
}

/** Si la web sabe pintar esa ruta. `web.test.ts` lo cruza con las de `main.tsx`. */
export const esRutaDelFrontend = (pathname: string): boolean =>
  RUTAS.some(([r]) => r.test(pathname));

const DESCRIPTION_POR_DEFECTO =
  'Pon un nombre y tendrás un peleón. Lo demás lo deciden él y la mala suerte.';

/** Los nombres los escribe el jugador: nunca van al HTML sin escapar. */
function escape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface Meta {
  title: string;
  description: string;
  /** false cuando la ruta tiene forma valida pero el peleon o combate no existe. */
  found: boolean;
  /** Imagen propia (ogImagen.ts) y lo que muestra; sin ella, la general de la marca. */
  image?: { path: string; alt: string };
}

/** La URL de una imagen de ogImagen.ts, con la version del dibujo para Cloudflare. */
const imagen = (path: string, alt: string): Meta['image'] => ({
  path: `${path}?v=${versionDelDibujo()}`,
  alt,
});

/** «1 victoria», «3 victorias». */
const cuenta = (n: number, una: string, varias: string): string => `${n} ${n === 1 ? una : varias}`;

/** Lo que muestra `og.png` (art/preview.ts), para quien no ve la imagen. */
const ALT_POR_DEFECTO = 'Dos peleones de Camorra a golpes: uno le acierta al otro con un chuzo.';

const DESCRIPCION_COMBATE = '¿Quién ganó? Entra a ver la pelea.';

async function metaFor(pathname: string): Promise<Meta> {
  const combate = /^\/fight\/([\w-]+)$/.exec(pathname);
  if (combate?.[1] !== undefined) {
    const fight = await prisma.fight.findUnique({
      where: { id: combate[1] },
      include: { bruteA: true, bruteB: true },
    });
    if (fight !== null) {
      // La descripcion no dice quien gano: el suspenso es lo que hace entrar. Los
      // niveles al pelear (no los de hoy) dan el gancho sin desvelar el final.
      const nivel = (snapshot: unknown): number | undefined =>
        (snapshot as { level?: number }).level;
      const nivelA = nivel(fight.snapshotA);
      const nivelB = nivel(fight.snapshotB);
      const niveles =
        nivelA !== undefined && nivelB !== undefined
          ? `Nivel ${nivelA} contra nivel ${nivelB}. `
          : '';
      return {
        title: `${fight.bruteA.name} contra ${fight.bruteB.name}`,
        description: `${niveles}${DESCRIPCION_COMBATE}`,
        found: true,
        image: imagen(
          `/og/fight/${fight.id}.png`,
          `${fight.bruteA.name} y ${fight.bruteB.name}, en guardia, frente a frente.`,
        ),
      };
    }
    return { title: SITE, description: DESCRIPTION_POR_DEFECTO, found: false };
  }

  const duo = /^\/2v2\/([\w-]+)$/.exec(pathname);
  if (duo?.[1] !== undefined) {
    const fight = await prisma.teamFight.findUnique({
      where: { id: duo[1] },
      include: { members: { orderBy: [{ side: 'asc' }, { slot: 'asc' }] } },
    });
    if (fight !== null) {
      const lado = (side: string): string =>
        fight.members
          .filter((m) => m.side === side)
          .map((m) => (m.snapshot as { name?: string }).name ?? '')
          .join(' y ');
      return {
        title: `${lado('A')} contra ${lado('B')}`,
        description: DESCRIPCION_COMBATE,
        found: true,
        image: imagen(`/og/2v2/${fight.id}.png`, `${lado('A')} frente a ${lado('B')}, en guardia.`),
      };
    }
    return { title: SITE, description: DESCRIPTION_POR_DEFECTO, found: false };
  }

  // Lo que mas hace crecer el juego: que se vea quien reta, no la tarjeta de siempre.
  const recluta = /^\/reclutar\/([\w-]+)$/.exec(pathname);
  if (recluta?.[1] !== undefined) {
    const brute = await prisma.brute.findUnique({ where: { slug: recluta[1] } });
    if (brute !== null) {
      return {
        title: `${brute.name} te reta`,
        description: `Pon un nombre, hazte un peleón y pelea contra ${brute.name}, de nivel ${brute.level}.`,
        found: true,
        image: imagen(
          `/og/reclutar/${brute.slug}.png`,
          `${brute.name}, en guardia, frente a una silueta con una interrogación.`,
        ),
      };
    }
    return { title: SITE, description: DESCRIPTION_POR_DEFECTO, found: false };
  }

  const ficha = /^\/b\/([\w-]+)$/.exec(pathname);
  if (ficha?.[1] !== undefined) {
    const brute = await prisma.brute.findUnique({ where: { slug: ficha[1] } });
    if (brute !== null) {
      return {
        title: brute.name,
        description: `Nivel ${brute.level}, con ${cuenta(brute.wins, 'victoria', 'victorias')} y ${cuenta(brute.losses, 'derrota', 'derrotas')}.`,
        found: true,
        image: imagen(`/og/b/${brute.slug}.png`, `${brute.name}, en guardia.`),
      };
    }
    return { title: SITE, description: DESCRIPTION_POR_DEFECTO, found: false };
  }

  return { title: SITE, description: DESCRIPTION_POR_DEFECTO, found: true };
}

/**
 * Datos que viajan dentro del HTML para ahorrar un viaje al arrancar: sin ellos la web
 * pide /api/me despues de bajar el JS, y hasta tenerlo no sabe que portada pintar. En la
 * pagina de una pelea va tambien la pelea, y en la ficha, el peleon y sus peleas. No es un
 * `preload` porque Firefox no lo casa con el `fetch` de algo que no se guarda (`no-store`),
 * y la pedia dos veces.
 * Va en un bloque JSON, que no se ejecuta (la CSP no deja scripts en linea), con `<`
 * escapado para que un nombre con `</script>` no lo cierre.
 */
export function datosIniciales(me: unknown, { pelea, ficha, aviso }: DatosDePagina = {}): string {
  const json = JSON.stringify({
    me,
    ...(pelea == null ? {} : { pelea }),
    ...(ficha == null ? {} : { ficha }),
    ...(aviso == null ? {} : { aviso }),
  }).replace(/</g, '\\u003c');
  return `<script type="application/json" id="datos-iniciales">${json}</script>`;
}

/**
 * El cartel de «version de pruebas», solo donde esta puesta `PRODUCCION_URL` (staging): un jugador
 * creo alli su peleon y lo perdio al cambiar la base. Va en el HTML, fuera de `#root`: se ve antes
 * de que baje el JS y React no lo quita. Los colores, en styles.css (`.marca-pruebas`).
 */
function cartelDePruebas(produccion: string): string {
  return `<aside class="marca-pruebas" aria-label="Versión de pruebas">
      <p><strong>Versión de pruebas.</strong> Lo que hagas aquí se borra.</p>
      <a href="${escape(produccion)}">Ir al juego de verdad</a>
    </aside>`;
}

function inject(
  template: string,
  meta: Meta,
  url: string,
  base: string,
  datos: string | null,
  extra: string[] = [],
): string {
  // Vacia cuenta como que no esta.
  const produccion = process.env.PRODUCCION_URL || null;
  const marca = produccion === null ? '' : '[PRUEBAS] ';
  const title = escape(marca + (meta.title === SITE ? SITE : `${meta.title} · ${SITE}`));
  const description = escape(meta.description);
  const alt = escape(meta.image?.alt ?? ALT_POR_DEFECTO);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${escape(url)}" />`,
    `<meta property="og:image" content="${escape(base)}${escape(meta.image?.path ?? '/og.png')}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image:alt" content="${alt}" />`,
  ];
  tags.push(...extra);
  if (datos !== null) tags.push(datos);

  // El <title> del build se sustituye; el resto se anade antes de cerrar la cabecera.
  return (
    template
      .replace(/<title>.*?<\/title>/s, '')
      // Con funcion: en un texto, `$'` o `$&` (que caben en un nombre) copiarian trozos del HTML.
      .replace('</head>', () => `  ${tags.join('\n    ')}\n  </head>`)
      .replace('<body>', () =>
        produccion === null ? '<body>' : `<body>\n    ${cartelDePruebas(produccion)}`,
      )
  );
}

/**
 * Solo hace algo si existe el build del frontend. En desarrollo no existe y de
 * servir la web se encarga Vite con su proxy.
 */
export async function registerWeb(
  app: FastifyInstance,
  dist = resolve(import.meta.dirname, '../../web/dist'),
): Promise<boolean> {
  if (!existsSync(join(dist, 'index.html'))) return false;

  // index: false a proposito. Si @fastify/static sirviera index.html en "/", la
  // portada se saltaria la inyeccion de metadatos y llegaria sin og: a nadie.
  await app.register(fastifyStatic, {
    root: dist,
    wildcard: false,
    index: false,
    // El build deja .br y .gz al lado de cada fichero (vite.config.ts).
    preCompressed: true,
    setHeaders(reply, ruta) {
      // Lo de /assets lleva el hash del contenido en el nombre: si cambia, cambia
      // el nombre. Sin esto, cada visita pregunta por cada fichero aunque no
      // haya cambiado nada, y en un movil cada pregunta es un viaje de ida y vuelta.
      if (/[\\/]assets[\\/]/.test(ruta)) {
        reply.header('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  });
  const template = readFileSync(join(dist, 'index.html'), 'utf8');
  const rutaManifiesto = join(dist, '.vite', 'manifest.json');
  const manifiesto: Manifiesto = existsSync(rutaManifiesto)
    ? (JSON.parse(readFileSync(rutaManifiesto, 'utf8')) as Manifiesto)
    : {};

  app.setNotFoundHandler(async (request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({ error: 'Esa ruta no existe' });
    }
    const pathname = request.url.split('?')[0] ?? '/';
    const base = process.env.PUBLIC_URL ?? `${request.protocol}://${request.hostname}`;
    // El HTML es el mismo (el router pinta su propia pagina), pero el estado no
    // debe mentir: una ruta inventada es un 404 para buscadores y monitores.
    const conocida = esRutaDelFrontend(pathname);
    const meta = await metaFor(pathname);
    // Solo en paginas de verdad: un 404 no arranca nada que necesite saber quien eres.
    // Si falla, la pagina sale igual y la web los pide como siempre.
    const datos = conocida
      ? await Promise.all([
          meDeLaPeticion(request),
          meta.found ? peleaDe(pathname) : null,
          meta.found ? fichaDeLaRuta(pathname) : null,
          // Aparte: que falle el aviso no puede dejar la pagina sin lo suyo.
          avisoVigente().catch((error: unknown) => {
            request.log.warn({ err: error }, 'sin aviso en el HTML');
            return null;
          }),
        ]).then(
          ([me, pelea, ficha, aviso]) => datosIniciales(me, { pelea, ficha, aviso }),
          (error: unknown) => {
            request.log.warn({ err: error }, 'sin datos iniciales en el HTML');
            return null;
          },
        )
      : null;
    return (
      reply
        .code(conocida && meta.found ? 200 : 404)
        .type('text/html')
        // Lleva dentro los datos de quien lo pide (`datosIniciales`), correo incluido, y
        // a veces una llave en la ruta: no se guarda en ningun sitio. Con `no-cache` el
        // navegador podia ensenarlo al volver atras despues de salir de la cuenta.
        .header('Cache-Control', 'no-store')
        .send(
          inject(
            template,
            meta,
            `${base}${pathname}`,
            base,
            datos,
            conocida ? precargas(manifiesto, pathname) : [],
          ),
        )
    );
  });

  return true;
}
