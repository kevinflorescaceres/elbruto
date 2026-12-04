import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from './db.js';
import { sembrarBots } from './seed.js';
import { TRUNCATE_ALL } from './testing.js';

const filaMinima = (name: string, slug: string, isBot: boolean) => ({
  name,
  slug,
  isBot,
  level: 1,
  endurance: 3,
  strength: 3,
  agility: 3,
  speed: 3,
  appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('sembrarBots', () => {
  it('crea bots con nombre sin numero de nivel', async () => {
    const r = await sembrarBots({ niveles: 1 });
    expect(r.creados).toBe(8);
    const bots = await prisma.brute.findMany({ where: { isBot: true } });
    expect(bots).toHaveLength(8);
    expect(bots.map((b) => b.name)).toContain('Choro del Cerro');
    for (const b of bots) expect(b.name).not.toMatch(/\d/);
  });

  it('renombra los bots viejos conservando id y peleas', async () => {
    const viejo = await prisma.brute.create({
      data: filaMinima('Zurdo de la Cava 1', 'zurdo-de-la-cava-1', true),
    });
    const jugador = await prisma.brute.create({ data: filaMinima('Jugador', 'jugador', false) });
    await prisma.fight.create({
      data: {
        bruteAId: jugador.id,
        bruteBId: viejo.id,
        winnerId: viejo.id,
        seed: 1,
        engineVersion: 1,
        snapshotA: {},
        snapshotB: {},
        log: [],
      },
    });

    const r = await sembrarBots({ niveles: 1 });
    expect(r).toMatchObject({ renombrados: 1, creados: 7, actualizados: 0 });

    const fila = await prisma.brute.findUniqueOrThrow({ where: { id: viejo.id } });
    expect(fila.slug).not.toBe('zurdo-de-la-cava-1');
    expect(fila.name).not.toMatch(/\d/);
    expect(await prisma.fight.count({ where: { bruteBId: viejo.id } })).toBe(1);
  });

  it('un jugador con el nombre de un bot se lo queda; el bot toma otro apodo', async () => {
    await prisma.brute.create({ data: filaMinima('Choro del Cerro', 'choro-del-cerro', false) });
    await sembrarBots({ niveles: 1 });
    const choros = await prisma.brute.findMany({
      where: { isBot: true, name: { startsWith: 'Choro' } },
    });
    expect(choros.map((c) => c.name)).toEqual(['Choro de la Chimba']);
  });

  it('es idempotente', async () => {
    await sembrarBots({ niveles: 1 });
    const antes = (await prisma.brute.findMany({ orderBy: { id: 'asc' } })).map((b) => b.slug);
    const r = await sembrarBots({ niveles: 1 });
    expect(r).toMatchObject({ creados: 0, renombrados: 0, actualizados: 8 });
    const despues = (await prisma.brute.findMany({ orderBy: { id: 'asc' } })).map((b) => b.slug);
    expect(despues).toEqual(antes);
  });

  it('una corrida cortada a medias se retoma sin crear de mas', async () => {
    // Los 4 primeros ya renombrados; quedan 4 viejos.
    const filas: [string, string][] = [
      ['Choro del Cerro', 'choro-del-cerro'],
      ['Bacán de la Chimba', 'bacan-de-la-chimba'],
      ['Seco del Puerto', 'seco-del-puerto'],
      ['Picante de la Vega', 'picante-de-la-vega'],
      ['Zurdo de la Cava 1', 'zurdo-de-la-cava-1'],
      ['Chirlo el Rufo 1', 'chirlo-el-rufo-1'],
      ['Pelon el Jaque 1', 'pelon-el-jaque-1'],
      ['Zurdo el Gallo 1', 'zurdo-el-gallo-1'],
    ];
    for (const [name, slug] of filas)
      await prisma.brute.create({ data: filaMinima(name, slug, true) });

    const r = await sembrarBots({ niveles: 1 });
    expect(r).toMatchObject({ creados: 0, renombrados: 4, actualizados: 4 });
    expect(await prisma.brute.count({ where: { isBot: true } })).toBe(8);
  });

  it('en seco no escribe', async () => {
    const r = await sembrarBots({ niveles: 1, enSeco: true });
    expect(r.cambios).toHaveLength(8);
    expect(await prisma.brute.count()).toBe(0);
  });
});
