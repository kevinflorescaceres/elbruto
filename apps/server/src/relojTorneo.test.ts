import type { FastifyBaseLogger } from 'fastify';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { sendNotification, setVapidDetails } from 'web-push';
import { nextReset, prisma } from './db.js';
import { prepararPush, programarAvisoPeleas, type EnviarPush } from './push.js';
import { avisarRonda, programarTorneo, proximoToque } from './relojTorneo.js';
import { TRUNCATE_ALL } from './testing.js';

vi.mock('web-push', () => ({ sendNotification: vi.fn(), setVapidDetails: vi.fn() }));

/** Hora de Chile; en julio son cuatro menos que UTC. */
const a = (hora: string, dia = '2026-07-15') => new Date(`${dia}T${hora}-04:00`);

/** Dos rondas ya resueltas, a las 20:00 y las 21:00; sin peleones, que al reloj no le hacen falta. */
const conRondas = () =>
  prisma.torneo.create({
    data: {
      dia: '2026-07-15',
      seed: 1,
      rondas: 2,
      peleas: {
        create: ['20', '21'].map((h, i) => ({
          ronda: i + 1,
          puesto: 0,
          snapshotA: {},
          gana: 'A',
          engineVersion: 1,
          visibleDesde: a(`${h}:00:00`),
        })),
      },
    },
  });

beforeEach(async () => {
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
  // Las del .env de la maquina no cuentan: cada prueba dice si hay claves.
  vi.stubEnv('VAPID_PUBLIC_KEY', '');
  vi.stubEnv('VAPID_PRIVATE_KEY', '');
  vi.mocked(sendNotification).mockReset();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await prisma.$disconnect();
});

it('sin torneo, el proximo toque es la medianoche', async () => {
  const ahora = a('19:00:00');
  expect(await proximoToque(ahora)).toEqual(nextReset(ahora));
  expect(await proximoToque(ahora)).toEqual(a('00:00:00', '2026-07-16'));
});

it('con rondas, la siguiente de hoy; pasada la ultima, la medianoche', async () => {
  await conRondas();
  expect(await proximoToque(a('19:00:00'))).toEqual(a('20:00:00'));
  expect(await proximoToque(a('20:00:00'))).toEqual(a('21:00:00'));
  expect(await proximoToque(a('21:30:00'))).toEqual(a('00:00:00', '2026-07-16'));
});

/** El registro de la app, con solo lo que usa el reloj. */
const registro = () => ({ error: vi.fn() }) as unknown as FastifyBaseLogger;
/** La vuelta en curso ya dejo puesta la siguiente: la base pone otros temporizadores, mas cortos. */
const vueltaTerminada = (timeout: MockInstance<typeof setTimeout>, vueltas = 1) =>
  vi.waitFor(() =>
    expect(timeout.mock.calls.filter(([, ms]) => (ms ?? 0) >= 30_000)).toHaveLength(vueltas),
  );
/** Desde aqui los temporizadores son de mentira, y se ve con cuanto se pone cada uno. */
const relojDeMentira = (ahora: Date) => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: ahora });
  return vi.spyOn(globalThis, 'setTimeout');
};

it('da una vuelta al arrancar y duerme hasta un segundo despues de la ronda', async () => {
  await conRondas();
  const vueltas = vi.spyOn(prisma, '$queryRaw');
  const timeout = relojDeMentira(a('19:59:00'));
  programarTorneo(registro());
  await vueltaTerminada(timeout);
  expect(vueltas).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(a('20:00:00').getTime() - Date.now());
  expect(vueltas).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  // Hasta que acabe: a medias, seguiria en la prueba siguiente. afterEach quita su temporizador.
  await vueltaTerminada(timeout, 2);
  expect(vueltas).toHaveBeenCalledTimes(2);
});

it('si una vuelta falla, lo registra y reintenta al minuto', async () => {
  const vueltas = vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('caida'));
  const log = registro();
  const timeout = relojDeMentira(a('12:00:00'));
  programarTorneo(log);
  await vueltaTerminada(timeout);
  expect(log.error).toHaveBeenCalledOnce();

  await vi.advanceTimersByTimeAsync(59_000);
  expect(vueltas).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  // Hasta que acabe: a medias, seguiria en la prueba siguiente. afterEach quita su temporizador.
  await vueltaTerminada(timeout, 2);
  expect(vueltas).toHaveBeenCalledTimes(2);
});

const APARIENCIA = { body: 0, head: 0, hair: 0, skinColor: 0, hairColor: 0, clothColor: 0 };

/** Un guardian con sus peleones y tantas suscripciones como se pidan: `<nombre>-0`, `<nombre>-1`... */
async function guardian(nombre: string, peleones: string[], subs = 1): Promise<string> {
  const { id } = await prisma.keeper.create({
    data: {
      brutes: {
        create: peleones.map((name) => ({
          id: name,
          name,
          slug: name.toLowerCase(),
          endurance: 1,
          strength: 1,
          agility: 1,
          speed: 1,
          appearance: APARIENCIA,
        })),
      },
      pushSubs: {
        create: Array.from({ length: subs }, (_, i) => ({
          endpoint: `${nombre}-${i}`,
          p256dh: 'p',
          auth: 'a',
        })),
      },
    },
  });
  return id;
}

/** `null` como rival: pase directo. Gana siempre el primero. La ultima ronda es a las 21:00. */
const conPeleas = (...rondas: [string, string | null][][]) =>
  prisma.torneo.create({
    data: {
      dia: '2026-07-15',
      seed: 1,
      rondas: rondas.length,
      peleas: {
        create: rondas.flatMap((cruces, i) =>
          cruces.map(([bruteAId, bruteBId], puesto) => ({
            id: `r${i + 1}-${puesto}`,
            ronda: i + 1,
            puesto,
            esFinal: i + 1 === rondas.length,
            bruteAId,
            bruteBId,
            snapshotA: {},
            gana: 'A',
            seed: bruteBId === null ? null : 1,
            engineVersion: 1,
            visibleDesde: new Date(a('21:00:00').getTime() - (rondas.length - i - 1) * 3_600_000),
          })),
        ),
      },
    },
  });

const avisadas = async () => (await prisma.torneo.findFirstOrThrow()).rondasAvisadas;

function buzon() {
  const llegan: { a: string; aviso: { titulo: string; cuerpo: string; url: string } }[] = [];
  const enviar = vi.fn<EnviarPush>(async (sub, payload) => {
    llegan.push({ a: sub.endpoint, aviso: JSON.parse(payload) });
  });
  return { enviar, llegan, destinos: () => llegan.map((l) => l.a).sort() };
}

describe('avisarRonda', () => {
  /** Ana y Beto son de la misma persona; Eva paso directo y Dino cayo en cuartos. */
  async function semifinales() {
    await guardian('dos', ['Ana', 'Beto'], 2);
    await guardian('caro', ['Caro']);
    await guardian('dino', ['Dino']);
    await guardian('eva', ['Eva']);
    await conPeleas(
      [
        ['Ana', 'Dino'],
        ['Caro', null],
        ['Beto', null],
        ['Eva', null],
      ],
      [
        ['Ana', 'Caro'],
        ['Beto', 'Eva'],
      ],
      [['Ana', 'Beto']],
    );
  }

  it('avisa una vez a cada suscripcion de quien peleo la ronda', async () => {
    await semifinales();
    const { enviar, llegan, destinos } = buzon();
    expect(await avisarRonda(a('20:00:01'), enviar)).toEqual({ enviados: 4, borrados: 0 });
    // Dino cayo en cuartos: no esta.
    expect(destinos()).toEqual(['caro-0', 'dos-0', 'dos-1', 'eva-0']);
    const de = (quien: string) => llegan.find((l) => l.a === quien)?.aviso;
    const cuerpo = 'Ya se jugó tu pelea de semifinales. Entra a verla.';
    expect(de('caro-0')).toEqual({ titulo: 'Torneo', cuerpo, url: '/torneo/pelea/r2-0' });
    expect(de('eva-0')).toEqual({ titulo: 'Torneo', cuerpo, url: '/torneo/pelea/r2-1' });
    // Jugaron los dos: al torneo.
    expect(de('dos-0')).toEqual({ titulo: 'Torneo', cuerpo, url: '/torneo' });
  });

  it('a quien paso directo no se le avisa, y a quien perdio si', async () => {
    await semifinales();
    const { enviar, llegan, destinos } = buzon();
    await avisarRonda(a('19:00:01'), enviar);
    expect(destinos()).toEqual(['dino-0', 'dos-0', 'dos-1']);
    // Beto paso directo: solo jugo Ana, y el enlace es a su pelea.
    for (const { aviso } of llegan)
      expect(aviso).toEqual({
        titulo: 'Torneo',
        cuerpo: 'Ya se jugó tu pelea de cuartos. Entra a verla.',
        url: '/torneo/pelea/r1-0',
      });
  });

  it('la final tiene su texto, y si la juegan dos de la misma persona hay una sola pelea que ver', async () => {
    await semifinales();
    const { enviar, llegan, destinos } = buzon();
    await avisarRonda(a('21:00:01'), enviar);
    expect(destinos()).toEqual(['dos-0', 'dos-1']);
    expect(llegan[0]!.aviso).toEqual({
      titulo: 'Torneo',
      cuerpo: 'Ya se jugó tu final. Entra a verla.',
      url: '/torneo/pelea/r3-0',
    });
  });

  it('el texto nombra la ronda y no dice quien gano', async () => {
    await guardian('ana', ['Ana']);
    await guardian('beto', ['Beto']);
    await conPeleas(...Array.from({ length: 5 }, (): [string, string][] => [['Ana', 'Beto']]));
    const cuerpos: string[] = [];
    for (const hora of ['17', '18', '19', '20', '21']) {
      const { enviar, llegan } = buzon();
      await avisarRonda(a(`${hora}:00:01`), enviar);
      expect(llegan).toHaveLength(2);
      expect(JSON.stringify(llegan.map((l) => l.aviso))).not.toMatch(/Ana|Beto|ganó|perdió/i);
      cuerpos.push(llegan[0]!.aviso.cuerpo);
    }
    expect(cuerpos).toEqual([
      'Ya se jugó tu pelea de la ronda 1. Entra a verla.',
      'Ya se jugó tu pelea de octavos. Entra a verla.',
      'Ya se jugó tu pelea de cuartos. Entra a verla.',
      'Ya se jugó tu pelea de semifinales. Entra a verla.',
      'Ya se jugó tu final. Entra a verla.',
    ]);
  });

  it('la segunda vez no hay nada que avisar, y dos a la vez envian una sola', async () => {
    await semifinales();
    const { enviar } = buzon();
    const dos = await Promise.all([1, 2].map(() => avisarRonda(a('20:00:01'), enviar)));
    expect(dos.filter((r) => r !== null)).toEqual([{ enviados: 4, borrados: 0 }]);
    expect(await avisarRonda(a('20:30:00'), enviar)).toBeNull();
    expect(enviar).toHaveBeenCalledTimes(4);
  });

  it('antes de la primera ronda, o sin torneo, nada', async () => {
    const { enviar } = buzon();
    expect(await avisarRonda(a('20:00:01'), enviar)).toBeNull();
    await semifinales();
    expect(await avisarRonda(a('18:59:59'), enviar)).toBeNull();
    expect(await avisadas()).toBe(0);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('arrancando tarde avisa la ultima ronda, si empezo hace menos de una hora', async () => {
    await semifinales();
    const { enviar, llegan } = buzon();
    await avisarRonda(a('20:59:00'), enviar);
    expect(llegan).toHaveLength(4);
    expect(llegan[0]!.aviso.cuerpo).toContain('semifinales');
    expect(await avisadas()).toBe(2);

    expect(await avisarRonda(a('22:01:00'), enviar)).toBeNull();
    expect(enviar).toHaveBeenCalledTimes(4);
    expect(await avisadas()).toBe(3);
  });

  it('va al guardian de ahora; sin guardian o borrado, a nadie', async () => {
    await guardian('antes', ['Ana', 'Beto', 'Caro']);
    const ahora = await guardian('ahora', []);
    await conPeleas([['Ana', 'Beto']], [['Ana', 'Caro']]);
    await prisma.brute.update({ where: { id: 'Ana' }, data: { keeperId: ahora } });
    await prisma.brute.update({ where: { id: 'Beto' }, data: { keeperId: null } });
    await prisma.brute.delete({ where: { id: 'Caro' } });
    const { enviar, destinos } = buzon();
    await avisarRonda(a('20:00:01'), enviar);
    await avisarRonda(a('21:00:01'), enviar);
    expect(destinos()).toEqual(['ahora-0', 'ahora-0']);
  });

  it('se marca antes de enviar: si el envio falla, no se repite', async () => {
    await semifinales();
    const vistas: number[] = [];
    const enviar: EnviarPush = async () => {
      vistas.push(await avisadas());
      throw new Error('caido');
    };
    expect(await avisarRonda(a('20:00:01'), enviar)).toEqual({ enviados: 0, borrados: 0 });
    expect(vistas).toEqual([2, 2, 2, 2]);
    expect(await avisarRonda(a('20:01:00'), enviar)).toBeNull();
  });
});

describe('el reloj con avisos', () => {
  const conClaves = () => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'publica');
    vi.stubEnv('VAPID_PRIVATE_KEY', 'privada');
  };
  const registroEntero = () => {
    const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn() };
    return { log, comoLog: log as unknown as FastifyBaseLogger };
  };
  const dosRondas = async () => {
    await guardian('ana', ['Ana']);
    await guardian('beto', ['Beto']);
    await conPeleas([['Ana', 'Beto']], [['Ana', 'Beto']]);
  };

  /** Duerme la hora que falta para la final, no el minuto del reintento. */
  const hastaLaFinal = (timeout: MockInstance<typeof setTimeout>) =>
    timeout.mock.calls.some(([, ms]) => (ms ?? 0) > 3_500_000);

  it('sin claves cierra torneos igual, sin avisar ni quejarse', async () => {
    await dosRondas();
    const cierres = vi.spyOn(prisma, '$queryRaw');
    const { log, comoLog } = registroEntero();
    const timeout = relojDeMentira(a('20:00:01'));
    programarTorneo(comoLog);
    await vueltaTerminada(timeout);
    expect(prepararPush()).toBeNull();
    expect(cierres).toHaveBeenCalledOnce();
    expect(sendNotification).not.toHaveBeenCalled();
    expect(log.error).not.toHaveBeenCalled();
    expect(await avisadas()).toBe(0);
  });

  it('las claves se fijan una vez aunque las usen los dos avisos', () => {
    conClaves();
    relojDeMentira(a('12:00:00'));
    programarAvisoPeleas(registro());
    expect(prepararPush()).not.toBeNull();
    expect(prepararPush()).not.toBeNull();
    expect(setVapidDetails).toHaveBeenCalledOnce();
  });

  it('un envio que no acaba no atrasa la ronda siguiente, y caduca a las 3 horas', async () => {
    conClaves();
    await dosRondas();
    vi.mocked(sendNotification).mockReturnValue(new Promise(() => {}));
    const { log, comoLog } = registroEntero();
    const timeout = relojDeMentira(a('20:00:01'));
    programarTorneo(comoLog);
    await vueltaTerminada(timeout);
    await vi.waitFor(() => expect(sendNotification).toHaveBeenCalledTimes(2));
    expect(hastaLaFinal(timeout)).toBe(true);
    expect(vi.mocked(sendNotification).mock.calls[0]![2]).toMatchObject({ TTL: 10_800 });

    // Pasados los 10 s de espera, el envio se da por perdido y queda en el registro.
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(log.info).toHaveBeenCalledOnce());
    expect(log.warn).toHaveBeenCalledTimes(2);
    expect(log.error).not.toHaveBeenCalled();
  });

  it('si avisar falla, el reloj sigue hacia la ronda siguiente', async () => {
    conClaves();
    await dosRondas();
    vi.spyOn(prisma.torneo, 'updateMany').mockRejectedValueOnce(new Error('caida'));
    const { log, comoLog } = registroEntero();
    const timeout = relojDeMentira(a('20:00:01'));
    programarTorneo(comoLog);
    await vueltaTerminada(timeout);
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledOnce());
    expect(hastaLaFinal(timeout)).toBe(true);
  });
});

it('el aviso de medianoche espera 6 horas a un dispositivo apagado', async () => {
  vi.stubEnv('VAPID_PUBLIC_KEY', 'publica');
  vi.stubEnv('VAPID_PRIVATE_KEY', 'privada');
  await prepararPush()!({ endpoint: 'x', keys: { p256dh: 'p', auth: 'a' } }, '{}');
  expect(vi.mocked(sendNotification).mock.calls[0]![2]).toMatchObject({ TTL: 21_600 });
});
