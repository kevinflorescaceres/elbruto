/**
 * Criterio de "listo" de la Fase 2: crear un luchador, pelear, subir de nivel y
 * ver el combate, solo con llamadas HTTP.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RANGOS_APARIENCIA, SKILLS, xpForLevel } from '@camorra/engine';
import { NAME_MAX, NAME_MIN, NAME_PATTERN } from '@camorra/shared';
import { buildApp } from './app.js';
import { FEEDBACK_POR_HORA, REPORTES_POR_HORA } from './routes.js';
import { ayerDeJuego, prisma } from './db.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

let app: FastifyInstance;
const carpetaRegistro = mkdtempSync(join(tmpdir(), 'mejoras-'));

/** Crea un luchador en su propio navegador. */
async function newFighter(
  prefix: string,
): Promise<{ browser: Browser; slug: string; claim: string }> {
  const browser = new Browser(app);
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefix), gender: 'male' });
  expect(res.status).toBe(201);
  return { browser, slug: res.body.brute.slug, claim: res.body.claimUrl.split('/').pop() };
}

/** Manda el registro de mejoras a un archivo propio, y devuelve como leer sus lineas. */
function registroDeMejoras(): () => any[] {
  const archivo = join(carpetaRegistro, `${unique('registro')}.jsonl`);
  vi.stubEnv('LOG_MEJORAS', archivo);
  return () =>
    existsSync(archivo)
      ? readFileSync(archivo, 'utf8')
          .trimEnd()
          .split('\n')
          .map((l) => JSON.parse(l))
      : [];
}

/** Un bot del nivel pedido; devuelve su slug. */
async function crearBot(slug: string, level: number): Promise<string> {
  await prisma.brute.create({
    data: {
      name: slug,
      slug,
      isBot: true,
      level,
      endurance: 3,
      strength: 3,
      agility: 3,
      speed: 3,
      appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
    },
  });
  return slug;
}

beforeAll(async () => {
  // Los tests comparten IP: los limites reales se prueban aparte, mas abajo.
  app = await buildApp({ globalLimit: 100_000, createLimit: 100_000 });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
  rmSync(carpetaRegistro, { recursive: true });
});

afterEach(() => vi.unstubAllEnvs());

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

describe('creacion de luchadores', () => {
  it('crea, devuelve enlace de recuperacion y lo lista en /me', async () => {
    const { browser, slug } = await newFighter('camorrista');

    const me = await browser.call('GET', '/api/me');
    expect(me.body.brutes).toHaveLength(1);
    expect(me.body.brutes[0].slug).toBe(slug);
    expect(me.body.brutes[0].level).toBe(1);
    expect(me.body.brutes[0].fightsLeftToday).toBe(6);
  });

  it('el nombre que propone se puede crear tal cual', async () => {
    const browser = new Browser(app);
    const propuesto = await browser.call('GET', '/api/nombres/propuesto');
    expect(propuesto.status).toBe(200);
    const res = await browser.call('POST', '/api/brutes', {
      name: propuesto.body.name,
      gender: 'female',
    });
    expect(res.status).toBe(201);
    expect(res.body.brute.name).toBe(propuesto.body.name);
  });

  it('rechaza nombres repetidos, mal formados y bloqueados', async () => {
    const browser = new Browser(app);
    await browser.call('POST', '/api/brutes', { name: 'Chirlo Choro', gender: 'male' });

    expect(
      (await browser.call('POST', '/api/brutes', { name: 'chirlo choro', gender: 'male' })).status,
    ).toBe(409);
    expect(
      (await browser.call('POST', '/api/brutes', { name: 'el puta amo', gender: 'male' })).status,
    ).toBe(400);
  });

  it('el mismo nombre dos veces a la vez da un 201 y un 409, no un 500', async () => {
    const name = unique('gemelo');
    const res = await Promise.all(
      [0, 1].map(() => new Browser(app).call('POST', '/api/brutes', { name, gender: 'male' })),
    );
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('crear sin sexo da 400 con mensaje en espanol y no crea nada', async () => {
    const browser = new Browser(app);
    const res = await browser.call('POST', '/api/brutes', { name: 'Sin Sexo' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Elige si es hombre o mujer.');
    expect((await browser.call('GET', '/api/brutes/sin-sexo')).status).toBe(404);
  });

  it.each(['otro', '', 3])('un sexo que no existe (%j) da 400', async (gender) => {
    const res = await new Browser(app).call('POST', '/api/brutes', {
      name: 'Sexo Raro',
      gender,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Elige si es hombre o mujer.');
  });

  it('crear una luchadora la guarda y la devuelve como mujer', async () => {
    const browser = new Browser(app);
    const res = await browser.call('POST', '/api/brutes', {
      name: 'Rosca la Brava',
      gender: 'female',
    });
    expect(res.status).toBe(201);
    expect(res.body.brute.appearance.gender).toBe('female');

    const ficha = await browser.call('GET', '/api/brutes/rosca-la-brava');
    expect(ficha.body.appearance.gender).toBe('female');
  });

  it('fija el limite de longitud en NAME_MIN y NAME_MAX', async () => {
    const browser = new Browser(app);
    const largo = 'x'.repeat(NAME_MAX);

    // Justo por debajo y justo por encima fallan; los extremos validos pasan.
    expect(
      (
        await browser.call('POST', '/api/brutes', {
          name: 'x'.repeat(NAME_MIN - 1),
          gender: 'male',
        })
      ).status,
    ).toBe(400);
    expect(
      (await browser.call('POST', '/api/brutes', { name: largo + 'x', gender: 'male' })).status,
    ).toBe(400);
    expect(
      (await browser.call('POST', '/api/brutes', { name: 'x'.repeat(NAME_MIN), gender: 'male' }))
        .status,
    ).toBe(201);
    expect(
      (await browser.call('POST', '/api/brutes', { name: largo, gender: 'male' })).status,
    ).toBe(201);
  });

  it('el perfil es publico pero pelear no lo es', async () => {
    const { slug } = await newFighter('publico');
    const rival = await newFighter('rival');

    const otro = new Browser(app);
    expect((await otro.call('GET', `/api/brutes/${slug}`)).status).toBe(200);
    expect((await otro.call('GET', `/api/brutes/${slug}/opponents`)).status).toBe(403);
    expect(
      (await otro.call('POST', `/api/brutes/${slug}/fights`, { opponentSlug: rival.slug })).status,
    ).toBe(403);
  });

  it('el enlace de recuperacion mueve el luchador a otro navegador', async () => {
    const { claim, slug } = await newFighter('perdido');

    const otro = new Browser(app);
    const res = await otro.call('POST', '/api/claim', { token: claim });
    expect(res.status).toBe(200);
    expect(res.body.brute.slug).toBe(slug);
    expect((await otro.call('GET', '/api/me')).body.brutes).toHaveLength(1);
  });

  it('reclamar cambia el enlace: el viejo deja de valer y el nuevo lo recibe quien reclama', async () => {
    const { browser, claim } = await newFighter('rotado');
    const otro = new Browser(app);
    const res = await otro.call('POST', '/api/claim', { token: claim });
    expect(res.body.claimUrl).toMatch(/^\/claim\/[\w-]+$/);
    // Quien tenia el enlace viejo ya no puede llevarselo de vuelta.
    expect((await browser.call('POST', '/api/claim', { token: claim })).status).toBe(404);
    const nuevo = res.body.claimUrl.split('/').pop();
    expect((await browser.call('POST', '/api/claim', { token: nuevo })).status).toBe(200);
  });

  it('un peleon que esta en una cuenta no sale de ella con su enlace', async () => {
    const { browser, claim, slug } = await newFighter('guardado');
    await prisma.keeper.updateMany({
      where: { brutes: { some: { slug } } },
      data: { email: 'k@x.cl', passwordHash: 'x' },
    });
    const otro = new Browser(app);
    const vista = await otro.call('GET', `/api/claim/${claim}`);
    expect(vista.body.enCuenta).toBe(true);
    const res = await otro.call('POST', '/api/claim', { token: claim });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Ese peleón está en una cuenta. Entra en ella para jugarlo.');
    expect((await browser.call('GET', '/api/me')).body.brutes).toHaveLength(1);
  });

  it('abrir el enlace de recuperacion no mueve el luchador: solo lo ensena', async () => {
    const { browser, claim, slug } = await newFighter('quieto');

    const otro = new Browser(app);
    const vista = await otro.call('GET', `/api/claim/${claim}`);
    expect(vista.status).toBe(200);
    expect(vista.body.brute.slug).toBe(slug);
    expect(vista.body.tuyo).toBe(false);
    expect((await otro.call('GET', '/api/me')).body.brutes).toHaveLength(0);
    expect((await browser.call('GET', '/api/me')).body.brutes).toHaveLength(1);

    expect((await browser.call('GET', `/api/claim/${claim}`)).body.tuyo).toBe(true);
    expect((await otro.call('GET', '/api/claim/noexiste')).status).toBe(404);
  });
});

describe('ciclo completo', () => {
  it('la arena pone a los jugadores por delante de los bots', async () => {
    // El juego es pelear con otros jugadores; los bots estan de relleno.
    const mine = await newFighter('buscador');
    const humanos = [await newFighter('vecino'), await newFighter('vecina')];

    for (let i = 0; i < 8; i++) {
      await prisma.brute.create({
        data: {
          name: `Bot Relleno ${i}`,
          slug: `bot-relleno-${i}`,
          isBot: true,
          level: 1,
          endurance: 3,
          strength: 3,
          agility: 3,
          speed: 3,
          appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
        },
      });
    }

    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    expect(res.status).toBe(200);

    const slugs: string[] = res.body.opponents.map((o: any) => o.slug);
    const primerBot = res.body.opponents.findIndex((o: any) => o.isBot);
    for (const humano of humanos) {
      const donde = slugs.indexOf(humano.slug);
      expect(donde, `${humano.slug} no aparece`).toBeGreaterThanOrEqual(0);
      if (primerBot >= 0) expect(donde).toBeLessThan(primerBot);
    }
  });

  it('solo=bots devuelve solo bots aunque haya jugadores', async () => {
    const mine = await newFighter('cazabots');
    for (let i = 0; i < 6; i++) await newFighter(`humano${i}`);
    for (let i = 0; i < 3; i++) {
      await prisma.brute.create({
        data: {
          name: `Bot Sparring ${i}`,
          slug: `bot-sparring-${i}`,
          isBot: true,
          level: 1,
          endurance: 3,
          strength: 3,
          agility: 3,
          speed: 3,
          appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
        },
      });
    }

    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents?solo=bots`);
    expect(res.status).toBe(200);
    expect(res.body.opponents).toHaveLength(3);
    expect(res.body.opponents.every((o: any) => o.isBot)).toBe(true);

    // Sin el parametro, la lista de siempre: los seis humanos llenan los seis huecos.
    const normal = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    expect(normal.body.opponents.some((o: any) => o.isBot)).toBe(false);
  });

  it('los gigantes solo salen en su pestana', async () => {
    const mine = await newFighter('pequeno');
    for (let i = 0; i < 8; i++) await crearBot(`bot-llano-${i}`, 1);
    const gigantes = [await crearBot('bot-gigante-3', 3), await crearBot('bot-gigante-4', 4)];
    await crearBot('bot-inalcanzable', 5);

    for (const solo of ['', '?solo=bots']) {
      const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents${solo}`);
      expect(res.body.opponents).toHaveLength(6);
      expect(res.body.opponents.every((o: any) => o.level <= 2)).toBe(true);
    }

    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents?solo=gigantes`);
    expect(res.status).toBe(200);
    expect(res.body.opponents.map((o: any) => o.slug).sort()).toEqual(gigantes);
  });

  it('los gigantes ponen delante a la gente y no repiten en otra tanda', async () => {
    const mine = await newFighter('chico');
    for (let i = 0; i < 8; i++) await crearBot(`bot-gigante-${i}`, 3);
    const humano = await newFighter('gigantona');
    await prisma.brute.update({ where: { slug: humano.slug }, data: { level: 3 } });

    const url = `/api/brutes/${mine.slug}/opponents?solo=gigantes`;
    const primera = await mine.browser.call('GET', url);
    const vistos: string[] = primera.body.opponents.map((o: any) => o.slug);
    expect(vistos).toHaveLength(6);
    expect(vistos[0]).toBe(humano.slug);

    const otra = await mine.browser.call('GET', `${url}&excluir=${vistos.join(',')}`);
    const nuevos: string[] = otra.body.opponents.map((o: any) => o.slug);
    expect(nuevos).toHaveLength(3);
    expect(nuevos.filter((s) => vistos.includes(s))).toEqual([]);
  });

  it('buscar encuentra por nombre a cualquiera que se pueda atacar', async () => {
    const mine = await newFighter('sabueso');
    const persona = await newFighter('matasiete');
    await crearBot('don-matasiete', 1);
    await crearBot('matasiete-gigante', 3);
    await crearBot('matasiete-lejano', 9);
    await crearBot('otro-cualquiera', 1);

    const buscar = async (texto: string): Promise<string[]> => {
      const res = await mine.browser.call(
        'GET',
        `/api/brutes/${mine.slug}/opponents?buscar=${encodeURIComponent(texto)}`,
      );
      expect(res.status).toBe(200);
      return res.body.opponents.map((o: any) => o.slug);
    };
    // Primero los que empiezan asi, y entre ellos la gente. El lejano no se puede atacar.
    expect(await buscar(' MÁTAsiete ')).toEqual([
      persona.slug,
      'matasiete-gigante',
      'don-matasiete',
    ]);
    expect(await buscar(mine.slug)).toEqual([]);
    expect(await buscar('%')).toEqual([]);
  });

  it('otra tanda no repite a nadie', async () => {
    const mine = await newFighter('curioso');
    for (let i = 0; i < 14; i++) await crearBot(`bot-llano-${i}`, 1);
    await crearBot('bot-gigante', 3);

    const primera = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    const vistos: string[] = primera.body.opponents.map((o: any) => o.slug);
    const otra = await mine.browser.call(
      'GET',
      `/api/brutes/${mine.slug}/opponents?excluir=${vistos.join(',')}`,
    );
    expect(otra.status).toBe(200);
    expect(otra.body.opponents).toHaveLength(6);
    const nuevos: string[] = otra.body.opponents.map((o: any) => o.slug);
    expect(nuevos.filter((s) => vistos.includes(s))).toEqual([]);
    expect(otra.body.opponents.some((o: any) => o.level >= 3)).toBe(false);
  });

  it('cuando no queda nadie, la tanda viene vacia', async () => {
    const mine = await newFighter('agotado');
    const bots = [];
    for (let i = 0; i < 4; i++) bots.push(await crearBot(`bot-llano-${i}`, 1));

    const res = await mine.browser.call(
      'GET',
      `/api/brutes/${mine.slug}/opponents?excluir=${bots.join(',')}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.opponents).toEqual([]);
  });

  it('otra tanda de bots sigue siendo solo bots', async () => {
    const mine = await newFighter('sparring');
    for (let i = 0; i < 3; i++) await newFighter(`gente${i}`);
    const bots = [];
    for (let i = 0; i < 8; i++) bots.push(await crearBot(`bot-llano-${i}`, 1));

    const res = await mine.browser.call(
      'GET',
      `/api/brutes/${mine.slug}/opponents?solo=bots&excluir=${bots.slice(0, 6).join(',')}`,
    );
    expect(res.body.opponents.map((o: any) => o.slug).sort()).toEqual(bots.slice(6).sort());
  });

  it('demasiados excluidos es 400', async () => {
    const mine = await newFighter('pesado');
    const muchos = Array.from({ length: 121 }, (_, i) => `x${i}`).join(',');
    const res = await mine.browser.call(
      'GET',
      `/api/brutes/${mine.slug}/opponents?excluir=${muchos}`,
    );
    expect(res.status).toBe(400);
  });

  it('solo con otro valor es 400', async () => {
    const mine = await newFighter('raro');
    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents?solo=gente`);
    expect(res.status).toBe(400);
  });

  it('se puede desafiar a alguien que no salio en la arena', async () => {
    // Es lo que permite el boton de Desafiar en la ficha ajena.
    const mine = await newFighter('retador');
    const lejano = await newFighter('retado');
    // Se rellena la arena de bots para que el rival casi seguro no salga.
    for (let i = 0; i < 12; i++) {
      await prisma.brute.create({
        data: {
          name: `Bot Estorbo ${i}`,
          slug: `bot-estorbo-${i}`,
          isBot: true,
          level: 1,
          endurance: 3,
          strength: 3,
          agility: 3,
          speed: 3,
          appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
        },
      });
    }

    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: lejano.slug,
    });
    expect(res.status).toBe(200);
    expect(res.body.fightId).toBeTruthy();
  });

  it('la XP de ganar depende de lo que te saca el rival', async () => {
    const mine = await newFighter('cazador');
    const gigante = await newFighter('gigante');
    await prisma.brute.update({ where: { slug: gigante.slug }, data: { level: 3 } });

    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: gigante.slug,
    });
    expect(res.status).toBe(200);
    expect(res.body.xpGained).toBe(res.body.won ? 5 : 2);
  });

  it('pelea, gana XP, sube de nivel, elige mejora y ve la repeticion', async () => {
    const mine = await newFighter('mio');
    const theirs = await newFighter('suyo');

    const opponents = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    expect(opponents.status).toBe(200);
    expect(opponents.body.opponents.map((o: any) => o.slug)).toContain(theirs.slug);

    // Contra uno de su nivel perder da 2 XP y ganar 3: 3 peleas suben de nivel pase lo que pase.
    let leveled = false;
    let lastFightId = '';
    for (let i = 0; i < 3 && !leveled; i++) {
      const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
        opponentSlug: theirs.slug,
      });
      expect(res.status).toBe(200);
      expect(res.body.xpGained).toBe(res.body.won ? 3 : 2);
      expect(res.body.xpExtra).toBe(0);
      lastFightId = res.body.fightId;
      leveled = res.body.leveledUp;
    }
    expect(leveled).toBe(true);

    // Con una mejora pendiente no se puede pelear.
    const blocked = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });
    expect(blocked.status).toBe(409);

    const pending = await mine.browser.call('GET', `/api/brutes/${mine.slug}/level-up`);
    expect(pending.status).toBe(200);
    expect(pending.body.options).toHaveLength(2);

    const applied = await mine.browser.call('POST', `/api/brutes/${mine.slug}/level-up`, {
      choiceIndex: 1,
      // Por si la mejora es un arma: sale del nombre, que es al azar.
      puntoMejora: 'speed',
    });
    expect(applied.status).toBe(200);
    expect(applied.body.brute.level).toBe(2);
    expect(applied.body.brute.pendingLevelUp).toBe(false);

    // La repeticion es publica y trae todo lo necesario para animarla.
    const replay = await new Browser(app).call('GET', `/api/fights/${lastFightId}`);
    expect(replay.status).toBe(200);
    expect(replay.body.log[0].type).toBe('start');
    expect(replay.body.log.at(-1).type).toBe('end');
    expect(['A', 'B']).toContain(replay.body.winner);
    expect(replay.body.snapshotA.slug).toBe(mine.slug);

    const history = await new Browser(app).call('GET', `/api/brutes/${mine.slug}/fights`);
    expect(history.body.fights.length).toBeGreaterThan(0);
    expect(history.body.fights[0].opponent.slug).toBe(theirs.slug);
  });

  /** Lo deja a un paso de subir desde `level` y pelea: gane o pierda, sube. */
  async function subirDesde(level: number, weapons: string[]) {
    const yo = await newFighter('armado');
    const rival = await newFighter('saco');
    const antes = await prisma.brute.update({
      where: { slug: yo.slug },
      data: { level, xp: xpForLevel(level) - 1, weapons },
    });
    await prisma.brute.update({ where: { slug: rival.slug }, data: { level } });
    const res = await yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, {
      opponentSlug: rival.slug,
    });
    expect(res.body.leveledUp).toBe(true);
    const mejora = await yo.browser.call('GET', `/api/brutes/${yo.slug}/level-up`);
    return { yo, antes, mejora: mejora.body, url: `/api/brutes/${yo.slug}/level-up` };
  }
  const suma = (b: Record<'endurance' | 'strength' | 'agility' | 'speed', number>) =>
    b.endurance + b.strength + b.agility + b.speed;

  it('al llegar a nivel 3 recibe un arma, ya puesta, y elige qué sube', async () => {
    const { yo, antes, mejora, url } = await subirDesde(2, []);
    const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    expect(mejora.recibida).toBeTruthy();
    expect(mejora.armas).toEqual([]);
    expect(ahora.weapons).toEqual([mejora.recibida]);
    expect(suma(ahora)).toBe(suma(antes));

    // Sin decir que sube no se gasta nada.
    expect((await yo.browser.call('POST', url, { choiceIndex: 0 })).status).toBe(400);
    const { gains } = mejora.options[0];
    const res = await yo.browser.call('POST', url, { choiceIndex: 0, puntoArma: 'agility' });
    expect(res.status).toBe(200);
    expect(res.body.brute.weapons).toEqual([mejora.recibida]);
    expect(res.body.brute.agility).toBe(antes.agility + 1 + (gains.agility ?? 0));
    expect(suma(res.body.brute)).toBe(suma(antes) + 4);
  });

  it('al llegar a nivel 5 elige arma y mejora a la vez, y sin arma no se gasta nada', async () => {
    const { yo, antes, mejora, url } = await subirDesde(4, ['porra']);
    expect(mejora.recibida).toBeNull();
    expect(mejora.armas).toHaveLength(2);

    const sinArma = await yo.browser.call('POST', url, { choiceIndex: 0 });
    expect(sinArma.status).toBe(400);
    expect((await yo.browser.call('GET', url)).status).toBe(200);

    const sinPunto = await yo.browser.call('POST', url, { choiceIndex: 0, armaIndex: 1 });
    expect(sinPunto.status).toBe(400);

    const cuerpo = { choiceIndex: 0, armaIndex: 1, puntoArma: 'speed' };
    const hecho = await yo.browser.call('POST', url, cuerpo);
    expect(hecho.status).toBe(200);
    const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    expect(ahora.weapons).toEqual(['porra', mejora.armas[1]]);
    // Tres de la mejora y uno del arma, que es la segunda.
    expect(suma(ahora)).toBe(suma(antes) + 4);
    expect(ahora.speed).toBeGreaterThan(antes.speed);
    expect((await yo.browser.call('POST', url, cuerpo)).status).toBe(404);
  });

  describe('el registro de mejoras elegidas', () => {
    it('anota lo ofrecido y lo elegido, y nada si se rechaza', async () => {
      const registro = registroDeMejoras();
      const { yo, antes, mejora, url } = await subirDesde(4, ['porra']);
      expect((await yo.browser.call('POST', url, { choiceIndex: 0 })).status).toBe(400);
      expect(registro()).toEqual([]);

      const cuerpo = { choiceIndex: 0, armaIndex: 1, puntoArma: 'speed' };
      expect((await yo.browser.call('POST', url, cuerpo)).status).toBe(200);
      expect(registro()).toHaveLength(1);
      expect(registro()[0]).toMatchObject({
        tipo: 'mejora',
        slug: yo.slug,
        nivel: 5,
        opciones: mejora.options,
        elegida: mejora.options[0],
        armas: mejora.armas,
        arma: mejora.armas[1],
        puntoArma: 'speed',
        antes: { weapons: ['porra'], speed: antes.speed },
      });
    });

    it('si no puede escribir, la mejora se aplica igual', async () => {
      vi.stubEnv('LOG_MEJORAS', join(carpetaRegistro, 'no-existe', 'mejoras.jsonl'));
      const { yo, url } = await subirDesde(2, []);
      const cuerpo = { choiceIndex: 0, puntoArma: 'agility' };
      expect((await yo.browser.call('POST', url, cuerpo)).status).toBe(200);
      expect((await yo.browser.call('GET', url)).status).toBe(404);
    });
  });

  it('el historial dice quien ataco', async () => {
    const mine = await newFighter('atacante');
    const theirs = await newFighter('defensor');
    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });
    expect(res.status).toBe(200);

    const mio = await new Browser(app).call('GET', `/api/brutes/${mine.slug}/fights`);
    const suyo = await new Browser(app).call('GET', `/api/brutes/${theirs.slug}/fights`);
    expect(mio.body.fights[0].atacaste).toBe(true);
    expect(suyo.body.fights[0].atacaste).toBe(false);
  });

  it('el historial dice la racha que corto una derrota, del lado de cada uno', async () => {
    const mine = await newFighter('cortador');
    const theirs = await newFighter('cortado');
    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });
    expect(res.status).toBe(200);
    const fight = await prisma.fight.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });
    // Gana el atacante: al defensor se le corta su racha de 6; la del atacante no cuenta.
    await prisma.fight.update({
      where: { id: fight.id },
      data: { winnerId: fight.bruteAId, rachaAntesA: 9, rachaAntesB: 6 },
    });

    const mio = await new Browser(app).call('GET', `/api/brutes/${mine.slug}/fights`);
    const suyo = await new Browser(app).call('GET', `/api/brutes/${theirs.slug}/fights`);
    expect(mio.body.fights[0].rachaCortada).toBeNull();
    expect(suyo.body.fights[0].rachaCortada).toBe(6);
  });

  it('el record se apunta a los dos luchadores', async () => {
    const mine = await newFighter('marcador');
    const theirs = await newFighter('contrario');

    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });
    const a = (await new Browser(app).call('GET', `/api/brutes/${mine.slug}`)).body;
    const b = (await new Browser(app).call('GET', `/api/brutes/${theirs.slug}`)).body;

    expect(a.wins + a.losses).toBe(1);
    expect(b.wins + b.losses).toBe(1);
    expect(a.wins).toBe(res.body.won ? 1 : 0);
    expect(b.wins).toBe(res.body.won ? 0 : 1);
  });

  it('corta a las 6 peleas diarias', async () => {
    const mine = await newFighter('cansado');
    const theirs = await newFighter('paciente');
    // A nivel 10 seis peleas no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.updateMany({ data: { level: 10 } });
    const fight = () =>
      mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, { opponentSlug: theirs.slug });

    for (let i = 0; i < 6; i++) expect((await fight()).status).toBe(200);

    const profile = (await new Browser(app).call('GET', `/api/brutes/${mine.slug}`)).body;
    expect(profile.fightsLeftToday).toBe(0);

    const extra = await fight();
    expect(extra.status).toBe(429);
  });

  it('peleas en paralelo no pasan del limite diario ni pierden la cuenta', async () => {
    const mine = await newFighter('ansioso');
    const theirs = await newFighter('sufrido');
    const peleas = await Promise.all(
      Array.from({ length: 12 }, () =>
        mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
          opponentSlug: theirs.slug,
        }),
      ),
    );
    expect(peleas.every((r) => [200, 409, 429].includes(r.status))).toBe(true);

    const row = await prisma.brute.findUniqueOrThrow({ where: { slug: mine.slug } });
    const hechas = await prisma.fight.count({ where: { bruteAId: row.id } });
    expect(hechas).toBe(peleas.filter((r) => r.status === 200).length);
    expect(hechas).toBeLessThanOrEqual(6);
    expect(row.fightsToday).toBe(hechas);
  });

  it('se puede atacar hasta tres niveles arriba', async () => {
    const mine = await newFighter('osado');
    const grande = await newFighter('grandote');
    await prisma.brute.update({ where: { slug: grande.slug }, data: { level: 4 } });

    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: grande.slug,
    });
    expect(res.status).toBe(200);
  });

  it('no se puede atacar cuatro arriba ni dos abajo', async () => {
    const mine = await newFighter('medido');
    const rival = await newFighter('fuera');
    await prisma.brute.update({ where: { slug: rival.slug }, data: { level: 5 } });
    const arriba = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: rival.slug,
    });
    expect(arriba.status).toBe(400);

    await prisma.brute.update({ where: { slug: mine.slug }, data: { level: 5 } });
    await prisma.brute.update({ where: { slug: rival.slug }, data: { level: 3 } });
    const abajo = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: rival.slug,
    });
    expect(abajo.status).toBe(400);
  });

  it('rechaza oponentes de nivel lejano y a uno mismo', async () => {
    const mine = await newFighter('exigente');
    await prisma.brute.update({ where: { slug: mine.slug }, data: { level: 10 } });
    const lejano = await newFighter('lejano');

    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: lejano.slug,
    });
    expect(res.status).toBe(400);

    const yo = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: mine.slug,
    });
    expect(yo.status).toBe(400);
  });

  it('no deja pelear contra otro peleon propio', async () => {
    const { browser, slug } = await newFighter('uno');
    const otro = await browser.call('POST', '/api/brutes', { name: unique('dos'), gender: 'male' });
    const res = await browser.call('POST', `/api/brutes/${slug}/fights`, {
      opponentSlug: otro.body.brute.slug,
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No puedes pelear contra tus propios peleones');
  });
});

describe('anti-abuso', () => {
  it('corta la creacion de luchadores por IP', async () => {
    const limited = await buildApp({ createLimit: 2 });
    const post = (name: string) =>
      limited.inject({ method: 'POST', url: '/api/brutes', payload: { name, gender: 'male' } });

    expect((await post(unique('cupo'))).statusCode).toBe(201);
    expect((await post(unique('cupo'))).statusCode).toBe(201);
    const cortado = await post(unique('cupo'));
    expect(cortado.statusCode).toBe(429);
    // El jugador lo lee tal cual: en espanol, no el mensaje del plugin.
    expect(cortado.json().error).toBe(
      'Demasiados intentos seguidos. Espera un rato y vuelve a probar.',
    );

    await limited.close();
  });
});

describe('detras de un proxy', () => {
  it('sin TRUST_PROXY no se hace caso a X-Forwarded-For', async () => {
    // Si se creyera a ciegas, cualquiera se saltaria el limite cambiando la cabecera.
    const suyo = await buildApp({ createLimit: 1 });
    const crear = (ip: string) =>
      suyo.inject({
        method: 'POST',
        url: '/api/brutes',
        payload: { name: `proxy ${Math.random().toString(36).slice(2, 7)}`, gender: 'male' },
        headers: { 'x-forwarded-for': ip },
      });

    expect((await crear('1.1.1.1')).statusCode).toBe(201);
    expect((await crear('2.2.2.2')).statusCode).toBe(429);
    await suyo.close();
  });

  it('con rangos de confianza, la IP es la primera de la cadena que no es de un proxy', async () => {
    // Como en produccion: 127.0.0.1 hace de kamal-proxy y 173.245.48.0/20 es un borde de
    // Cloudflare. La cadena se lee de derecha a izquierda hasta salir de los rangos.
    const antes = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = '127.0.0.1,173.245.48.0/20';
    const suyo = await buildApp({ createLimit: 1 });
    // Asignar undefined guardaria el texto "undefined", y los buildApp de despues fallarian.
    if (antes === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = antes;
    const crear = (cadena: string) =>
      suyo.inject({
        method: 'POST',
        url: '/api/brutes',
        payload: { name: `rango ${Math.random().toString(36).slice(2, 7)}`, gender: 'male' },
        headers: { 'x-forwarded-for': cadena },
      });

    // Por Cloudflare: el jugador 9.9.9.9 y el borde 173.245.48.1.
    expect((await crear('9.9.9.9, 173.245.48.1')).statusCode).toBe(201);
    // El mismo jugador, falsificando una IP delante: Cloudflare la deja y anade la suya.
    expect((await crear('6.6.6.6, 9.9.9.9, 173.245.48.1')).statusCode).toBe(429);
    // Directo al VPS, sin Cloudflare, con la cabecera inventada: cuenta 9.9.9.9, no 7.7.7.7.
    expect((await crear('7.7.7.7, 9.9.9.9')).statusCode).toBe(429);
    // Otro jugador por Cloudflare tiene su propio cupo.
    expect((await crear('8.8.8.8, 173.245.48.1')).statusCode).toBe(201);
    await suyo.close();
  });
});

describe('metadatos para compartir', () => {
  // Solo aplica con el frontend construido; en desarrollo la web la sirve Vite.
  const construido = existsSync(resolve(import.meta.dirname, '../../web/dist/index.html'));

  it.runIf(construido)('el combate lleva titulo y descripcion propios', async () => {
    const mine = await newFighter('comparte');
    const theirs = await newFighter('rivalote');
    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });

    const page = await app.inject({ method: 'GET', url: `/fight/${res.body.fightId}` });
    expect(page.statusCode).toBe(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.body).toContain('og:title');
    expect(page.body).toContain('og:image');
    // Sin spoiler: la descripcion no revela quien gano.
    expect(page.body).toContain('Nivel 1 contra nivel 1. ¿Quién ganó?');
    expect(page.body).not.toContain('le gano a');
  });

  it.runIf(construido)('el combate trae su propia imagen', async () => {
    const mine = await newFighter('retratado');
    const theirs = await newFighter('posante');
    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });
    const page = await app.inject({ method: 'GET', url: `/fight/${res.body.fightId}` });
    expect(page.body).toContain(`/og/fight/${res.body.fightId}.png`);
  });

  it('la imagen de un combate es un PNG que se guarda para siempre', async () => {
    const mine = await newFighter('pintado');
    const theirs = await newFighter('pintora');
    const res = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: theirs.slug,
    });

    const img = await app.inject({ method: 'GET', url: `/og/fight/${res.body.fightId}.png` });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cache-control']).toContain('immutable');
    // Firma de PNG y su cabecera IHDR: 1200x630.
    expect(img.rawPayload.subarray(1, 4).toString()).toBe('PNG');
    expect(img.rawPayload.readUInt32BE(16)).toBe(1200);
    expect(img.rawPayload.readUInt32BE(20)).toBe(630);

    const nada = await app.inject({ method: 'GET', url: '/og/fight/no-existe.png' });
    expect(nada.statusCode).toBe(404);
  });

  it.runIf(construido)('el enlace de reclutar dice quien reta y trae su imagen', async () => {
    const mine = await newFighter('reclutador');
    const page = await app.inject({ method: 'GET', url: `/reclutar/${mine.slug}` });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('te reta');
    expect(page.body).toContain(`/og/reclutar/${mine.slug}.png`);

    const nadie = await app.inject({ method: 'GET', url: '/reclutar/no-existe' });
    expect(nadie.statusCode).toBe(404);
  });

  it('la imagen de reclutar se guarda un dia: el peleon puede cambiar', async () => {
    const mine = await newFighter('retador');
    const img = await app.inject({ method: 'GET', url: `/og/reclutar/${mine.slug}.png` });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cache-control']).toBe('public, max-age=86400');
    expect(img.rawPayload.readUInt32BE(16)).toBe(1200);

    const nadie = await app.inject({ method: 'GET', url: '/og/reclutar/no-existe.png' });
    expect(nadie.statusCode).toBe(404);
  });

  it('el tope de imagenes cuenta solo las que hay que dibujar', async () => {
    // Tres peleones nuevos: sus imagenes no estan dibujadas de antes.
    const slugs = await Promise.all(['tope uno', 'tope dos', 'tope tres'].map(newFighter));
    const limitada = await buildApp({ globalLimit: 100_000, createLimit: 100_000, ogLimit: 2 });
    try {
      const pedir = (url: string) => limitada.inject({ method: 'GET', url });
      // Lo que no existe no se dibuja: no gasta cupo.
      expect((await pedir('/og/fight/no-existe.png')).statusCode).toBe(404);
      const [a, b, c] = slugs.map((f) => `/og/b/${f.slug}.png`);
      expect((await pedir(a!)).statusCode).toBe(200);
      expect((await pedir(b!)).statusCode).toBe(200);
      const tercera = await pedir(c!);
      expect(tercera.statusCode).toBe(429);
      expect(tercera.headers['cache-control']).toBe('no-store');
      // La que ya esta dibujada sale aunque se haya agotado el cupo.
      expect((await pedir(a!)).statusCode).toBe(200);
    } finally {
      await limitada.close();
    }
  });

  it('la imagen de la ficha se guarda un dia y cambia con el peleon', async () => {
    const mine = await newFighter('fichado');
    const url = `/og/b/${mine.slug}.png`;
    const img = await app.inject({ method: 'GET', url });
    expect(img.statusCode).toBe(200);
    expect(img.headers['cache-control']).toBe('public, max-age=86400');
    expect(img.rawPayload.readUInt32BE(16)).toBe(1200);
  });

  it.runIf(construido)('la imagen va versionada y con texto alternativo', async () => {
    const mine = await newFighter('alternado');
    const page = await app.inject({ method: 'GET', url: `/b/${mine.slug}` });
    expect(page.body).toMatch(new RegExp(`/og/b/${mine.slug}\\.png\\?v=\\w+`));
    expect(page.body).toContain('og:image:alt');
    expect(page.body).toContain('en guardia.');

    const portada = await app.inject({ method: 'GET', url: '/' });
    expect(portada.body).toContain('/og.png"');
    expect(portada.body).toContain('con un chuzo');
  });

  it.runIf(construido)('la portada tambien lleva metadatos', async () => {
    // @fastify/static servia index.html en "/" y se saltaba la inyeccion.
    const page = await app.inject({ method: 'GET', url: '/' });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('og:site_name');
    expect(page.body).toContain('og:image');
  });

  it('ningun nombre aceptado puede llevar HTML', async () => {
    // El nombre acaba dentro de content="..." en la cabecera. La primera defensa
    // es el patron: si algun dia se amplia, este test cae y avisa.
    const browser = new Browser(app);
    for (const peligroso of ['ma"><script x', 'uno<b>dos', 'tres & cuatro', "cinco'seis"]) {
      const res = await browser.call('POST', '/api/brutes', { name: peligroso, gender: 'male' });
      expect(res.status).toBe(400);
    }
    for (const caracter of ['<', '>', '"', '&', "'", '/']) {
      expect(NAME_PATTERN.test(`nombre${caracter}malo`)).toBe(false);
    }
  });

  it.runIf(construido)('una ruta de api inexistente sigue devolviendo JSON', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/no-existe' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toHaveProperty('error');
  });
});

describe('historial de peleas', () => {
  it('un cursor que no es una pelea de ese peleon da 400, no 500', async () => {
    const { slug } = await newFighter('historia');
    const res = await new Browser(app).call('GET', `/api/brutes/${slug}/fights?cursor=no-existe`);
    expect(res.status).toBe(400);
  });
});

describe('razones para volver', () => {
  it('el ranking ordena por victorias, el nivel desempata, y deja fuera a los bots', async () => {
    const fuerte = await newFighter('mandamas');
    const flojo = await newFighter('novato');
    const medio = await newFighter('medio');
    await prisma.brute.update({ where: { slug: fuerte.slug }, data: { level: 3, wins: 40 } });
    await prisma.brute.update({ where: { slug: medio.slug }, data: { level: 5, wins: 4 } });
    await prisma.brute.update({ where: { slug: flojo.slug }, data: { level: 4, wins: 4 } });
    // Un bot de nivel muy alto no debe colarse en la tabla.
    await prisma.brute.create({
      data: {
        name: 'Bot Altisimo',
        slug: 'bot-altisimo',
        isBot: true,
        level: 30,
        endurance: 5,
        strength: 5,
        agility: 5,
        speed: 5,
        appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
      },
    });

    const res = await new Browser(app).call('GET', '/api/ranking');
    expect(res.status).toBe(200);

    const slugs = res.body.brutes.map((b: any) => b.slug);
    expect(slugs).not.toContain('bot-altisimo');
    expect(slugs).toEqual([fuerte.slug, medio.slug, flojo.slug]);
    for (const [i, slug] of slugs.entries())
      expect((await new Browser(app).call('GET', `/api/brutes/${slug}`)).body.rank).toBe(i + 1);
    expect(res.body.brutes[0].rank).toBe(1);
    const row = await prisma.brute.findUniqueOrThrow({ where: { slug: fuerte.slug } });
    expect(res.body.brutes[0].appearance).toEqual(row.appearance);
    expect(res.body.total).toBe(3);
  });

  it('la ficha trae el puesto y cuando vuelven las peleas', async () => {
    const mine = await newFighter('puesto');
    const perfil = (await new Browser(app).call('GET', `/api/brutes/${mine.slug}`)).body;

    expect(perfil.rank).toBeGreaterThan(0);
    // La proxima medianoche esta siempre por delante y dentro de 24 horas.
    const vuelta = new Date(perfil.nextResetAt).getTime();
    expect(vuelta).toBeGreaterThan(Date.now());
    expect(vuelta).toBeLessThanOrEqual(Date.now() + 24 * 3600 * 1000 + 1000);
  });

  it('a igualdad de nivel y victorias, la ficha da el mismo puesto que la lista', async () => {
    // Tres empatados: el ranking los ordena por antiguedad, y la ficha tambien.
    const empatados = [];
    for (const n of ['a', 'b', 'c']) empatados.push(await newFighter(`empate-${n}`));
    const lista = (await new Browser(app).call('GET', '/api/ranking?limit=100')).body.brutes as {
      slug: string;
      rank: number;
    }[];
    for (const { slug } of empatados) {
      const ficha = (await new Browser(app).call('GET', `/api/brutes/${slug}`)).body;
      expect(ficha.rank).toBe(lista.find((b) => b.slug === slug)?.rank);
    }
  });

  it('listar peleones no cuela el indice del array como puesto', async () => {
    // brutes.map(rowToProfile) pasaba el indice al segundo parametro y el
    // primero salia con puesto 0, que el esquema rechaza y tumba la portada.
    const browser = new Browser(app);
    await browser.call('POST', '/api/brutes', { name: 'Primero del Cupo', gender: 'male' });
    await browser.call('POST', '/api/brutes', { name: 'Segundo del Cupo', gender: 'male' });

    const me = await browser.call('GET', '/api/me');
    expect(me.status).toBe(200);
    expect(me.body.brutes).toHaveLength(2);
    for (const brute of me.body.brutes) expect(brute.rank).toBeNull();
  });

  it('un bot no tiene puesto en el ranking', async () => {
    await prisma.brute.create({
      data: {
        name: 'Bot Sin Puesto',
        slug: 'bot-sin-puesto',
        isBot: true,
        level: 3,
        endurance: 3,
        strength: 3,
        agility: 3,
        speed: 3,
        appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
      },
    });
    const perfil = (await new Browser(app).call('GET', '/api/brutes/bot-sin-puesto')).body;
    expect(perfil.rank).toBeNull();
  });
});

describe('pupilos', () => {
  it('reclutas hechos en otro navegador y traidos al propio no cuentan', async () => {
    const maestro = await newFighter('maestro');
    const fuera = new Browser(app);
    const creado = await fuera.call('POST', '/api/brutes', {
      name: unique('falso'),
      gender: 'male',
      masterSlug: maestro.slug,
    });
    expect((await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body.pupils).toBe(1);

    const token = creado.body.claimUrl.split('/').pop();
    expect((await maestro.browser.call('POST', '/api/claim', { token })).status).toBe(200);
    const perfil = (await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body;
    expect(perfil.pupils).toBe(0);
    expect(perfil.fightsLeftToday).toBe(6);
  });

  it('traer al maestro donde estan sus reclutas tampoco cuenta', async () => {
    const maestro = await newFighter('maestro');
    const recluta = new Browser(app);
    await recluta.call('POST', '/api/brutes', {
      name: unique('recluta'),
      gender: 'male',
      masterSlug: maestro.slug,
    });
    expect((await recluta.call('POST', '/api/claim', { token: maestro.claim })).status).toBe(200);
    expect((await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body.pupils).toBe(0);
  });

  it('reclutar da al maestro una pelea diaria mas', async () => {
    const maestro = await newFighter('maestro');
    const antes = (await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body;
    expect(antes.pupils).toBe(0);
    expect(antes.fightsLeftToday).toBe(6);

    // Otro navegador: otro duenio.
    const recluta = new Browser(app);
    const creado = await recluta.call('POST', '/api/brutes', {
      name: unique('recluta'),
      gender: 'male',
      masterSlug: maestro.slug,
    });
    expect(creado.status).toBe(201);
    expect(creado.body.brute.master.slug).toBe(maestro.slug);

    const despues = (await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body;
    expect(despues.pupils).toBe(1);
    expect(despues.fightsLeftToday).toBe(7);
  });

  it('cada dueño ve quienes son sus reclutas, y solo los suyos', async () => {
    const maestro = await newFighter('maestro');
    const ajeno = await newFighter('ajeno');
    const reclutar = async (nombre: string, masterSlug: string) =>
      (
        await new Browser(app).call('POST', '/api/brutes', {
          name: unique(nombre),
          gender: 'male',
          masterSlug,
        })
      ).body.brute;
    const primero = await reclutar('primero', maestro.slug);
    const segundo = await reclutar('segundo', maestro.slug);
    const deOtro = await reclutar('deotro', ajeno.slug);

    const res = await maestro.browser.call('GET', '/api/reclutas');
    expect(res.status).toBe(200);
    // El ultimo en llegar, primero.
    expect(res.body.reclutas.map((r: { slug: string }) => r.slug)).toEqual([
      segundo.slug,
      primero.slug,
    ]);
    expect(res.body.reclutas[0]).toMatchObject({
      name: segundo.name,
      level: 1,
      master: { slug: maestro.slug },
    });

    const delAjeno = (await ajeno.browser.call('GET', '/api/reclutas')).body.reclutas;
    expect(delAjeno.map((r: { slug: string }) => r.slug)).toEqual([deOtro.slug]);
  });

  it('sin peleones no hay reclutas que ver', async () => {
    await newFighter('suelto');
    const res = await new Browser(app).call('GET', '/api/reclutas');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reclutas: [] });
  });

  it('reclutarse a uno mismo no cuenta', async () => {
    // Mismo navegador, mismo duenio: el enlace no da nada.
    const { browser, slug } = await newFighter('tramposo');
    const otro = await browser.call('POST', '/api/brutes', {
      name: unique('clon'),
      gender: 'male',
      masterSlug: slug,
    });

    expect(otro.status).toBe(201);
    expect(otro.body.brute.master).toBeNull();

    const perfil = (await new Browser(app).call('GET', `/api/brutes/${slug}`)).body;
    expect(perfil.pupils).toBe(0);
    expect(perfil.fightsLeftToday).toBe(6);
  });

  it('el premio tiene tope y un bot no puede ser maestro', async () => {
    const maestro = await newFighter('popular');
    // Ocho reclutas, pero el tope son tres peleas extra.
    for (let i = 0; i < 8; i++) {
      await new Browser(app).call('POST', '/api/brutes', {
        name: unique(`seguidor${i}`),
        gender: 'male',
        masterSlug: maestro.slug,
      });
    }
    const perfil = (await new Browser(app).call('GET', `/api/brutes/${maestro.slug}`)).body;
    expect(perfil.pupils).toBe(8);
    expect(perfil.fightsLeftToday).toBe(9);

    await prisma.brute.create({
      data: {
        name: 'Bot Reclutador',
        slug: 'bot-reclutador',
        isBot: true,
        level: 2,
        endurance: 3,
        strength: 3,
        agility: 3,
        speed: 3,
        appearance: { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 },
      },
    });
    const conBot = await new Browser(app).call('POST', '/api/brutes', {
      name: unique('inocente'),
      gender: 'male',
      masterSlug: 'bot-reclutador',
    });
    expect(conBot.body.brute.master).toBeNull();
  });

  it('las peleas extra se pueden usar de verdad', async () => {
    const maestro = await newFighter('currante');
    const rival = await newFighter('sufrido');
    await new Browser(app).call('POST', '/api/brutes', {
      name: unique('apoyo'),
      gender: 'male',
      masterSlug: maestro.slug,
    });

    const pelear = () =>
      maestro.browser.call('POST', `/api/brutes/${maestro.slug}/fights`, {
        opponentSlug: rival.slug,
      });

    // A nivel 10 siete peleas no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.updateMany({ data: { level: 10 } });
    // Siete peleas: seis de base mas la del pupilo. La octava ya no.
    for (let i = 0; i < 7; i++) expect((await pelear()).status).toBe(200);
    expect((await pelear()).status).toBe(429);
  });
});

describe('moderacion', () => {
  it('acepta denuncias sobre un luchador existente', async () => {
    const { slug } = await newFighter('denunciado');
    const browser = new Browser(app);

    const ok = await browser.call('POST', '/api/reports', { slug, reason: 'Nombre de una marca' });
    expect(ok.status).toBe(201);
    expect(await prisma.report.count()).toBe(1);

    const missing = await browser.call('POST', '/api/reports', {
      slug: 'no-existe',
      reason: 'lo que sea',
    });
    expect(missing.status).toBe(404);
  });

  it('la misma denuncia repetida desde la misma IP cuenta una vez', async () => {
    const { slug } = await newFighter('denunciado');
    const denunciar = () =>
      new Browser(app).call('POST', '/api/reports', { slug, reason: 'Nombre ofensivo' });
    expect((await denunciar()).status).toBe(201);
    expect((await denunciar()).status).toBe(201);
    expect(await prisma.report.count()).toBe(1);
  });

  it('con demasiadas denuncias en la ultima hora, entre todos, corta', async () => {
    const { slug } = await newFighter('muchas');
    const brute = await prisma.brute.findUniqueOrThrow({ where: { slug } });
    await prisma.report.createMany({
      data: Array.from({ length: REPORTES_POR_HORA }, (_, i) => ({
        bruteId: brute.id,
        reason: `r${i}`,
      })),
    });
    const res = await new Browser(app).call('POST', '/api/reports', { slug, reason: 'Otra más' });
    expect(res.status).toBe(429);
  });
});

describe('reportes de la beta', () => {
  it('guarda el reporte con su contexto y quien lo envia', async () => {
    const { browser } = await newFighter('reportero');
    const res = await browser.call('POST', '/api/feedback', {
      message: '  El botón de pelear no hace nada  ',
      page: '/b/reportero/arena',
      viewport: '390x844',
    });
    expect(res.status).toBe(201);

    const [guardado] = await prisma.feedback.findMany();
    expect(guardado?.message).toBe('El botón de pelear no hace nada');
    expect(guardado?.page).toBe('/b/reportero/arena');
    expect(guardado?.keeperId).not.toBeNull();
  });

  it('no guarda el token de recuperacion de la URL', async () => {
    await new Browser(app).call('POST', '/api/feedback', {
      message: 'No me deja recuperar',
      page: '/claim/secreto123?x=1',
    });
    const [guardado] = await prisma.feedback.findMany();
    expect(guardado?.page).toBe('/claim/…?x=1');
  });

  it('no guarda el token de un enlace de acceso', async () => {
    await new Browser(app).call('POST', '/api/feedback', {
      message: 'El enlace del correo no me deja entrar',
      page: '/entrar/abc123?x=1',
    });
    const [guardado] = await prisma.feedback.findMany();
    expect(guardado?.page).toBe('/entrar/…?x=1');
  });

  it('tapa los tokens pegados en el mensaje o el contacto', async () => {
    await new Browser(app).call('POST', '/api/feedback', {
      message: 'Este enlace no va: https://x.cl/claim/secreto-largo-123',
      page: '/',
      contact: 'mira /entrar/otro-secreto-456',
    });
    const [guardado] = await prisma.feedback.findMany();
    expect(guardado?.message).toBe('Este enlace no va: https://x.cl/claim/…');
    expect(guardado?.contact).toBe('mira /entrar/…');
  });

  it('el mismo mensaje repetido por el mismo navegador se guarda una vez', async () => {
    const browser = new Browser(app);
    const enviar = () =>
      browser.call('POST', '/api/feedback', { message: 'Se cuelga al pelear', page: '/' });
    expect((await enviar()).status).toBe(201);
    expect((await enviar()).status).toBe(201);
    expect(await prisma.feedback.count()).toBe(1);
  });

  it('con demasiados reportes en la ultima hora, entre todos, corta', async () => {
    await prisma.feedback.createMany({
      data: Array.from({ length: FEEDBACK_POR_HORA }, (_, i) => ({ message: `m${i}`, page: '/' })),
    });
    const res = await new Browser(app).call('POST', '/api/feedback', {
      message: 'Uno mas que no cabe',
      page: '/',
    });
    expect(res.status).toBe(429);
  });

  it('rechaza una pagina que no es una ruta de la web', async () => {
    for (const page of ['https://evil.example/login', '//evil.example/x', 'javascript:alert(1)']) {
      const res = await new Browser(app).call('POST', '/api/feedback', {
        message: 'Mira esto que he encontrado',
        page,
      });
      expect(res.status).toBe(400);
    }
    expect(await prisma.feedback.count()).toBe(0);
  });

  it('rechaza un reporte vacio', async () => {
    const res = await new Browser(app).call('POST', '/api/feedback', { message: ' ', page: '/' });
    expect(res.status).toBe(400);
  });
});

describe('cache', () => {
  it('ninguna respuesta de /api se puede guardar', async () => {
    // Estas respuestas dicen quien eres. Si un proxy o el navegador guarda una,
    // se la sirve a otra persona: los peleones de otro en tu lista.
    const { slug, browser } = await newFighter('cacheado');
    await browser.call('GET', '/api/me');

    for (const url of ['/api/me', `/api/brutes/${slug}`, '/api/ranking', '/api/health']) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.headers['cache-control'], url).toBe('no-store, private');
      expect(res.headers['vary'], url).toBe('Cookie');
    }
  });
});

describe('aspecto', () => {
  const aspecto = { ...RANGOS_APARIENCIA };
  const crear = async (extra: object, browser = new Browser(app)) => ({
    browser,
    res: await browser.call('POST', '/api/brutes', {
      name: unique('aspecto'),
      gender: 'male',
      ...extra,
    }),
  });
  const cambiar = (f: { browser: Browser; slug: string }, extra: object = {}) =>
    f.browser.call('POST', `/api/brutes/${f.slug}/appearance`, {
      ...aspecto,
      gender: 'female',
      ...extra,
    });

  it('crear con el aspecto elegido lo guarda y gasta el cambio', async () => {
    const lineas = registroDeMejoras();
    const { browser, res } = await crear({ appearance: aspecto });
    expect(res.status).toBe(201);
    const { slug, appearance, cambioAspecto } = res.body.brute;
    expect(appearance).toEqual({ ...aspecto, gender: 'male' });
    expect(cambioAspecto).toBe(false);
    expect((await cambiar({ browser, slug })).status).toBe(409);
    expect(lineas()).toMatchObject([
      { tipo: 'aspecto', slug, alCrear: true, despues: { ...aspecto, gender: 'male' } },
    ]);
  });

  it('uno creado sin elegir lo cambia una sola vez, sexo incluido', async () => {
    const f = await newFighter('cambia');
    const lineas = registroDeMejoras();
    const antes = (await f.browser.call('GET', `/api/brutes/${f.slug}`)).body;
    expect(antes.cambioAspecto).toBe(true);

    const res = await cambiar(f);
    expect(res.status).toBe(200);
    expect(res.body.brute).toEqual({
      ...antes,
      // Solo los calcula la ficha.
      rank: null,
      rachas: null,
      podios: null,
      nextResetAt: expect.any(String),
      appearance: { ...aspecto, gender: 'female' },
      cambioAspecto: false,
    });
    expect(lineas()).toMatchObject([
      { tipo: 'aspecto', slug: f.slug, alCrear: false, antes: antes.appearance },
    ]);

    expect((await cambiar(f, { body: 0 })).status).toBe(409);
    expect(lineas()).toHaveLength(1);
  });

  it('dos cambios a la vez: solo vale uno', async () => {
    const f = await newFighter('doble');
    const estados = await Promise.all([cambiar(f), cambiar(f, { body: 0 })]);
    expect(estados.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('rechaza lo que el arte no conoce y lo que viene a medias, sin gastar el cambio', async () => {
    const { outfit: _ropa, ...aMedias } = aspecto;
    expect((await crear({ appearance: { ...aspecto, hair: 6 } })).res.status).toBe(400);
    expect((await crear({ appearance: aMedias })).res.status).toBe(400);
    const f = await newFighter('malo');
    expect((await cambiar(f, { hair: 6 })).status).toBe(400);
    expect((await cambiar(f, { outfit: undefined })).status).toBe(400);
    expect((await f.browser.call('GET', `/api/brutes/${f.slug}`)).body.cambioAspecto).toBe(true);
  });

  it('solo su dueno, y nunca en un bot', async () => {
    const f = await newFighter('ajeno');
    expect((await cambiar({ browser: new Browser(app), slug: f.slug })).status).toBe(403);
    await prisma.brute.update({ where: { slug: f.slug }, data: { isBot: true } });
    expect((await cambiar(f)).status).toBe(409);
    expect((await f.browser.call('GET', `/api/brutes/${f.slug}`)).body.cambioAspecto).toBe(false);
  });

  it('las pestanas de antes siguen recibiendo el campo de la ropa', async () => {
    const f = await newFighter('vieja');
    expect((await f.browser.call('GET', `/api/brutes/${f.slug}`)).body.pendingOutfit).toBe(false);
  });
});

describe('mañas de más al salir el motor 9', () => {
  const seis = SKILLS.slice(0, 6).map((sk) => sk.id);
  const cifras = { endurance: 8, strength: 5, agility: 7, speed: 3 };

  /** Corre la parte de la migracion que marca a los que tienen de mas. */
  async function migrar() {
    const carpeta = new URL('../prisma/migrations/', import.meta.url);
    const nombre = readdirSync(carpeta).find((d) => d.endsWith('_dejar_manas'));
    const sql = readFileSync(new URL(`${nombre}/migration.sql`, carpeta), 'utf8');
    await prisma.$executeRawUnsafe(sql.slice(sql.indexOf('INSERT INTO')));
  }

  async function cargado(prefix: string, skills = seis, level = 9) {
    const f = await newFighter(prefix);
    await prisma.brute.update({ where: { slug: f.slug }, data: { skills, level, ...cifras } });
    return f;
  }

  const estado = async (f: { browser: Browser; slug: string }) => {
    const { pendingLevelUp, pendingManas } = (await f.browser.call('GET', `/api/brutes/${f.slug}`))
      .body;
    return { pendingLevelUp, pendingManas };
  };

  it('la migración marca a los jugadores que pasan del cupo de su nivel, y a nadie más', async () => {
    const pasa = await cargado('pasa');
    const justo = await cargado('justo', seis.slice(0, 3));
    const alto = await cargado('alto', seis.slice(0, 4), 25);
    const bot = await crearBot(unique('botmanas'), 9);
    await prisma.brute.update({ where: { slug: bot }, data: { skills: seis } });
    await migrar();
    expect(await estado(pasa)).toEqual({ pendingLevelUp: true, pendingManas: true });
    expect(await estado(justo)).toEqual({ pendingLevelUp: false, pendingManas: false });
    expect(await estado(alto)).toEqual({ pendingLevelUp: false, pendingManas: false });
    expect(await prisma.levelUpChoice.count({ where: { brute: { slug: bot } } })).toBe(0);
  });

  it('no pelea hasta elegir, cobra los puntos una sola vez y solo elige su dueño', async () => {
    const f = await cargado('elige');
    const otro = await newFighter('miron');
    await migrar();
    const url = `/api/brutes/${f.slug}`;
    const quedan = seis.slice(3);
    const registro = registroDeMejoras();

    const pelea = await f.browser.call('POST', `${url}/fights`, { opponentSlug: otro.slug });
    expect(pelea.status).toBe(409);
    expect((await f.browser.call('GET', `${url}/level-up`)).body).toEqual({ dejarManas: true });
    expect((await f.browser.call('POST', `${url}/level-up`, { choiceIndex: 0 })).status).toBe(409);
    expect((await otro.browser.call('POST', `${url}/manas`, { quedan })).status).toBe(403);
    // Una eleccion mala no gasta nada.
    const mala = await f.browser.call('POST', `${url}/manas`, { quedan: seis.slice(0, 2) });
    expect(mala.status).toBe(400);

    const dos = await Promise.all([
      f.browser.call('POST', `${url}/manas`, { quedan }),
      f.browser.call('POST', `${url}/manas`, { quedan }),
    ]);
    expect(dos.map((r) => r.status).sort()).toEqual([200, 409]);
    const ahora = await prisma.brute.findUniqueOrThrow({ where: { slug: f.slug } });
    expect(ahora.skills).toEqual(quedan);
    // Ni la rechazada ni la repetida dejan linea.
    expect(registro()).toHaveLength(1);
    expect(registro()[0]).toMatchObject({
      tipo: 'manas',
      slug: f.slug,
      nivel: 9,
      quedan,
      soltadas: seis.slice(0, 3),
      antes: { skills: seis },
    });
    expect(ahora).toMatchObject({ endurance: 8, strength: 8, agility: 8, speed: 8 });
    expect(await estado(f)).toEqual({ pendingLevelUp: false, pendingManas: false });
  });

  it('la mejora que ya tenía pendiente espera detrás', async () => {
    const f = await cargado('ambas');
    const options = [
      { type: 'stat', gains: { strength: 3 } },
      { type: 'weapon', id: 'cascote' },
    ];
    await prisma.levelUpChoice.create({
      data: { brute: { connect: { slug: f.slug } }, level: 9, options },
    });
    await migrar();
    const url = `/api/brutes/${f.slug}`;
    expect((await f.browser.call('GET', `${url}/level-up`)).body).toEqual({ dejarManas: true });
    const res = await f.browser.call('POST', `${url}/manas`, { quedan: seis.slice(0, 3) });
    expect(res.body.brute).toMatchObject({ pendingLevelUp: true, pendingManas: false });
    expect((await f.browser.call('GET', `${url}/level-up`)).body.options).toEqual(options);
    expect((await f.browser.call('POST', `${url}/level-up`, { choiceIndex: 0 })).status).toBe(200);
  });
});

describe('los puntos de las armas que ya tenía', () => {
  /** Corre la migracion que los devuelve, sobre lo que dejaron las dos primeras del motor 9. */
  async function migrar() {
    const carpeta = new URL('../prisma/migrations/', import.meta.url);
    const nombre = readdirSync(carpeta).find((d) => d.endsWith('_puntos_por_repartir'));
    const sql = readFileSync(new URL(`${nombre}/migration.sql`, carpeta), 'utf8');
    await prisma.$executeRawUnsafe(sql.slice(sql.indexOf('WITH dado')));
  }
  // Ritmo 1, Fuerza 1, Aguante 2, Reflejos 2 y Fuerza 2.
  const weapons = ['chaira', 'porra', 'vara', 'cascote', 'tranca'];
  const cifras = { endurance: 7, strength: 8, agility: 9, speed: 10 };

  async function deAntes(prefix: string) {
    const f = await newFighter(prefix);
    await prisma.brute.update({ where: { slug: f.slug }, data: { weapons, ...cifras } });
    return { ...f, url: `/api/brutes/${f.slug}` };
  }

  it('la migración los devuelve para repartir, menos a los bots', async () => {
    const f = await deAntes('devuelve');
    const sin = await newFighter('sinarmas');
    const antes = await prisma.brute.findUniqueOrThrow({ where: { slug: sin.slug } });
    const bot = await crearBot(unique('botpuntos'), 9);
    await prisma.brute.update({ where: { slug: bot }, data: { weapons, ...cifras } });
    await migrar();

    const de = (slug: string) => prisma.brute.findUniqueOrThrow({ where: { slug } });
    expect(await de(f.slug)).toMatchObject({
      endurance: 5,
      strength: 5,
      agility: 7,
      speed: 9,
      puntosPorRepartir: 8,
    });
    expect(await de(bot)).toMatchObject({ ...cifras, puntosPorRepartir: 0 });
    expect(await de(sin.slug)).toEqual(antes);
  });

  it('los reparte su dueño, todos y una sola vez, y mientras tanto pelea', async () => {
    const f = await deAntes('reparte');
    const otro = await newFighter('miron');
    await migrar();
    const pelea = await f.browser.call('POST', `${f.url}/fights`, { opponentSlug: otro.slug });
    expect(pelea.status).toBe(200);
    expect((await f.browser.call('GET', f.url)).body.puntosPorRepartir).toBe(8);

    const registro = registroDeMejoras();
    const reparto = { endurance: 0, strength: 3, agility: 0, speed: 5 };
    const repartir = (quien: Browser, cuerpo: object) =>
      quien.call('POST', `${f.url}/puntos`, cuerpo);
    expect((await repartir(otro.browser, reparto)).status).toBe(403);
    expect((await repartir(f.browser, { ...reparto, speed: 4 })).status).toBe(400);
    expect((await repartir(f.browser, { ...reparto, speed: 6 })).status).toBe(400);
    expect((await repartir(f.browser, { ...reparto, speed: 9, strength: -1 })).status).toBe(400);

    const dos = await Promise.all([repartir(f.browser, reparto), repartir(f.browser, reparto)]);
    expect(dos.map((r) => r.status).sort()).toEqual([200, 409]);
    const { body } = await f.browser.call('GET', f.url);
    expect(body).toMatchObject({ endurance: 5, strength: 8, agility: 7, speed: 14 });
    expect(body.puntosPorRepartir).toBe(0);
    expect(registro()).toHaveLength(1);
    expect(registro()[0]).toMatchObject({
      tipo: 'puntos',
      slug: f.slug,
      reparto,
      antes: { endurance: 5, strength: 5, agility: 7, speed: 9 },
    });
  });
});

describe('manejo de armas', () => {
  async function armado(prefix: string) {
    const f = await newFighter(prefix);
    await prisma.brute.update({
      where: { slug: f.slug },
      data: { weapons: ['chaira', 'verduguillo'] },
    });
    return f;
  }
  const armasDe = (log: { type: string; id?: string; weapon?: string }[], id: string) =>
    log.filter((e) => e.id === id && e.weapon !== undefined).map((e) => e.weapon);

  it('por defecto se lleva todo, y lo que se deja en casa queda guardado', async () => {
    const f = await armado('manejo');
    const url = `/api/brutes/${f.slug}/manejo`;
    expect((await f.browser.call('GET', url)).body).toEqual({ enCasa: [] });

    const res = await f.browser.call('POST', url, { enCasa: ['verduguillo', 'tranca'] });
    expect(res.status).toBe(200);
    // La Tranca no es suya: se descarta.
    expect(res.body).toEqual({ enCasa: ['verduguillo'] });
    expect((await f.browser.call('GET', url)).body).toEqual({ enCasa: ['verduguillo'] });
  });

  it('guarda con que empieza, cuanto rota y los punos, y la pelea lo usa', async () => {
    const f = await armado('partida');
    const b = await armado('rival');
    const url = `/api/brutes/${f.slug}/manejo`;
    const manejo = { enCasa: [], partida: 'punos', rotacion: 'nunca', punos: true };
    expect((await f.browser.call('POST', url, manejo)).body).toEqual(manejo);
    expect((await f.browser.call('GET', url)).body).toEqual(manejo);
    // Un arma que no tiene no vale para empezar, y una rotacion inventada se rechaza.
    const ajena = await f.browser.call('POST', url, { ...manejo, partida: 'tranca' });
    expect(ajena.body.partida).toBe('mejor');
    const mala = await f.browser.call('POST', url, { ...manejo, rotacion: 'siempre' });
    expect(mala.status).toBe(400);

    await f.browser.call('POST', url, manejo);
    const pelea = await f.browser.call('POST', `/api/brutes/${f.slug}/fights`, {
      opponentSlug: b.slug,
    });
    const { body } = await f.browser.call('GET', `/api/fights/${pelea.body.fightId}`);
    expect(armasDe(body.log, 'A')[0]).toBe('punos');
  });

  it('apagar manas se guarda, y no caben mas de tres prendidas', async () => {
    const f = await newFighter('manas');
    const skills = ['callo-viejo', 'mano-zurda', 'revire', 'trago-largo'];
    await prisma.brute.update({ where: { slug: f.slug }, data: { skills } });
    const url = `/api/brutes/${f.slug}/manejo`;
    // Prenderlas todas a la vez no cuela: la cuarta queda apagada.
    const todas = await f.browser.call('POST', url, { enCasa: [], apagadas: [] });
    expect(todas.body.apagadas).toEqual(['trago-largo']);
    const cambio = { enCasa: [], apagadas: ['mano-zurda', 'zurriagazo'] };
    expect((await f.browser.call('POST', url, cambio)).body.apagadas).toEqual(['mano-zurda']);
    expect((await f.browser.call('GET', url)).body.apagadas).toEqual(['mano-zurda']);
  });

  it('solo lo ve y lo cambia su dueno, y la ficha publica no lo cuenta', async () => {
    const f = await armado('privado');
    const url = `/api/brutes/${f.slug}/manejo`;
    await f.browser.call('POST', url, { enCasa: ['chaira'] });
    const otro = new Browser(app);
    expect((await otro.call('GET', url)).status).toBe(403);
    expect((await otro.call('POST', url, { enCasa: [] })).status).toBe(403);

    const ficha = await otro.call('GET', `/api/brutes/${f.slug}`);
    expect(ficha.body.weapons).toEqual(['chaira', 'verduguillo']);
    expect(ficha.body).not.toHaveProperty('manejo');
  });

  it('la pelea lo respeta al atacar y al defender', async () => {
    const a = await armado('ataca');
    const b = await armado('defiende');
    await a.browser.call('POST', `/api/brutes/${a.slug}/manejo`, { enCasa: ['verduguillo'] });
    await b.browser.call('POST', `/api/brutes/${b.slug}/manejo`, {
      enCasa: ['chaira', 'verduguillo'],
    });
    const pelea = await a.browser.call('POST', `/api/brutes/${a.slug}/fights`, {
      opponentSlug: b.slug,
    });
    expect(pelea.status).toBe(200);
    const { body } = await a.browser.call('GET', `/api/fights/${pelea.body.fightId}`);
    expect(armasDe(body.log, 'A')).not.toContain('verduguillo');
    expect(new Set(armasDe(body.log, 'B'))).toEqual(new Set(['punos']));
    expect(body.snapshotB).not.toHaveProperty('manejo');
  });
});

describe('rachas', () => {
  const fuerte = { endurance: 200, strength: 200, agility: 200, speed: 200 };

  async function pelear(f: { browser: Browser; slug: string }, contra: string) {
    return f.browser.call('POST', `/api/brutes/${f.slug}/fights`, { opponentSlug: contra });
  }

  it('tres victorias seguidas dejan la racha en 3 y la del rival en -3', async () => {
    const yo = await newFighter('racha');
    const rival = await newFighter('cae');
    // A nivel 10, para que tres victorias no suban de nivel: la mejora pendiente bloquearia.
    await prisma.brute.update({ where: { slug: yo.slug }, data: { ...fuerte, level: 10 } });
    await prisma.brute.update({ where: { slug: rival.slug }, data: { level: 10 } });

    for (let i = 0; i < 3; i++) expect((await pelear(yo, rival.slug)).status).toBe(200);

    const a = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    const b = await prisma.brute.findUniqueOrThrow({ where: { slug: rival.slug } });
    expect([a.racha, a.mejorRacha, b.racha]).toEqual([3, 3, -3]);

    const ab = await prisma.rachaRival.findUniqueOrThrow({
      where: { desdeId_contraId: { desdeId: a.id, contraId: b.id } },
    });
    const ba = await prisma.rachaRival.findUniqueOrThrow({
      where: { desdeId_contraId: { desdeId: b.id, contraId: a.id } },
    });
    expect([ab.racha, ba.racha]).toEqual([3, -3]);

    const tercera = await prisma.fight.findFirstOrThrow({
      where: { bruteAId: a.id },
      orderBy: { createdAt: 'desc' },
    });
    expect([tercera.rachaAntesA, tercera.rachaAntesB, tercera.rivalAntesAB]).toEqual([2, -2, 2]);
  });

  it('ganar a un gigante suma matagigantes', async () => {
    const yo = await newFighter('matagigante');
    const gigante = await newFighter('gigante');
    const normal = await newFighter('normal');
    await prisma.brute.update({ where: { slug: yo.slug }, data: { ...fuerte, level: 3 } });
    await prisma.brute.update({ where: { slug: gigante.slug }, data: { level: 5 } });
    await prisma.brute.update({ where: { slug: normal.slug }, data: { level: 3 } });

    expect((await pelear(yo, gigante.slug)).status).toBe(200);
    expect((await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } })).matagigantes).toBe(
      1,
    );

    // Subir de nivel con la XP deja una mejora pendiente que bloquea; se limpia.
    await prisma.levelUpChoice.deleteMany();
    await prisma.brute.update({ where: { slug: yo.slug }, data: { level: 3 } });
    expect((await pelear(yo, normal.slug)).status).toBe(200);
    const row = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    expect([row.matagigantes, row.mejorMatagigantes]).toEqual([1, 1]);
  });

  it('dos peleones que se atacan a la vez no se bloquean', async () => {
    const a = await newFighter('cruza');
    const b = await newFighter('cruzb');
    const [ra, rb] = await Promise.all([pelear(a, b.slug), pelear(b, a.slug)]);
    expect([ra.status, rb.status]).toEqual([200, 200]);

    const filaA = await prisma.brute.findUniqueOrThrow({ where: { slug: a.slug } });
    const filaB = await prisma.brute.findUniqueOrThrow({ where: { slug: b.slug } });
    const peleas = await prisma.fight.findMany({ orderBy: { createdAt: 'asc' } });
    expect(peleas).toHaveLength(2);
    // Cada racha es la de reproducir las dos peleas en orden.
    let rachaA = 0;
    let rachaB = 0;
    for (const p of peleas) {
      const gana = p.winnerId;
      const gA = gana === filaA.id;
      const gB = gana === filaB.id;
      rachaA = gA ? (rachaA > 0 ? rachaA + 1 : 1) : rachaA < 0 ? rachaA - 1 : -1;
      rachaB = gB ? (rachaB > 0 ? rachaB + 1 : 1) : rachaB < 0 ? rachaB - 1 : -1;
    }
    expect([filaA.racha, filaB.racha]).toEqual([rachaA, rachaB]);
  });

  it('la ficha lista a quien domina y a la bestia negra, sin bots', async () => {
    const yo = await newFighter('ficha');
    const persona = await newFighter('persona');
    const bot = await crearBot(unique('bot'), 1);
    const row = await prisma.brute.update({
      where: { slug: yo.slug },
      data: { racha: 3, mejorRacha: 4, matagigantes: 1, mejorMatagigantes: 2 },
    });
    const otra = await prisma.brute.findUniqueOrThrow({ where: { slug: persona.slug } });
    const botRow = await prisma.brute.findUniqueOrThrow({ where: { slug: bot } });
    await prisma.rachaRival.createMany({
      data: [
        { desdeId: row.id, contraId: otra.id, racha: 3 },
        { desdeId: row.id, contraId: botRow.id, racha: 4 },
      ],
    });

    const res = await yo.browser.call('GET', `/api/brutes/${yo.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.racha).toBe(3);
    expect(res.body.rachas).toEqual({
      mejorRacha: 4,
      matagigantes: 1,
      mejorMatagigantes: 2,
      domina: [{ name: otra.name, slug: otra.slug, racha: 3 }],
      bestiaNegra: [],
    });
  });

  it('la ficha de un bot no lleva rachas', async () => {
    const bot = await crearBot(unique('bot'), 1);
    const res = await new Browser(app).call('GET', `/api/brutes/${bot}`);
    expect(res.status).toBe(200);
    expect([res.body.racha, res.body.rachas]).toEqual([null, null]);
  });

  it('el ranking solo muestra las rachas de victorias visibles', async () => {
    const buena = await newFighter('rbuena');
    const mala = await newFighter('rmala');
    await prisma.brute.update({ where: { slug: buena.slug }, data: { racha: 3 } });
    await prisma.brute.update({ where: { slug: mala.slug }, data: { racha: -3 } });

    const res = await new Browser(app).call('GET', '/api/ranking');
    const por = new Map<string, number | null>(
      res.body.brutes.map((b: { slug: string; racha: number | null }) => [b.slug, b.racha]),
    );
    expect(por.get(buena.slug)).toBe(3);
    expect(por.get(mala.slug)).toBeNull();
  });

  it('la repeticion devuelve las rachas de antes y si son bots', async () => {
    const a = await newFighter('repa');
    const b = await newFighter('repb');
    const res = await pelear(a, b.slug);
    expect(res.status).toBe(200);
    await prisma.fight.update({
      where: { id: res.body.fightId },
      data: {
        rachaAntesA: 2,
        rachaAntesB: -4,
        matagigantesAntesA: 1,
        matagigantesAntesB: 0,
        rivalAntesAB: 2,
      },
    });
    const rep = await new Browser(app).call('GET', `/api/fights/${res.body.fightId}`);
    expect(rep.body.rachas).toEqual({
      antesA: 2,
      antesB: -4,
      matagigantesAntesA: 1,
      matagigantesAntesB: 0,
      rivalAntesAB: 2,
    });
    expect([rep.body.botA, rep.body.botB]).toEqual([false, false]);
  });
});

describe('portada del dia', () => {
  const fuerte = { endurance: 200, strength: 200, agility: 200, speed: 200 };

  async function pelear(f: { browser: Browser; slug: string }, contra: string) {
    const res = await f.browser.call('POST', `/api/brutes/${f.slug}/fights`, {
      opponentSlug: contra,
    });
    expect(res.status).toBe(200);
    return res.body.fightId as string;
  }

  it('cuenta victorias y derrotas de hoy de los dos lados, sin bots', async () => {
    const yo = await newFighter('hoyyo');
    const rival = await newFighter('hoyrival');
    const bot = await crearBot('bot-hoy', 10);
    // A nivel 10 tres victorias no suben de nivel: la mejora pendiente bloquearia.
    await prisma.brute.update({ where: { slug: yo.slug }, data: { ...fuerte, level: 10 } });
    await prisma.brute.update({ where: { slug: rival.slug }, data: { level: 10 } });

    await pelear(yo, rival.slug);
    await pelear(yo, rival.slug);
    await pelear(yo, bot);

    const res = await yo.browser.call('GET', '/api/hoy');
    expect(res.status).toBe(200);
    expect(res.body.participantes).toBe(2);
    expect(res.body.cifras.peleas).toBe(3);
    // El rival no ha ganado nada: no sale en la tabla, pero cuenta como participante.
    expect(res.body.ranking).toEqual([
      {
        rank: 1,
        name: expect.any(String),
        slug: yo.slug,
        level: 10,
        wins: 3,
        losses: 0,
        appearance: expect.any(Object),
      },
    ]);
    expect(res.body.mios.map((f: { slug: string }) => f.slug)).toEqual([yo.slug]);
    expect(new Date(res.body.cierraA).getTime()).toBeGreaterThan(Date.now());

    const delRival = await rival.browser.call('GET', '/api/hoy');
    expect(delRival.body.mios).toEqual([
      {
        rank: 2,
        name: expect.any(String),
        slug: rival.slug,
        level: 10,
        wins: 0,
        losses: 2,
        appearance: expect.any(Object),
      },
    ]);
  });

  it('las peleas de ayer no cuentan', async () => {
    const yo = await newFighter('ayer');
    const rival = await newFighter('ayerrival');
    await prisma.brute.update({ where: { slug: yo.slug }, data: fuerte });
    const id = await pelear(yo, rival.slug);
    await prisma.fight.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    });

    const res = await yo.browser.call('GET', '/api/hoy');
    expect([res.body.ranking, res.body.participantes, res.body.mios]).toEqual([[], 0, []]);
    expect(res.body.cifras).toEqual({ peleas: 0, batacazos: 0, rachasCortadas: 0 });
  });

  it('a igualdad de victorias, menos derrotas va delante', async () => {
    const a = await newFighter('empa');
    const b = await newFighter('empb');
    const saco = await newFighter('saco');
    await prisma.brute.update({ where: { slug: a.slug }, data: fuerte });
    await prisma.brute.update({ where: { slug: b.slug }, data: fuerte });
    await pelear(a, saco.slug);
    await pelear(b, saco.slug);
    // Ahora saco es el fuerte y le gana a b: b queda 1-1 y saco 1-2.
    await prisma.brute.update({
      where: { slug: b.slug },
      data: { endurance: 3, strength: 3, agility: 3, speed: 3 },
    });
    await prisma.brute.update({ where: { slug: saco.slug }, data: fuerte });
    await pelear(saco, b.slug);

    const res = await a.browser.call('GET', '/api/hoy');
    expect(res.body.ranking.map((f: { slug: string }) => f.slug)).toEqual([
      a.slug,
      b.slug,
      saco.slug,
    ]);
  });

  it('sin cookie no hay mios ni se crea guardian', async () => {
    const res = await new Browser(app).call('GET', '/api/hoy');
    expect(res.status).toBe(200);
    expect(res.body.mios).toEqual([]);
    expect(await prisma.keeper.count()).toBe(0);
  });

  it('destaca un batacazo de hoy', async () => {
    const yo = await newFighter('david');
    const gigante = await newFighter('goliat');
    await prisma.brute.update({ where: { slug: yo.slug }, data: { ...fuerte, level: 2 } });
    await prisma.brute.update({ where: { slug: gigante.slug }, data: { level: 5 } });
    const id = await pelear(yo, gigante.slug);

    const res = await yo.browser.call('GET', '/api/hoy');
    expect(res.body.destacadas).toEqual([
      expect.objectContaining({ id, tipo: 'batacazo', racha: null }),
    ]);
  });
});

describe('dias seguidos peleando', () => {
  async function pelear(f: { browser: Browser; slug: string }, contra: string) {
    const res = await f.browser.call('POST', `/api/brutes/${f.slug}/fights`, {
      opponentSlug: contra,
    });
    expect(res.status).toBe(200);
  }

  it('sin pelear, cero; la primera pelea del dia cuenta una vez', async () => {
    const yo = await newFighter('diario');
    const rival = await newFighter('diariorival');
    expect((await yo.browser.call('GET', '/api/me')).body.dias).toEqual({
      seguidos: 0,
      mejor: 0,
      jugoHoy: false,
    });

    await pelear(yo, rival.slug);
    await pelear(yo, rival.slug);
    expect((await yo.browser.call('GET', '/api/me')).body.dias).toEqual({
      seguidos: 1,
      mejor: 1,
      jugoHoy: true,
    });
    // Defender no cuenta: el rival no ha venido a pelear.
    expect((await rival.browser.call('GET', '/api/me')).body.dias.seguidos).toBe(0);
  });

  it('peleo ayer: hoy suma; se salto un dia: vuelve a empezar', async () => {
    const yo = await newFighter('constante');
    const rival = await newFighter('constrival');
    const brute = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    const keeperId = brute.keeperId as string;
    const ayer = ayerDeJuego();

    await prisma.keeper.update({
      where: { id: keeperId },
      data: { diasSeguidos: 4, mejorDiasSeguidos: 4, ultimoDiaJugado: ayer },
    });
    // Antes de pelear hoy, la de ayer sigue viva.
    expect((await yo.browser.call('GET', '/api/me')).body.dias).toMatchObject({
      seguidos: 4,
      jugoHoy: false,
    });
    await pelear(yo, rival.slug);
    expect((await yo.browser.call('GET', '/api/me')).body.dias).toEqual({
      seguidos: 5,
      mejor: 5,
      jugoHoy: true,
    });

    await prisma.keeper.update({
      where: { id: keeperId },
      data: { diasSeguidos: 7, ultimoDiaJugado: '2000-01-01' },
    });
    expect((await yo.browser.call('GET', '/api/me')).body.dias.seguidos).toBe(0);
    await pelear(yo, rival.slug);
    expect((await yo.browser.call('GET', '/api/me')).body.dias).toEqual({
      seguidos: 1,
      mejor: 5,
      jugoHoy: true,
    });
  });

  it('dos peleones del mismo guardian pelean a la vez y cuenta un dia', async () => {
    const browser = new Browser(app);
    const crear = async () =>
      (await browser.call('POST', '/api/brutes', { name: unique('par'), gender: 'male' })).body
        .brute.slug as string;
    const [a, b] = [await crear(), await crear()];
    const rival = await newFighter('parrival');
    const res = await Promise.all([
      browser.call('POST', `/api/brutes/${a}/fights`, { opponentSlug: rival.slug }),
      browser.call('POST', `/api/brutes/${b}/fights`, { opponentSlug: rival.slug }),
    ]);
    expect(res.map((r) => r.status)).toEqual([200, 200]);
    expect((await browser.call('GET', '/api/me')).body.dias.seguidos).toBe(1);
  });
});

describe('recomendadas', () => {
  const fuerte = { endurance: 200, strength: 200, agility: 200, speed: 200 };
  type Luchador = { browser: Browser; slug: string };
  interface Fila {
    motivo: string;
    puesto: number | null;
    rival: { slug: string };
  }

  async function recomendadas(yo: Luchador, excluir = ''): Promise<[string, string, unknown][]> {
    const res = await yo.browser.call(
      'GET',
      `/api/brutes/${yo.slug}/recomendadas?excluir=${excluir}`,
    );
    expect(res.status).toBe(200);
    return (res.body.recomendadas as Fila[]).map((r) => [r.motivo, r.rival.slug, r.puesto]);
  }
  const gratisDe = async (yo: Luchador) =>
    (await recomendadas(yo)).find(([motivo]) => motivo === 'gratis')?.[1];
  const pelear = (yo: Luchador, contra: string) =>
    yo.browser.call('POST', `/api/brutes/${yo.slug}/fights`, { opponentSlug: contra });

  it('la gratis, la revancha y uno por encima en la tabla, sin los mios', async () => {
    const yo = await newFighter('completo');
    const gratis = await newFighter('gratis');
    expect(await gratisDe(yo)).toBe(gratis.slug);
    const otroMio = (
      await yo.browser.call('POST', '/api/brutes', { name: unique('mio'), gender: 'male' })
    ).body.brute.slug as string;
    const duro = await newFighter('duro');
    const lider = await newFighter('lider');
    const saco = await newFighter('sacotres');
    await prisma.brute.updateMany({
      where: { slug: { in: [otroMio, duro.slug, lider.slug] } },
      data: fuerte,
    });
    // A nivel 2, tres victorias contra uno de -1 no le suben de nivel: la mejora bloquearia.
    await prisma.brute.update({ where: { slug: otroMio }, data: { level: 2 } });
    // duro me gana una; lider gana dos y mi otro peleon, tres: es el primero, pero es mio.
    await pelear(duro, yo.slug);
    for (let i = 0; i < 2; i++) await pelear(lider, saco.slug);
    for (let i = 0; i < 3; i++) await pelear({ ...yo, slug: otroMio }, saco.slug);

    expect(await recomendadas(yo)).toEqual([
      ['gratis', gratis.slug, null],
      ['revancha', duro.slug, null],
      ['puesto', lider.slug, 2],
    ]);
    expect(await recomendadas(yo, duro.slug)).toEqual([
      ['gratis', gratis.slug, null],
      ['puesto', lider.slug, 2],
    ]);
  });

  it('perder la gratis la convierte en revancha', async () => {
    const yo = await newFighter('picado');
    const rival = await newFighter('ganador');
    await prisma.brute.update({ where: { slug: rival.slug }, data: fuerte });
    expect(await recomendadas(yo)).toEqual([['gratis', rival.slug, null]]);
    expect((await pelear(yo, rival.slug)).body.won).toBe(false);
    expect(await recomendadas(yo)).toEqual([['revancha', rival.slug, null]]);
  });

  it('un rival que pasa a ser mio ya no se recomienda', async () => {
    const yo = await newFighter('dueno2');
    const rival = await newFighter('adoptado');
    await prisma.brute.update({ where: { slug: rival.slug }, data: fuerte });
    expect(await gratisDe(yo)).toBe(rival.slug);
    await pelear(rival, yo.slug);
    const { keeperId } = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    await prisma.brute.update({ where: { slug: rival.slug }, data: { keeperId } });
    expect(await recomendadas(yo)).toEqual([]);
  });

  it('con una mejora pendiente, ninguna', async () => {
    const yo = await newFighter('mejorable');
    await newFighter('vecino');
    const { id } = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    await prisma.levelUpChoice.create({ data: { bruteId: id, level: 2, options: [] } });
    expect(await recomendadas(yo)).toEqual([]);
  });

  it('solo lo ve el dueno', async () => {
    const yo = await newFighter('dueno');
    const otro = new Browser(app);
    expect((await otro.call('GET', `/api/brutes/${yo.slug}/recomendadas`)).status).toBe(403);
  });

  it('elige gente de su nivel antes que bots, y no cambia en el dia', async () => {
    const yo = await newFighter('retador');
    const rival = await newFighter('retado');
    await crearBot('bot-rival', 1);
    // Fuera de rango: nivel 9 no se puede atacar desde 1.
    const lejos = await newFighter('lejano');
    await prisma.brute.update({ where: { slug: lejos.slug }, data: { level: 9 } });

    expect(await gratisDe(yo)).toBe(rival.slug);

    // Aparece otro candidato: el elegido de hoy se queda.
    await newFighter('tardio');
    expect(await gratisDe(yo)).toBe(rival.slug);
  });

  it('sin gente de su nivel, un bot; sin nadie, nada', async () => {
    const yo = await newFighter('solitario');
    expect(await recomendadas(yo)).toEqual([]);
    await crearBot('bot-unico', 2);
    expect(await gratisDe(yo)).toBe('bot-unico');
  });

  it('prefiere a los de su nivel o uno por delante; si no hay, cualquiera de su rango', async () => {
    const yo = await newFighter('exigente');
    await prisma.brute.update({ where: { slug: yo.slug }, data: { level: 3 } });
    const debil = await newFighter('debil');
    await prisma.brute.update({ where: { slug: debil.slug }, data: { level: 2 } });
    const gigante = await newFighter('gigante');
    await prisma.brute.update({ where: { slug: gigante.slug }, data: { level: 6 } });
    // Solo hay un -1 y un +3: sale uno de los dos, a falta de otro.
    expect([debil.slug, gigante.slug]).toContain(await gratisDe(yo));

    const otroDia = await newFighter('otrodia');
    await prisma.brute.update({ where: { slug: yo.slug }, data: { rivalDia: null } });
    await prisma.brute.update({ where: { slug: otroDia.slug }, data: { level: 4 } });
    expect(await gratisDe(yo)).toBe(otroDia.slug);
  });

  it('la primera pelea contra el no gasta pelea del dia y perderla da 1 de XP mas', async () => {
    const yo = await newFighter('sinpeleas');
    const rival = await newFighter('rivalduro');
    await prisma.brute.update({ where: { slug: rival.slug }, data: fuerte });
    expect(await gratisDe(yo)).toBe(rival.slug);
    // Sin peleas del dia: la del rival entra igual.
    const fila = await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } });
    await prisma.brute.update({
      where: { slug: yo.slug },
      data: { fightsToday: 6, lastFightDay: fila.rivalDia },
    });

    // Sin peleas, es lo unico que se recomienda.
    expect(await recomendadas(yo)).toEqual([['gratis', rival.slug, null]]);
    const pelea = await pelear(yo, rival.slug);
    expect(pelea.status).toBe(200);
    expect(pelea.body).toMatchObject({ won: false, xpGained: 3, xpExtra: 1 });
    const guardada = await prisma.fight.findUniqueOrThrow({ where: { id: pelea.body.fightId } });
    expect(guardada.rivalDelDia).toBe(true);
    expect((await prisma.brute.findUniqueOrThrow({ where: { slug: yo.slug } })).fightsToday).toBe(
      6,
    );

    // Una al dia: la segunda ya gasta, y no quedan.
    expect(await recomendadas(yo)).toEqual([]);
    expect((await pelear(yo, rival.slug)).status).toBe(429);
  });

  it('la gratis como primera del dia deja todas las peleas del dia', async () => {
    const yo = await newFighter('madrugador');
    const rival = await newFighter('rivalfacil');
    await prisma.brute.update({ where: { slug: yo.slug }, data: { lastFightDay: '2000-01-01' } });
    expect(await gratisDe(yo)).toBe(rival.slug);
    const pelea = await pelear(yo, rival.slug);
    expect(pelea.status).toBe(200);
    const perfil = (await new Browser(app).call('GET', `/api/brutes/${yo.slug}`)).body;
    expect(perfil.fightsLeftToday).toBe(6);
  });

  it('si el elegido se va de su rango, elige otro', async () => {
    const yo = await newFighter('fiel');
    const primero = await newFighter('sube');
    expect(await gratisDe(yo)).toBe(primero.slug);
    await prisma.brute.update({ where: { slug: primero.slug }, data: { level: 9 } });
    const segundo = await newFighter('queda');
    expect(await gratisDe(yo)).toBe(segundo.slug);
  });

  /** Le deja a un punto de subir y pelea contra `contra`: gane o pierda, sube a nivel 2. */
  async function subirANivel2(yo: Luchador, contra: string) {
    await prisma.brute.update({ where: { slug: yo.slug }, data: { xp: 4 } });
    expect((await pelear(yo, contra)).body.leveledUp).toBe(true);
    const mejora = await yo.browser.call('POST', `/api/brutes/${yo.slug}/level-up`, {
      choiceIndex: 0,
    });
    expect(mejora.status).toBe(200);
  }

  it('al subir de nivel sin usar la gratis, sale otro rival y el de antes ya no es gratis', async () => {
    const yo = await newFighter('ascendido');
    const antes = await newFighter('rivalviejo');
    expect(await gratisDe(yo)).toBe(antes.slug);
    const saco = await newFighter('sacosubida');
    const nuevo = await newFighter('rivalnuevo');
    // El de antes tambien sube: seguiria encajando, pero toca uno nuevo.
    await prisma.brute.updateMany({
      where: { slug: { in: [antes.slug, nuevo.slug] } },
      data: { level: 2 },
    });
    await subirANivel2(yo, saco.slug);

    const pelea = await pelear(yo, antes.slug);
    const guardada = await prisma.fight.findUniqueOrThrow({ where: { id: pelea.body.fightId } });
    expect(guardada.rivalDelDia).toBe(false);
    expect(await gratisDe(yo)).toBe(nuevo.slug);
    expect(await gratisDe(yo)).toBe(nuevo.slug);
  });

  it('al subir de nivel sin nadie mas a quien elegir, sigue el mismo rival', async () => {
    const yo = await newFighter('sinrelevo');
    const unico = await newFighter('unicorival');
    expect(await gratisDe(yo)).toBe(unico.slug);
    const saco = await newFighter('sacorelevo');
    await prisma.brute.update({ where: { slug: unico.slug }, data: { level: 2 } });
    await subirANivel2(yo, saco.slug);
    expect(await gratisDe(yo)).toBe(unico.slug);
  });

  it('subir de nivel con la gratis no da otra gratis', async () => {
    const yo = await newFighter('unasola');
    const rival = await newFighter('rivalunico');
    expect(await gratisDe(yo)).toBe(rival.slug);
    await subirANivel2(yo, rival.slug);
    await crearBot('bot-de-dos', 2);
    expect(await gratisDe(yo)).toBeUndefined();
  });
});

describe('arena: tarjeta del rival', () => {
  const fuerte = { endurance: 200, strength: 200, agility: 200, speed: 200 };

  it('opponents trae el puesto de hoy de quien ha ganado atacando, y nulo para los demas', async () => {
    const mine = await newFighter('mirador');
    const ganador = await newFighter('ganahoy');
    const perdedor = await newFighter('pierdehoy');
    const quieto = await newFighter('quieto');
    const bot = await crearBot('bot-puesto', 1);
    await prisma.brute.update({ where: { slug: ganador.slug }, data: fuerte });
    const pelea = await ganador.browser.call('POST', `/api/brutes/${ganador.slug}/fights`, {
      opponentSlug: perdedor.slug,
    });
    expect(pelea.status).toBe(200);

    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    expect(res.status).toBe(200);
    const puesto = (slug: string) =>
      res.body.opponents.find((o: any) => o.slug === slug)?.puestoHoy;
    expect(puesto(ganador.slug)).toBe(1);
    expect(puesto(perdedor.slug)).toBeNull();
    expect(puesto(quieto.slug)).toBeNull();
    // El bot puede no salir si la gente llena la tanda; si sale, sin puesto.
    if (res.body.opponents.some((o: any) => o.slug === bot)) expect(puesto(bot)).toBeNull();
  });

  it('dice a quien ya vencio hoy ese peleon atacando, y solo de hoy', async () => {
    const mine = await newFighter('repetidor');
    const vencido = await newFighter('yavencido');
    const nuevo = await newFighter('sinvencer');
    await prisma.brute.update({ where: { slug: mine.slug }, data: fuerte });
    const pelea = await mine.browser.call('POST', `/api/brutes/${mine.slug}/fights`, {
      opponentSlug: vencido.slug,
    });
    expect(pelea.body.won).toBe(true);

    const vencidos = async (quien: typeof mine) => {
      const res = await quien.browser.call('GET', `/api/brutes/${quien.slug}/opponents`);
      return res.body.opponents.filter((o: any) => o.vencidoHoy).map((o: any) => o.slug);
    };
    expect(await vencidos(mine)).toEqual([vencido.slug]);
    expect(await vencidos(nuevo)).toEqual([]);
    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/recomendadas`);
    expect(res.body.vencidos).toEqual([vencido.slug]);

    // La de ayer ya no cuenta: hoy vuelve a sumar.
    await prisma.fight.updateMany({
      data: { createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    expect(await vencidos(mine)).toEqual([]);
  });

  it('opponents trae la racha contra ti: positiva si le vienes ganando, nula sin historial', async () => {
    const mine = await newFighter('historia');
    const a = await newFighter('rachaa');
    const b = await newFighter('rachab');
    const c = await newFighter('rachac');
    const id = async (slug: string) =>
      (await prisma.brute.findUniqueOrThrow({ where: { slug } })).id;
    const yo = await id(mine.slug);
    await prisma.rachaRival.createMany({
      data: [
        { desdeId: yo, contraId: await id(a.slug), racha: 2 },
        { desdeId: yo, contraId: await id(b.slug), racha: -1 },
        // La del otro lado no cuenta: es la racha de c contra ti.
        { desdeId: await id(c.slug), contraId: yo, racha: 4 },
      ],
    });

    const res = await mine.browser.call('GET', `/api/brutes/${mine.slug}/opponents`);
    const racha = (slug: string) =>
      res.body.opponents.find((o: any) => o.slug === slug)?.rachaContigo;
    expect(racha(a.slug)).toBe(2);
    expect(racha(b.slug)).toBe(-1);
    expect(racha(c.slug)).toBeNull();
  });
});
