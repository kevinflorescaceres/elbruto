/** Ayudas de los tests de integracion. Solo las importan los `*.test.ts`. */
import type { FastifyInstance, InjectOptions } from 'fastify';
import { checkName } from './names.js';

/** Un "navegador": conserva su cookie entre peticiones, y la pierde si se la borran. */
export class Browser {
  private cookie: string | undefined;

  /** La cookie que manda ahora, para ver si el servidor la ha rotado. */
  get cookieActual(): string | undefined {
    return this.cookie;
  }

  constructor(private readonly app: FastifyInstance) {}

  async call(
    method: 'GET' | 'POST',
    url: string,
    payload?: object,
  ): Promise<{ status: number; body: any }> {
    const options: InjectOptions = {
      method,
      url,
      headers: this.cookie === undefined ? {} : { cookie: this.cookie },
    };
    if (payload !== undefined) options.payload = payload;

    const res = await this.app.inject(options);
    const setCookie = res.headers['set-cookie'];
    const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    if (raw !== undefined) {
      const pair = raw.split(';')[0]!;
      this.cookie = pair.endsWith('=') ? undefined : pair;
    }
    return { status: res.statusCode, body: res.body === '' ? null : res.json() };
  }
}

/**
 * Un nombre que no se repite y que pasa `checkName`. Los 6 caracteres al azar
 * podian formar una palabra bloqueada con el prefijo ("publico" + "no..." da
 * "cono"), y la creacion respondia 400: un test que fallaba una vez de cada mil.
 */
export function unique(prefix: string): string {
  for (;;) {
    const nombre = `${prefix}${Math.random().toString(36).slice(2, 8)}`;
    if (checkName(nombre).ok) return nombre;
  }
}

/** Trunca todo entre tests: corren contra camorra_test, nunca contra desarrollo. */
export const TRUNCATE_ALL =
  'TRUNCATE "Feedback", "Report", "Fight", "LevelUpChoice", "Brute", "LoginLink", "Session", "Keeper", "Podio", "DiaCerrado", "ProgresoLogro", "LogroGanado", "Aviso" RESTART IDENTITY CASCADE';
