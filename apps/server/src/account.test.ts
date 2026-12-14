/**
 * Cuentas opcionales: crear, entrar con clave o enlace, cambiar la clave y salir.
 * Cada `Browser` es un dispositivo distinto.
 */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app.js';
import type { TipoCorreo } from './mail.js';
import { olvidarTodosLosFallos } from './intentos.js';
import { hashPassword } from './password.js';
import { prisma } from './db.js';
import { Browser, TRUNCATE_ALL, unique } from './testing.js';

/**
 * Aqui se prueba el flujo de las cuentas, no el coste de scrypt (eso es de
 * password.test.ts): con el coste real, cada hash tarda ~200 ms y este archivo
 * hace ~100. Un hash barato por defecto; `scrypt.real` vuelve al de produccion
 * para el test del rehash.
 */
const scrypt = vi.hoisted(() => ({ real: false }));
vi.mock('./password.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('./password.js')>();
  const BARATO = { N: 1024, r: 8, p: 1 };
  return {
    ...real,
    hashPassword: (password: string, coste?: { N: number; r: number; p: number }) =>
      real.hashPassword(password, coste ?? (scrypt.real ? undefined : BARATO)),
    necesitaRehash: (stored: string) =>
      scrypt.real ? real.necesitaRehash(stored) : !stored.startsWith('scrypt$1024$8$1$'),
  };
});

let app: FastifyInstance;
/** Lo que habria salido por correo: [destino, url, tipo]. */
let enviados: [string, string, TipoCorreo][] = [];

beforeAll(async () => {
  app = await buildApp({
    globalLimit: 100_000,
    createLimit: 100_000,
    authLimit: 100_000,
    mailer: (to, url, tipo) => {
      enviados.push([to, url, tipo]);
      return Promise.resolve();
    },
  });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  enviados = [];
  olvidarTodosLosFallos();
  await prisma.$executeRawUnsafe(TRUNCATE_ALL);
});

const CLAVE = 'clave-buena-1';

async function peleon(browser: Browser, prefix = 'cuenta'): Promise<string> {
  const res = await browser.call('POST', '/api/brutes', { name: unique(prefix), gender: 'male' });
  expect(res.status).toBe(201);
  return res.body.brute.slug;
}

/**
 * Crea la cuenta como lo haria el jugador: pedirla y abrir el enlace de su correo
 * en el mismo navegador. Luego olvida ese correo, para que los limites de envio
 * por direccion no se mezclen con lo que prueba cada test.
 */
async function confirmar(browser: Browser, email: string, password = CLAVE): Promise<void> {
  const pide = await browser.call('POST', '/api/account/register', { email, password });
  expect(pide.status).toBe(202);
  expect(enviados.at(-1)![2]).toBe('confirmar');
  const usa = await browser.call('POST', '/api/account/link/use', { token: ultimoToken() });
  expect(usa.status).toBe(200);
  enviados = [];
  await prisma.loginLink.deleteMany();
}

async function conCuenta(email: string): Promise<{ browser: Browser; slug: string }> {
  const browser = new Browser(app);
  const slug = await peleon(browser);
  await confirmar(browser, email);
  return { browser, slug };
}

const slugs = (me: { body: { brutes: { slug: string }[] } }) =>
  me.body.brutes.map((b) => b.slug).sort();

/** El token del ultimo enlace enviado. */
const ultimoToken = (): string => enviados.at(-1)![1].split('/entrar/')[1]!;

describe('crear cuenta', () => {
  it('conserva los peleones del navegador', async () => {
    const { browser, slug } = await conCuenta('kevin@ejemplo.cl');
    const me = await browser.call('GET', '/api/me');
    expect(slugs(me)).toEqual([slug]);
    expect(me.body.account).toMatchObject({ email: 'kevin@ejemplo.cl' });
  });

  it('sin cuenta, /me dice account null', async () => {
    const browser = new Browser(app);
    await peleon(browser);
    expect((await browser.call('GET', '/api/me')).body.account).toBeNull();
  });

  it('no existe hasta abrir el enlace del correo', async () => {
    const browser = new Browser(app);
    const slug = await peleon(browser);
    const pide = await browser.call('POST', '/api/account/register', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    expect(pide.status).toBe(202);
    expect(pide.body).toEqual({ ok: true });
    expect(enviados).toEqual([
      ['kevin@ejemplo.cl', expect.stringContaining('/entrar/'), 'confirmar'],
    ]);
    expect((await browser.call('GET', '/api/me')).body.account).toBeNull();
    const antes = await new Browser(app).call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    expect(antes.status).toBe(401);

    const usa = await browser.call('POST', '/api/account/link/use', { token: ultimoToken() });
    expect(usa.status).toBe(200);
    expect(usa.body.account).toMatchObject({ email: 'kevin@ejemplo.cl' });
    expect(slugs(usa)).toEqual([slug]);
  });

  it('con un correo que ya tiene cuenta responde igual y avisa a su dueno', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const otro = new Browser(app);
    const res = await otro.call('POST', '/api/account/register', {
      email: 'KEVIN@ejemplo.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ ok: true });
    expect(enviados).toEqual([
      ['kevin@ejemplo.cl', expect.stringContaining('/entrar/'), 'ya-tienes-cuenta'],
    ]);
    expect((await otro.call('GET', '/api/me')).body.account).toBeNull();
  });

  it('quien pide la cuenta con un correo ajeno no se queda con ella', async () => {
    const atacante = new Browser(app);
    await atacante.call('POST', '/api/account/register', {
      email: 'victima@ejemplo.cl',
      password: 'clave-del-atacante',
    });
    const suyo = ultimoToken();
    enviados = [];
    await prisma.loginLink.updateMany({ data: { createdAt: new Date(Date.now() - 2 * 3600_000) } });

    // La victima crea la suya mas tarde, con su clave, y abre su enlace.
    const victima = new Browser(app);
    await peleon(victima);
    await confirmar(victima, 'victima@ejemplo.cl', 'clave-de-la-victima');

    const entraAtacante = await new Browser(app).call('POST', '/api/account/login', {
      email: 'victima@ejemplo.cl',
      password: 'clave-del-atacante',
    });
    expect(entraAtacante.status).toBe(401);
    // Y el enlace que nunca le llego al atacante tampoco vale ya.
    const tarde = await atacante.call('POST', '/api/account/link/use', { token: suyo });
    expect(tarde.status).not.toBe(200);
    expect((await atacante.call('GET', '/api/me')).body.account).toBeNull();
  });

  it('si el navegador ya tiene cuenta da 409', async () => {
    const { browser } = await conCuenta('kevin@ejemplo.cl');
    const res = await browser.call('POST', '/api/account/register', {
      email: 'otro@ejemplo.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Ya has entrado con una cuenta');
  });
});

describe('entrar', () => {
  it('otro navegador ve los peleones y puede pelear con ellos', async () => {
    const { slug } = await conCuenta('kevin@ejemplo.cl');
    const rival = await peleon(new Browser(app), 'rival');

    const movil = new Browser(app);
    const res = await movil.call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(200);
    expect(slugs(res)).toEqual([slug]);
    expect(res.body.account).toMatchObject({ email: 'kevin@ejemplo.cl' });

    const pelea = await movil.call('POST', `/api/brutes/${slug}/fights`, { opponentSlug: rival });
    expect(pelea.status).toBe(200);
  });

  it('adopta los peleones anonimos del navegador y borra su guardian', async () => {
    const { slug } = await conCuenta('kevin@ejemplo.cl');
    const movil = new Browser(app);
    const anonimo = await peleon(movil, 'anonimo');
    const guardianes = await prisma.keeper.count();

    const res = await movil.call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
      adoptar: true,
    });
    expect(slugs(res)).toEqual([slug, anonimo].sort());
    expect(await prisma.keeper.count()).toBe(guardianes - 1);
  });

  it('sin pedirlo, los peleones del navegador no se van con la cuenta', async () => {
    // Quien entra con el enlace o la clave de otro no le regala los suyos.
    const { slug } = await conCuenta('ajena@ejemplo.cl');
    const movil = new Browser(app);
    const mio = await peleon(movil, 'mio');
    const res = await movil.call('POST', '/api/account/login', {
      email: 'ajena@ejemplo.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(200);
    expect(slugs(res)).toEqual([slug]);
    // Sigue en su guardian anonimo: su enlace de recuperacion lo trae de vuelta.
    const brute = await prisma.brute.findUniqueOrThrow({
      where: { slug: mio },
      include: { keeper: true },
    });
    expect(brute.keeper?.email).toBeNull();
  });

  it('antes de abrir un enlace se puede ver a que cuenta entra, sin gastarlo', async () => {
    await conCuenta('kevin@ejemplo.cl');
    await new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    const token = ultimoToken();
    const vista = await new Browser(app).call('GET', `/api/account/link/${token}`);
    expect(vista.status).toBe(200);
    expect(vista.body).toEqual({ email: 'kevin@ejemplo.cl', crea: false, tuyo: false });
    expect((await new Browser(app).call('POST', '/api/account/link/use', { token })).status).toBe(
      200,
    );
    expect((await new Browser(app).call('GET', `/api/account/link/${token}`)).status).toBe(410);
    expect((await new Browser(app).call('GET', '/api/account/link/no-existe')).status).toBe(404);
    // El de confirmar, abierto en el navegador que pidio la cuenta, es suyo.
    const pide = new Browser(app);
    await peleon(pide);
    await pide.call('POST', '/api/account/register', {
      email: 'nueva@ejemplo.cl',
      password: CLAVE,
    });
    const suyo = await pide.call('GET', `/api/account/link/${ultimoToken()}`);
    expect(suyo.body).toEqual({ email: 'nueva@ejemplo.cl', crea: true, tuyo: true });
  });

  it('con otra cuenta abierta no mueve los peleones de esa cuenta', async () => {
    const x = await conCuenta('x@ejemplo.cl');
    const y = await conCuenta('y@ejemplo.cl');

    const res = await x.browser.call('POST', '/api/account/login', {
      email: 'y@ejemplo.cl',
      password: CLAVE,
    });
    expect(slugs(res)).toEqual([y.slug]);

    const deX = await new Browser(app).call('POST', '/api/account/login', {
      email: 'x@ejemplo.cl',
      password: CLAVE,
    });
    expect(slugs(deX)).toEqual([x.slug]);
  });

  it('compara el correo normalizado', async () => {
    await confirmar(new Browser(app), '  Kevin@X.cl ');
    const res = await new Browser(app).call('POST', '/api/account/login', {
      email: 'kevin@x.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(200);
  });

  it('correo inexistente y clave mala dan el mismo 401', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const mala = await new Browser(app).call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: 'otra-clave',
    });
    const nadie = await new Browser(app).call('POST', '/api/account/login', {
      email: 'nadie@ejemplo.cl',
      password: CLAVE,
    });
    expect(mala.status).toBe(401);
    expect(nadie.status).toBe(401);
    expect(mala.body).toEqual(nadie.body);
    expect(mala.body.error).toBe('Correo o contraseña incorrectos');
  });
});

describe('enlace de acceso', () => {
  it('entra una sola vez', async () => {
    const { slug } = await conCuenta('kevin@ejemplo.cl');
    const movil = new Browser(app);
    const pide = await movil.call('POST', '/api/account/link', { email: 'Kevin@ejemplo.cl' });
    expect(pide.status).toBe(200);
    expect(pide.body).toEqual({ ok: true });
    expect(enviados).toHaveLength(1);
    expect(enviados[0]![0]).toBe('kevin@ejemplo.cl');

    const token = ultimoToken();
    const usa = await movil.call('POST', '/api/account/link/use', { token });
    expect(usa.status).toBe(200);
    expect(slugs(usa)).toEqual([slug]);

    const otraVez = await new Browser(app).call('POST', '/api/account/link/use', { token });
    expect(otraVez.status).toBe(410);
    expect(otraVez.body.error).toBe('Ese enlace ha caducado o ya se usó. Pide otro.');
  });

  it('caduca', async () => {
    await conCuenta('kevin@ejemplo.cl');
    await new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    await prisma.loginLink.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await new Browser(app).call('POST', '/api/account/link/use', {
      token: ultimoToken(),
    });
    expect(res.status).toBe(410);
  });

  it('un token inventado da 404', async () => {
    const res = await new Browser(app).call('POST', '/api/account/link/use', {
      token: 'inventado',
    });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Ese enlace no vale');
  });

  it('para un correo sin cuenta responde ok y no envia nada', async () => {
    const res = await new Browser(app).call('POST', '/api/account/link', {
      email: 'nadie@ejemplo.cl',
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(enviados).toHaveLength(0);
  });

  it('sin mailer da 503', async () => {
    const sinCorreo = await buildApp({ authLimit: 100_000, mailer: null });
    try {
      const res = await new Browser(sinCorreo).call('POST', '/api/account/link', {
        email: 'kevin@ejemplo.cl',
      });
      expect(res.status).toBe(503);
      expect(res.body.error).toBe('Ahora mismo no podemos enviar correos');
    } finally {
      await sinCorreo.close();
    }
  });
});

describe('cambiar la clave y salir', () => {
  it('cambiar la clave cierra las demas sesiones', async () => {
    const { browser } = await conCuenta('kevin@ejemplo.cl');
    const movil = new Browser(app);
    await movil.call('POST', '/api/account/login', { email: 'kevin@ejemplo.cl', password: CLAVE });

    const res = await browser.call('POST', '/api/account/password', { password: 'clave-nueva-2' });
    expect(res.status).toBe(200);

    expect((await movil.call('GET', '/api/me')).body.account).toBeNull();
    expect((await browser.call('GET', '/api/me')).body.account).toMatchObject({
      email: 'kevin@ejemplo.cl',
    });
    const nueva = await new Browser(app).call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: 'clave-nueva-2',
    });
    expect(nueva.status).toBe(200);
  });

  it('cambiar la clave sin cuenta da 401', async () => {
    const browser = new Browser(app);
    await peleon(browser);
    const res = await browser.call('POST', '/api/account/password', { password: 'clave-nueva-2' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Entra en tu cuenta primero');
  });

  it('salir deja el navegador anonimo y los peleones en la cuenta', async () => {
    const { browser, slug } = await conCuenta('kevin@ejemplo.cl');
    const res = await browser.call('POST', '/api/account/logout');
    expect(res.status).toBe(200);
    expect((await browser.call('GET', '/api/me')).body).toEqual({
      brutes: [],
      account: null,
      dias: { seguidos: 0, mejor: 0, jugoHoy: false },
    });

    // Salir dos veces no falla.
    expect((await browser.call('POST', '/api/account/logout')).status).toBe(200);

    const vuelve = await browser.call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    expect(slugs(vuelve)).toEqual([slug]);
  });
});

describe('limite de intentos', () => {
  it('corta al pasar de authLimit', async () => {
    const limitado = await buildApp({ authLimit: 2, mailer: null });
    try {
      const browser = new Browser(limitado);
      const intento = () =>
        browser.call('POST', '/api/account/login', { email: 'a@b.cl', password: 'xxxxxxxx' });
      expect((await intento()).status).toBe(401);
      expect((await intento()).status).toBe(401);
      expect((await intento()).status).toBe(429);
    } finally {
      await limitado.close();
    }
  });
});

describe('fuerza bruta contra un correo', () => {
  it('tras 10 fallos seguidos ese correo no admite clave durante un rato, desde ninguna IP', async () => {
    await conCuenta('kevin@ejemplo.cl');
    for (let i = 0; i < 10; i++) {
      const mala = await new Browser(app).call('POST', '/api/account/login', {
        email: 'kevin@ejemplo.cl',
        password: `mala-${i}`,
      });
      expect(mala.status).toBe(401);
    }
    const buena = await new Browser(app).call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    expect(buena.status).toBe(429);
    expect(buena.body.error).toBe(
      'Demasiados intentos con este correo. Espera 15 minutos o entra con un enlace.',
    );
    // El enlace por correo sigue sirviendo para entrar.
    await new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    const usa = await new Browser(app).call('POST', '/api/account/link/use', {
      token: ultimoToken(),
    });
    expect(usa.status).toBe(200);
  });

  it('un correo sin cuenta se bloquea igual: el bloqueo no dice quien tiene cuenta', async () => {
    for (let i = 0; i < 10; i++) {
      await new Browser(app).call('POST', '/api/account/login', {
        email: 'nadie@ejemplo.cl',
        password: `mala-${i}`,
      });
    }
    const res = await new Browser(app).call('POST', '/api/account/login', {
      email: 'nadie@ejemplo.cl',
      password: CLAVE,
    });
    expect(res.status).toBe(429);
  });

  it('entrar bien pone el contador a cero', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const intento = (password: string) =>
      new Browser(app).call('POST', '/api/account/login', { email: 'kevin@ejemplo.cl', password });
    for (let i = 0; i < 9; i++) await intento('mala');
    expect((await intento(CLAVE)).status).toBe(200);
    for (let i = 0; i < 9; i++) await intento('mala');
    expect((await intento(CLAVE)).status).toBe(200);
  });

  it('entrar con un hash de coste viejo lo rehace con el actual', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const viejo = await hashPassword(CLAVE, { N: 16384, r: 8, p: 1 });
    await prisma.keeper.update({
      where: { email: 'kevin@ejemplo.cl' },
      data: { passwordHash: viejo },
    });
    scrypt.real = true;
    try {
      await new Browser(app).call('POST', '/api/account/login', {
        email: 'kevin@ejemplo.cl',
        password: CLAVE,
      });
    } finally {
      scrypt.real = false;
    }
    const { passwordHash } = await prisma.keeper.findUniqueOrThrow({
      where: { email: 'kevin@ejemplo.cl' },
    });
    expect(passwordHash).toMatch(/^scrypt\$16384\$8\$5\$/);
  });
});

describe('cambiar la contrasena', () => {
  async function conClave(): Promise<Browser> {
    await conCuenta('kevin@ejemplo.cl');
    const browser = new Browser(app);
    await browser.call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
    });
    return browser;
  }

  it('entrado con la clave, pide la actual', async () => {
    const browser = await conClave();
    expect((await browser.call('GET', '/api/me')).body.account.cambiarSinClave).toBe(false);
    const sin = await browser.call('POST', '/api/account/password', { password: 'nueva-clave-1' });
    expect(sin.status).toBe(400);
    expect(sin.body.error).toBe('Escribe tu contraseña actual');
    const mala = await browser.call('POST', '/api/account/password', {
      password: 'nueva-clave-1',
      actual: 'no-es-esta',
    });
    expect(mala.status).toBe(401);
    expect(mala.body.error).toBe('La contraseña actual no es esa');
    const buena = await browser.call('POST', '/api/account/password', {
      password: 'nueva-clave-1',
      actual: CLAVE,
    });
    expect(buena.status).toBe(200);
  });

  it('recien entrado con un enlace no la pide: asi se recupera una clave olvidada', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const browser = new Browser(app);
    await browser.call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    await browser.call('POST', '/api/account/link/use', { token: ultimoToken() });
    expect((await browser.call('GET', '/api/me')).body.account.cambiarSinClave).toBe(true);
    const res = await browser.call('POST', '/api/account/password', { password: 'nueva-clave-1' });
    expect(res.status).toBe(200);
  });

  it('pasados 15 minutos desde el enlace, ya la pide', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const browser = new Browser(app);
    await browser.call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    await browser.call('POST', '/api/account/link/use', { token: ultimoToken() });
    await prisma.session.updateMany({ data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
    const res = await browser.call('POST', '/api/account/password', { password: 'nueva-clave-1' });
    expect(res.status).toBe(400);
  });
});

describe('arreglos de la revision', () => {
  it('adoptar al entrar suelta los reclutas que pasan a ser del mismo dueno', async () => {
    const { slug: maestro } = await conCuenta('kevin@ejemplo.cl');
    const fuera = new Browser(app);
    await fuera.call('POST', '/api/brutes', {
      name: unique('recluta'),
      gender: 'male',
      masterSlug: maestro,
    });
    expect((await fuera.call('GET', `/api/brutes/${maestro}`)).body.pupils).toBe(1);
    await fuera.call('POST', '/api/account/login', {
      email: 'kevin@ejemplo.cl',
      password: CLAVE,
      adoptar: true,
    });
    expect((await fuera.call('GET', `/api/brutes/${maestro}`)).body.pupils).toBe(0);
  });

  it('crear cuenta rota la cookie del navegador', async () => {
    const browser = new Browser(app);
    await peleon(browser);
    const antes = browser.cookieActual;
    await confirmar(browser, 'k@x.cl');
    expect(browser.cookieActual).toBeDefined();
    expect(browser.cookieActual).not.toBe(antes);
    expect((await browser.call('GET', '/api/me')).body.account).toMatchObject({ email: 'k@x.cl' });
  });

  it('pedir enlace responde ok aunque el correo falle', async () => {
    const roto = await buildApp({
      authLimit: 100_000,
      mailer: () => Promise.reject(new Error('Resend caido')),
    });
    try {
      await prisma.keeper.create({
        data: { email: 'k@x.cl', passwordHash: await hashPassword(CLAVE) },
      });
      const crea = await new Browser(roto).call('POST', '/api/account/register', {
        email: 'otra@x.cl',
        password: CLAVE,
      });
      expect(crea.status).toBe(202);
      const res = await new Browser(roto).call('POST', '/api/account/link', { email: 'k@x.cl' });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true });
    } finally {
      await roto.close();
    }
  });

  it('no manda mas de un enlace por minuto al mismo correo', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const pedir = () =>
      new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    expect((await pedir()).body).toEqual({ ok: true });
    expect((await pedir()).body).toEqual({ ok: true });
    expect(enviados).toHaveLength(1);
  });

  it('quien agota los enlaces de otro no le deja sin entrar: al caducar, se mandan mas', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const pedir = async () => {
      // Fuera del minuto de espera entre uno y otro.
      await prisma.loginLink.updateMany({
        data: { createdAt: new Date(Date.now() - 2 * 60_000) },
      });
      return new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    };
    for (let i = 0; i < 6; i++) await pedir();
    expect(enviados).toHaveLength(5);
    // Los cinco caducan: el dueno puede pedir uno y le llega.
    await prisma.loginLink.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await pedir();
    expect(enviados).toHaveLength(6);
  });

  it('cambiar la clave invalida los enlaces pendientes', async () => {
    const { browser } = await conCuenta('kevin@ejemplo.cl');
    await new Browser(app).call('POST', '/api/account/link', { email: 'kevin@ejemplo.cl' });
    const token = ultimoToken();
    await browser.call('POST', '/api/account/password', { password: 'clave-nueva-2' });
    const res = await new Browser(app).call('POST', '/api/account/link/use', { token });
    expect(res.status).toBe(410);
  });
});

describe('pendientes de la revision', () => {
  it('dos entradas a la vez desde un navegador anonimo no fallan', async () => {
    await conCuenta('kevin@ejemplo.cl');
    const movil = new Browser(app);
    const anonimo = await peleon(movil, 'doble');
    const entrar = () =>
      movil.call('POST', '/api/account/login', {
        email: 'kevin@ejemplo.cl',
        password: CLAVE,
        adoptar: true,
      });
    const [a, b] = await Promise.all([entrar(), entrar()]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const brute = await prisma.brute.findUnique({ where: { slug: anonimo } });
    expect(brute?.keeperId).not.toBeNull();
  });

  it('cerrar sesion sin cuenta no hace nada: los peleones siguen ahi', async () => {
    const browser = new Browser(app);
    const slug = await peleon(browser);
    expect((await browser.call('POST', '/api/account/logout')).status).toBe(200);
    expect(slugs(await browser.call('GET', '/api/me'))).toEqual([slug]);
  });
});
