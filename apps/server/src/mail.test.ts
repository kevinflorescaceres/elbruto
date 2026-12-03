import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mailerFromEnv, resendMailer } from './mail.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const log = () => ({ info: vi.fn() });

describe('resendMailer', () => {
  it('envia a la API de Resend con la clave', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"id":"x"}'));
    vi.stubGlobal('fetch', fetch);

    await resendMailer('re_x', 'Camorra <acceso@florescaceres.cl>')(
      'a@b.cl',
      'https://x/entrar/t',
      'acceso',
    );

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer re_x');
    const body = JSON.parse(init.body);
    expect(body.from).toBe('Camorra <acceso@florescaceres.cl>');
    expect(body.to).toEqual(['a@b.cl']);
    expect(body.subject).toBe('Tu enlace para entrar en Camorra');
    expect(body.text).toContain('https://x/entrar/t');
  });

  it('lanza si Resend no responde 2xx', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 422 })));
    await expect(resendMailer('re_x', 'a@b.cl')('c@d.cl', 'u', 'acceso')).rejects.toThrow('422');
  });
});

describe('mailerFromEnv', () => {
  it('con clave y remitente usa Resend', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const mailer = mailerFromEnv(log(), { RESEND_API_KEY: 're_x', MAIL_FROM: 'a@b.cl' });
    await mailer?.('c@d.cl', 'u', 'acceso');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('sin clave y fuera de produccion, el enlace va al log', async () => {
    const l = log();
    const mailer = mailerFromEnv(l, { NODE_ENV: 'development' });
    await mailer?.('c@d.cl', 'http://localhost/entrar/t', 'acceso');
    expect(l.info).toHaveBeenCalledWith(expect.stringContaining('http://localhost/entrar/t'));
  });

  it('sin clave y en produccion, no hay mailer', () => {
    expect(mailerFromEnv(log(), { NODE_ENV: 'production' })).toBeNull();
  });
});

describe('cada tipo de correo dice lo suyo', () => {
  it('asunto y texto segun el tipo', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const enviar = resendMailer('re_x', 'a@b.cl');
    await enviar('c@d.cl', 'https://x/entrar/1', 'confirmar');
    await enviar('c@d.cl', 'https://x/entrar/2', 'ya-tienes-cuenta');
    const [confirmar, yaTiene] = fetch.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(confirmar.subject).toBe('Confirma tu cuenta de Camorra');
    expect(confirmar.text).toContain('https://x/entrar/1');
    expect(yaTiene.subject).toBe('Ya tienes una cuenta en Camorra');
    expect(yaTiene.text).toContain('https://x/entrar/2');
  });
});

describe('MAIL_OUTBOX (solo e2e)', () => {
  it('escribe cada correo como una linea JSON, tambien en produccion', async () => {
    const ruta = join(mkdtempSync(join(tmpdir(), 'camorra-correo-')), 'correos.jsonl');
    const mailer = mailerFromEnv(log(), { NODE_ENV: 'production', MAIL_OUTBOX: ruta });
    await mailer?.('c@d.cl', 'http://x/entrar/t', 'confirmar');
    const lineas = readFileSync(ruta, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(lineas).toEqual([{ to: 'c@d.cl', url: 'http://x/entrar/t', tipo: 'confirmar' }]);
  });
});
