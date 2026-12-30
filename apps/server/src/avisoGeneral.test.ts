import Fastify from 'fastify';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  avisoVigente,
  enHoraDelJuego,
  instanteDe,
  publicarAviso,
  quitarAviso,
  registerAvisoGeneral,
  TEXTO_MAX,
} from './avisoGeneral.js';
import { prisma } from './db.js';

const HORA = 60 * 60 * 1000;
const en = (horas: number) => new Date(Date.now() + horas * HORA);

beforeEach(() => prisma.aviso.deleteMany());
afterAll(() => prisma.$disconnect());

describe('instanteDe', () => {
  it('lee la hora de Chile, en verano y en invierno', () => {
    expect(instanteDe('2026-12-31 20:00').toISOString()).toBe('2026-12-31T23:00:00.000Z');
    expect(instanteDe('2026-07-01 20:00').toISOString()).toBe('2026-07-02T00:00:00.000Z');
    expect(enHoraDelJuego(instanteDe('2027-01-01 00:00'))).toBe('2027-01-01 00:00');
  });

  it.each(['mañana', '2026-12-31', '2026-02-30 10:00', '2026-13-01 10:00', '2026-12-31 25:00'])(
    'no acepta %s',
    (hora) => {
      expect(() => instanteDe(hora)).toThrow();
    },
  );

  it('no acepta la hora que se salta el reloj al adelantarse', () => {
    // En Chile el reloj pasa de las 24:00 del sabado a la 01:00 del domingo.
    expect(() => instanteDe('2026-09-06 00:30')).toThrow('no existe');
    expect(instanteDe('2026-09-06 01:00').toISOString()).toBe('2026-09-06T04:00:00.000Z');
  });
});

describe('el aviso', () => {
  it('sin hasta, se va al acabar el dia de juego en que empieza', async () => {
    const { hasta } = await publicarAviso('  Hola  ', { desde: instanteDe('2030-05-10 20:00') });
    expect(enHoraDelJuego(hasta)).toBe('2030-05-11 00:00');
  });

  it('solo se ve entre desde y hasta', async () => {
    await publicarAviso('Luego', { desde: en(1), hasta: en(2) });
    expect((await avisoVigente()).aviso).toBeNull();
    expect((await avisoVigente(en(1.5))).aviso?.texto).toBe('Luego');
    expect((await avisoVigente(en(2.5))).aviso).toBeNull();
  });

  it('con dos a la vez sale el que empezo mas tarde, y al quitarlo vuelve el otro', async () => {
    await publicarAviso('Viejo', { desde: en(-2), hasta: en(2) });
    const nuevo = await publicarAviso('Nuevo', { desde: en(-1), hasta: en(2) });
    expect((await avisoVigente()).aviso).toEqual({ id: nuevo.id, texto: 'Nuevo' });
    await quitarAviso(nuevo.id);
    expect((await avisoVigente()).aviso?.texto).toBe('Viejo');
    // La fila queda, y ya no hay nada que quitar.
    expect(await prisma.aviso.count()).toBe(2);
    await expect(quitarAviso(nuevo.id)).rejects.toThrow('no hay ningun aviso');
  });

  it('no publica uno vacio, demasiado largo, al reves o ya pasado', async () => {
    await expect(publicarAviso('   ')).rejects.toThrow('no tiene texto');
    await expect(publicarAviso('a'.repeat(TEXTO_MAX + 1))).rejects.toThrow('caben');
    await expect(publicarAviso('x', { desde: en(2), hasta: en(1) })).rejects.toThrow('antes');
    await expect(publicarAviso('x', { desde: en(-2), hasta: en(-1) })).rejects.toThrow('acabado');
    expect(await prisma.aviso.count()).toBe(0);
  });

  it('GET /api/aviso da el que hay, o nulo', async () => {
    const app = Fastify();
    registerAvisoGeneral(app);
    expect((await app.inject('/api/aviso')).json()).toEqual({ aviso: null });
    const { id } = await publicarAviso('Hola', { hasta: en(1) });
    expect((await app.inject('/api/aviso')).json()).toEqual({ aviso: { id, texto: 'Hola' } });
    await app.close();
  });
});
