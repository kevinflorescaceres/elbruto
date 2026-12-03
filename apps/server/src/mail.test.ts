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

    await resendMailer('re_x', 'Camorra <acceso@florescaceres.cl>')('a@b.cl', 'https://x/entrar/t');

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
    await expect(resendMailer('re_x', 'a@b.cl')('c@d.cl', 'u')).rejects.toThrow('422');
  });
});

describe('mailerFromEnv', () => {
  it('con clave y remitente usa Resend', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const mailer = mailerFromEnv(log(), { RESEND_API_KEY: 're_x', MAIL_FROM: 'a@b.cl' });
    await mailer?.('c@d.cl', 'u');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('sin clave y fuera de produccion, el enlace va al log', async () => {
    const l = log();
    const mailer = mailerFromEnv(l, { NODE_ENV: 'development' });
    await mailer?.('c@d.cl', 'http://localhost/entrar/t');
    expect(l.info).toHaveBeenCalledWith(expect.stringContaining('http://localhost/entrar/t'));
  });

  it('sin clave y en produccion, no hay mailer', () => {
    expect(mailerFromEnv(log(), { NODE_ENV: 'production' })).toBeNull();
  });
});
