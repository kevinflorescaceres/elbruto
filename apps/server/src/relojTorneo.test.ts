import type { FastifyBaseLogger } from 'fastify';
import { afterAll, afterEach, beforeEach, expect, it, vi, type MockInstance } from 'vitest';
import { nextReset, prisma } from './db.js';
import { programarTorneo, proximoToque } from './relojTorneo.js';
import { TRUNCATE_ALL } from './testing.js';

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
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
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
