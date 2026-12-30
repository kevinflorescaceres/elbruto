import { BlockList, isIP } from 'node:net';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, {
  type FastifyInstance,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { registerAccountRoutes } from './account.js';
import { registerAvisoGeneral } from './avisoGeneral.js';
import { registerAvisos } from './avisos.js';
import { registerPush } from './push.js';
import { registerDuos } from './duos.js';
import { registerHoy } from './hoy.js';
import { registerLogros } from './logros.js';
import { registerRankings } from './rankings.js';
import { registerRecomendadas } from './recomendadas.js';
import { migrarCookieVieja } from './keeper.js';
import { mailerFromEnv, type Mailer } from './mail.js';
import { redactarTokens } from './redact.js';
import { registerRoutes } from './routes.js';
import { registerOg } from './ogImagen.js';
import { registerMedidas } from './medidas.js';
import { registerWeb } from './web.js';

export interface AppOptions {
  /** Peticiones por minuto y por IP. */
  globalLimit?: number;
  /** Creaciones de luchador y denuncias por hora y por IP (PLAN.md §4). */
  createLimit?: number;
  /** Combates 2v2 por minuto y por IP. No es un limite de juego: solo frena scripts. */
  duoLimit?: number;
  /** Imagenes de vista previa por minuto y por IP: cada una nueva se dibuja (ogImagen.ts). */
  ogLimit?: number;
  /** Intentos de entrar, crear cuenta o pedir enlace, por hora y por IP. */
  authLimit?: number;
  /** Envio de los enlaces de acceso. Por defecto, segun RESEND_API_KEY; null, sin correo. */
  mailer?: Mailer | null;
  /** El build del frontend; por defecto, el de apps/web. Los tests ponen uno de mentira. */
  webDist?: string;
}

/**
 * Detras de un proxy (Fly, Railway, Render) todas las peticiones llegan con la
 * IP del proxy: sin esto el rate limit por IP no protege de nada. Creerse la
 * cabecera a ciegas es peor, porque cualquiera la falsifica; por eso se declara
 * cuantos saltos hay. TRUST_PROXY=1 cubre los tres.
 */
function trustProxyFrom(valor: string | undefined): FastifyServerOptions['trustProxy'] {
  if (valor === undefined || valor === '' || valor === 'false') return false;
  if (valor === 'true') return true;
  // Un numero son saltos de confianza; Fastify solo lo admite como funcion.
  if (/^\d+$/.test(valor)) {
    const saltos = Number(valor);
    return (_direccion: string, salto: number) => salto < saltos;
  }
  // Cualquier otra cosa es una IP o un rango (por ejemplo "10.0.0.0/8").
  return valor;
}

/**
 * Los rangos de TRUST_PROXY, para preguntar si una IP es de un proxy de confianza.
 * Null si TRUST_PROXY no es una lista de rangos (sin proxy, o un numero de saltos).
 */
export function rangosDeConfianza(valor: string | undefined): BlockList | null {
  if (valor === undefined || !/[.:]/.test(valor)) return null;
  const lista = new BlockList();
  for (const trozo of valor.split(',')) {
    const [ip = '', prefijo] = trozo.trim().split('/');
    const familia = isIP(ip) === 6 ? 'ipv6' : 'ipv4';
    if (prefijo === undefined) lista.addAddress(ip, familia);
    else lista.addSubnet(ip, Number(prefijo), familia);
  }
  return lista;
}

/** Si la IP esta en los rangos, con o sin el prefijo ::ffff: de IPv4 en IPv6. */
function dentro(rangos: BlockList, ip: string): boolean {
  const limpia = ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4 ? ip.slice(7) : ip;
  const familia = isIP(limpia);
  if (familia === 0) return false;
  return rangos.check(limpia, familia === 6 ? 'ipv6' : 'ipv4');
}

/**
 * Un limite leido del entorno. RATE_LIMIT_PER_MINUTE y RATE_LIMIT_CREATE_PER_HOUR
 * solo existen para el e2e, que juega varias partidas seguidas desde una sola IP;
 * en produccion no se ponen.
 */
export function limiteDesde(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : porDefecto;
}

export async function buildApp({
  globalLimit = limiteDesde(process.env.RATE_LIMIT_PER_MINUTE, 120),
  createLimit = limiteDesde(process.env.RATE_LIMIT_CREATE_PER_HOUR, 5),
  duoLimit = 10,
  ogLimit = 20,
  authLimit = 20,
  mailer,
  webDist,
}: AppOptions = {}): Promise<FastifyInstance> {
  // Detras de un proxy (Fly, Railway, Render) todas las peticiones llegan con la
  // IP del proxy: sin esto el rate limit por IP no protege de nada. Confiar a
  // ciegas es peor, porque cualquiera falsifica X-Forwarded-For; por eso se
  // declara cuantos saltos hay. TRUST_PROXY=1 cubre los tres.
  const options: FastifyServerOptions = {
    logger:
      process.env.NODE_ENV === 'test'
        ? false
        : {
            serializers: {
              // Como el de Fastify, pero sin la llave de /claim/<token> ni /entrar/<token>.
              req: (req: FastifyRequest) => ({
                method: req.method,
                url: redactarTokens(req.url),
                host: req.host,
                remoteAddress: req.ip,
              }),
            },
          },
    trustProxy: trustProxyFrom(process.env.TRUST_PROXY),
  };
  const app = Fastify(options);

  /*
   * Solo por Cloudflare (EXIGIR_PROXY=true, en deploy.yml). Quien va directo a la
   * IP del VPS se saltaba el WAF y la proteccion DDoS de Cloudflare. No se cierra
   * en el firewall: el VPS lo comparten otras apps que no van por Cloudflare, y
   * los puertos que publica Docker se saltan ufw. kamal-proxy anade a
   * X-Forwarded-For quien le hablo: por Cloudflare es un borde, que esta en
   * TRUST_PROXY; directo, el que llama. `request.ips` va del mas cercano al mas
   * lejano y se corta en el primero que no es de confianza, asi que `ips[1]` es
   * ese salto. El healthcheck de kamal-proxy llega sin cabecera y queda fuera.
   */
  const noIndexar = process.env.NO_INDEX === 'true';
  const rangos =
    process.env.EXIGIR_PROXY === 'true' ? rangosDeConfianza(process.env.TRUST_PROXY) : null;
  if (rangos !== null) {
    app.addHook('onRequest', (request, reply, done) => {
      const salto = request.ips?.[1];
      if (request.url === '/api/health' || (salto !== undefined && dentro(rangos, salto))) {
        done();
        return;
      }
      reply.code(403).send({ error: 'Entra por https://camorra.florescaceres.cl' });
    });
  }

  await app.register(cookie);
  app.addHook('onRequest', (request, reply, done) => {
    migrarCookieVieja(request, reply);
    done();
  });
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        // Las fuentes vienen de Google (index.html); lo demas, de aqui.
        styleSrc: ["'self'"],
        fontSrc: ["'self'"],
        // Pixi puede crear texturas e hilos desde blobs.
        imgSrc: ["'self'", 'data:', 'blob:'],
        workerSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        // Nadie mete /claim/<token> ni /entrar/<token> en un iframe para enganar al jugador.
        frameAncestors: ["'none'"],
        // Sin upgrade-insecure-requests: Cloudflare ya fuerza HTTPS, y el e2e va por http.
      },
    },
    // /claim y /entrar llevan una llave en la ruta: que no viaje como Referer a nadie.
    referrerPolicy: { policy: 'no-referrer' },
    frameguard: { action: 'deny' },
    hsts: { maxAge: 31536000, includeSubDomains: false },
    // Las fuentes de Google no mandan las cabeceras que COEP exigiria.
    crossOriginEmbedderPolicy: false,
  });
  app.addHook('onSend', (_request, reply, payload, done) => {
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    // Staging (deploy.staging.yml): que los buscadores no indexen la copia.
    if (noIndexar) reply.header('X-Robots-Tag', 'noindex, nofollow');
    done(null, payload);
  });
  /*
   * Lo de /assets queda fuera del tope global: son ficheros con hash, inmutables
   * y baratos de servir, y una pagina carga varios. Si contaran, quien navega
   * deprisa (o varios jugadores tras una misma IP) recibia 429 hasta en el CSS y
   * veia la pagina sin estilos. El tope sigue protegiendo la API y el HTML.
   */
  await app.register(rateLimit, {
    max: globalLimit,
    timeWindow: '1 minute',
    allowList: (request) => request.url.startsWith('/assets/'),
    // El plugin lo dice en ingles y la web ensena el mensaje tal cual.
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'Demasiados intentos seguidos. Espera un rato y vuelve a probar.',
    }),
  });

  /**
   * Nada de /api se guarda en cache. Estas respuestas dicen QUIEN ERES (/me, el
   * puesto, las peleas que te quedan) y sin esta cabecera un navegador o un
   * proxy intermedio puede reutilizar la de una persona para otra: los peleones
   * de otro apareciendo en tu lista. El resto son estado de juego que cambia a
   * cada pelea y que nunca conviene servir viejo.
   */
  app.addHook('onSend', (request, reply, payload, done) => {
    if (request.url.startsWith('/api/')) {
      reply.header('Cache-Control', 'no-store, private');
      reply.header('Vary', 'Cookie');
    }
    done(null, payload);
  });

  registerRoutes(app, { createLimit });
  registerDuos(app, { duoLimit });
  registerOg(app, { ogLimit });
  registerAvisoGeneral(app);
  registerAvisos(app);
  registerHoy(app);
  registerLogros(app);
  registerRankings(app);
  registerRecomendadas(app);
  registerPush(app);
  registerMedidas(app);
  registerAccountRoutes(app, {
    authLimit,
    mailer: mailer === undefined ? mailerFromEnv(app.log) : mailer,
  });
  // En produccion el mismo servidor sirve el frontend; en desarrollo lo hace Vite.
  await registerWeb(app, webDist);
  return app;
}
