/**
 * Envio de los enlaces de acceso por correo, con la API HTTP de Resend
 * (https://resend.com/docs/api-reference/emails/send-email), sin su SDK.
 *
 * RESEND_API_KEY es secreta; MAIL_FROM va en claro y su dominio tiene que estar
 * verificado en Resend. Sin clave: en desarrollo el enlace sale en el log, y en
 * produccion no hay mailer (pedir un enlace responde 503).
 */

/** Manda a `to` el enlace `url`. Lanza si no se ha podido enviar. */
export type Mailer = (to: string, url: string) => Promise<void>;

const SUBJECT = 'Tu enlace para entrar en Camorra';

const text = (url: string): string =>
  [
    'Para entrar en Camorra, abre este enlace (vale 30 minutos y una sola vez):',
    '',
    url,
    '',
    'Si no lo has pedido tú, ignora este correo.',
  ].join('\n');

export function resendMailer(apiKey: string, from: string): Mailer {
  return async (to, url) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: SUBJECT, text: text(url) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Resend respondio ${res.status}`);
  };
}

export function mailerFromEnv(
  log: { info(msg: string): void },
  env: NodeJS.ProcessEnv = process.env,
): Mailer | null {
  const { RESEND_API_KEY: apiKey, MAIL_FROM: from } = env;
  if (apiKey !== undefined && apiKey !== '' && from !== undefined && from !== '') {
    return resendMailer(apiKey, from);
  }
  if (env.NODE_ENV === 'production') return null;
  return (to, url) => {
    log.info(`Enlace de acceso para ${to}: ${url}`);
    return Promise.resolve();
  };
}
