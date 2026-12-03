/**
 * Envio de los enlaces de acceso por correo, con la API HTTP de Resend
 * (https://resend.com/docs/api-reference/emails/send-email), sin su SDK.
 *
 * RESEND_API_KEY es secreta; MAIL_FROM va en claro y su dominio tiene que estar
 * verificado en Resend. Sin clave: en desarrollo el enlace sale en el log, y en
 * produccion no hay mailer (pedir un enlace responde 503).
 */

import { appendFile } from 'node:fs/promises';

/**
 * - acceso: entrar sin contrasena.
 * - confirmar: la cuenta pedida no existe hasta que se abre este enlace.
 * - ya-tienes-cuenta: alguien quiso crear una cuenta con un correo que ya la tiene.
 */
export type TipoCorreo = 'acceso' | 'confirmar' | 'ya-tienes-cuenta';

/** Manda a `to` el enlace `url`. Lanza si no se ha podido enviar. */
export type Mailer = (to: string, url: string, tipo: TipoCorreo) => Promise<void>;

const VALE = '(vale 30 minutos y una sola vez)';
const IGNORA = 'Si no lo has pedido tú, ignora este correo.';

const CORREOS: Record<TipoCorreo, { asunto: string; texto: (url: string) => string[] }> = {
  acceso: {
    asunto: 'Tu enlace para entrar en Camorra',
    texto: (url) => [`Para entrar en Camorra, abre este enlace ${VALE}:`, '', url, '', IGNORA],
  },
  confirmar: {
    asunto: 'Confirma tu cuenta de Camorra',
    texto: (url) => [
      `Para crear tu cuenta de Camorra con este correo, abre este enlace ${VALE}:`,
      '',
      url,
      '',
      `${IGNORA} Sin abrirlo, la cuenta no se crea.`,
    ],
  },
  'ya-tienes-cuenta': {
    asunto: 'Ya tienes una cuenta en Camorra',
    texto: (url) => [
      'Alguien ha intentado crear una cuenta de Camorra con este correo, pero ya tienes una.',
      `Si eras tú, entra con este enlace ${VALE}:`,
      '',
      url,
      '',
      `${IGNORA} Tu cuenta sigue igual.`,
    ],
  },
};

export function resendMailer(apiKey: string, from: string): Mailer {
  return async (to, url, tipo) => {
    const { asunto, texto } = CORREOS[tipo];
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: asunto, text: texto(url).join('\n') }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Resend respondio ${res.status}`);
  };
}

/** Cada correo, una linea JSON en `ruta`. Solo para el e2e, que no manda correos de verdad. */
export function outboxMailer(ruta: string): Mailer {
  return (to, url, tipo) => appendFile(ruta, `${JSON.stringify({ to, url, tipo })}\n`);
}

export function mailerFromEnv(
  log: { info(msg: string): void },
  env: NodeJS.ProcessEnv = process.env,
): Mailer | null {
  const { RESEND_API_KEY: apiKey, MAIL_FROM: from, MAIL_OUTBOX: outbox } = env;
  // Lo pone el e2e (playwright.config.ts), que corre con NODE_ENV=production.
  if (outbox !== undefined && outbox !== '') return outboxMailer(outbox);
  if (apiKey !== undefined && apiKey !== '' && from !== undefined && from !== '') {
    return resendMailer(apiKey, from);
  }
  if (env.NODE_ENV === 'production') return null;
  return (to, url, tipo) => {
    log.info(`Correo (${tipo}) para ${to}: ${url}`);
    return Promise.resolve();
  };
}
