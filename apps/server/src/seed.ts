/**
 * Bots de relleno para los niveles 1 a 30 (PLAN.md §6). Sin ellos, un luchador
 * nuevo no encuentra a nadie de su nivel contra quien pelear.
 *
 * Idempotente y ADEMAS correctivo: si cambian las reglas del motor, volver a
 * correrlo pone a los bots existentes al dia en vez de saltarselos. Sin eso, los
 * oponentes se quedan congelados en las reglas del dia que se sembraron, y el
 * juego se descalibra sin que se note.
 *
 * Los nombres salen de `botNames.ts`. Los bots de antes llevaban el nivel al
 * final del nombre: se renombran en sitio (mismo id, mismas peleas) la primera
 * vez que corre esta version. `--en-seco` lista los cambios sin escribir.
 *
 * Cada bot se genera con su propia semilla derivada del slug, asi que el
 * resultado no depende del orden del bucle. Crecen con `growBot`: en cada nivel
 * se quedan con la mejor de las dos mejoras, como haria un jugador. Con `growTo`
 * (a cara o cruz) quien elegia con cabeza les ganaba el 60-70%.
 */
import { pathToFileURL } from 'node:url';
import { botGender, createBrute, growBot, hashString, mulberry32, slugify } from '@camorra/engine';
import { nameSchema } from '@camorra/shared';
import { BOT_NIVEL_MAX, BOTS_POR_NIVEL, elegirNombreBot, esSlugBotAntiguo } from './botNames.js';
import { asJson, prisma } from './db.js';
import { checkName } from './names.js';

export interface ResultadoSeed {
  creados: number;
  renombrados: number;
  actualizados: number;
  cambios: { de: string; a: string }[];
}

const valido = (name: string): boolean => nameSchema.safeParse(name).success && checkName(name).ok;

export async function sembrarBots(
  opciones: { niveles?: number; enSeco?: boolean } = {},
): Promise<ResultadoSeed> {
  const niveles = opciones.niveles ?? BOT_NIVEL_MAX;
  const enSeco = opciones.enSeco ?? false;
  const resultado: ResultadoSeed = { creados: 0, renombrados: 0, actualizados: 0, cambios: [] };

  // Los jugadores se quedan con su nombre: un bot nunca les quita el slug.
  const jugadores = await prisma.brute.findMany({
    where: { isBot: false },
    select: { slug: true },
  });
  const ocupados = new Set(jugadores.map((j) => j.slug));

  for (let level = 1; level <= niveles; level++) {
    const botsDelNivel = await prisma.brute.findMany({
      where: { isBot: true, level },
      select: { id: true, slug: true, name: true },
      orderBy: { slug: 'asc' },
    });
    const antiguos = botsDelNivel.filter((b) => esSlugBotAntiguo(b.slug, level));
    const porSlug = new Map(botsDelNivel.map((b) => [b.slug, b]));

    for (let i = 0; i < BOTS_POR_NIVEL; i++) {
      const k = (level - 1) * BOTS_POR_NIVEL + i;
      const name = elegirNombreBot(k, (s) => ocupados.has(s), valido);
      const slug = slugify(name);
      ocupados.add(slug);

      const base = createBrute(name, botGender(slug));
      // growBot y no growTo: eligen la mejora como un jugador, no a cara o cruz.
      const brute = growBot(base, level, mulberry32(hashString(`bot:${base.slug}`)));

      // Lo que se recalcula siempre es todo lo que depende de las reglas del motor.
      const reglas = {
        level: brute.level,
        xp: brute.xp,
        endurance: brute.endurance,
        strength: brute.strength,
        agility: brute.agility,
        speed: brute.speed,
        weapons: brute.weapons,
        skills: brute.skills,
        pets: brute.pets,
      };
      const identidad = {
        name: brute.name,
        slug: brute.slug,
        appearance: asJson(brute.appearance),
      };

      const mismo = porSlug.get(slug);
      // El siguiente viejo sin usar, no antiguos.shift(): si una corrida anterior se
      // corto a medias, ya no quedan 8 y el indice dejaria viejos sin renombrar.
      const viejo = mismo === undefined ? antiguos.shift() : undefined;

      if (mismo !== undefined) {
        resultado.actualizados += 1;
        if (!enSeco) await prisma.brute.update({ where: { id: mismo.id }, data: reglas });
      } else if (viejo !== undefined) {
        resultado.renombrados += 1;
        resultado.cambios.push({ de: viejo.name, a: name });
        if (!enSeco) {
          await prisma.brute.update({ where: { id: viejo.id }, data: { ...reglas, ...identidad } });
        }
      } else {
        resultado.creados += 1;
        resultado.cambios.push({ de: '(nuevo)', a: name });
        if (!enSeco) await prisma.brute.create({ data: { ...reglas, ...identidad, isBot: true } });
      }
    }
  }

  return resultado;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const enSeco = process.argv.includes('--en-seco');
  const r = await sembrarBots({ enSeco });
  if (enSeco) for (const c of r.cambios) console.log(`${c.de} -> ${c.a}`);
  console.log(
    `bots${enSeco ? ' (en seco)' : ''}: ${r.creados} creados, ${r.renombrados} renombrados, ` +
      `${r.actualizados} puestos al dia (${BOTS_POR_NIVEL} por nivel, niveles 1-${BOT_NIVEL_MAX})`,
  );
  await prisma.$disconnect();
}
