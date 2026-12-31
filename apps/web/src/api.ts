/**
 * Cliente de la API. Cada respuesta se valida con los esquemas de
 * `@camorra/shared`: es el otro extremo del contrato que ya cumple el servidor.
 */
import type { z } from 'zod/mini';
import type { AparienciaElegida, Gender, ManejoArmas } from '@camorra/engine';
import {
  type FeedbackBody,
  avisoCompetenciaSchema,
  avisoGeneralSchema,
  avisoPeleasSchema,
  pushClaveResponse,
  pushSubscriptionBody,
  type PushSubscriptionBody,
  bruteProfileSchema,
  claimResponse,
  loginLinkPreview,
  claimPreviewResponse,
  createBruteResponse,
  duoListSchema,
  duoMeSchema,
  duoReplaySchema,
  duoRivalsSchema,
  startDuoResponse,
  type DuoRivalRef,
  fightListSchema,
  fightReplaySchema,
  levelUpResponse,
  type LevelUpBody,
  manasResponse,
  manejoSchema,
  meSchema,
  okResponse,
  pendienteSchema,
  nombrePropuestoSchema,
  opponentsSchema,
  aspectoResponse,
  type AspectoBody,
  type PuntosBody,
  puntosResponse,
  buscadosSchema,
  defensasSchema,
  temidosSchema,
  altosSchema,
  rankingHoySchema,
  rankingSchema,
  reclutasSchema,
  logrosSchema,
  hoySchema,
  rankingsSchema,
  recomendadasSchema,
  startFightResponse,
  type SoloRivales,
} from '@camorra/shared';
import { apuntarRespuesta } from './mantenimiento.js';

/** Lo que trae el HTML, ya validado: cada parte con su clave en la cache de React Query. */
type Inicial = readonly [clave: readonly string[], datos: unknown];

/**
 * Los datos que el servidor mete en el HTML (`datosIniciales`, apps/server/src/web.ts): quien
 * eres y, en la pagina de una pelea, la pelea; en la ficha, el peleon y sus peleas. Con ellos
 * se pinta la primera pagina sin esperar otro viaje. Se validan como cualquier respuesta; lo que no este (en desarrollo lo
 * sirve Vite) o no encaje no sale, y la web lo pide como siempre. Se leen una vez: tras un
 * cambio de cuenta ya no valen.
 */
export function datosDelHtml(): Inicial[] {
  const bloque = document.getElementById('datos-iniciales');
  if (bloque === null) return [];
  bloque.remove();
  let datos: {
    me?: unknown;
    aviso?: unknown;
    pelea?: { tipo?: unknown; id?: unknown; datos?: unknown };
    ficha?: { slug?: unknown; brute?: unknown; fights?: unknown };
  } | null;
  try {
    datos = JSON.parse(bloque.textContent ?? '') as typeof datos;
  } catch {
    return [];
  }
  const salen: Inicial[] = [];
  const me = meSchema.safeParse(datos?.me);
  if (me.success) salen.push([['me'], me.data]);
  const aviso = avisoGeneralSchema.safeParse(datos?.aviso);
  if (aviso.success) salen.push([['aviso'], aviso.data]);

  const { slug, brute, fights } = datos?.ficha ?? {};
  if (typeof slug === 'string') {
    const perfil = bruteProfileSchema.safeParse(brute);
    if (perfil.success) salen.push([['brute', slug], perfil.data]);
    const peleas = fightListSchema.safeParse(fights);
    // La lista va por tandas (`useInfiniteQuery`): esta es la primera, sin cursor.
    if (peleas.success)
      salen.push([['fights', slug], { pages: [peleas.data], pageParams: [undefined] }]);
  }

  const { tipo, id, datos: combate } = datos?.pelea ?? {};
  if (typeof id !== 'string' || (tipo !== 'fight' && tipo !== 'duo')) return salen;
  const pelea = (tipo === 'fight' ? fightReplaySchema : duoReplaySchema).safeParse(combate);
  if (pelea.success) salen.push([[tipo, id], pelea.data]);
  return salen;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T extends z.ZodMiniType>(
  schema: T,
  path: string,
  init?: { method: 'POST'; body: unknown },
  { timeoutMs }: { timeoutMs?: number } = {},
): Promise<z.infer<T>> {
  // Un `setTimeout` y no `AbortSignal.timeout`: se limpia al contestar y los
  // tests pueden adelantar el reloj. Cubre tambien la lectura del cuerpo.
  const corte = timeoutMs === undefined ? null : new AbortController();
  const reloj = corte === null ? null : setTimeout(() => corte.abort(), timeoutMs);
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`/api${path}`, {
      method: init?.method ?? 'GET',
      headers: { 'content-type': 'application/json' },
      ...(init === undefined ? {} : { body: JSON.stringify(init.body) }),
      ...(corte === null ? {} : { signal: corte.signal }),
    });
    body = await response.json().catch(() => null);
  } finally {
    if (reloj !== null) clearTimeout(reloj);
  }
  apuntarRespuesta(response.status, body);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body
        ? String(body.error)
        : response.status === 503
          ? 'Estamos de mantenimiento. El juego vuelve en un rato.'
          : 'No se ha podido contactar con el servidor';
    throw new ApiError(response.status, message);
  }
  return schema.parse(body);
}

const post = (body: unknown) => ({ method: 'POST', body }) as const;

/**
 * Lo que espera el aviso de peleas antes de rendirse. Va delante de las
 * novedades en la fila de `Pagina`: con la red colgada, sin tope, la fila se
 * quedaba esperando y las novedades no salian nunca. Rendido, el aviso espera a
 * la proxima visita.
 */
export const AVISO_TIMEOUT_MS = 5000;

export const api = {
  me: () => call(meSchema, '/me'),
  aviso: () => call(avisoGeneralSchema, '/aviso'),
  ranking: () => call(rankingSchema, '/ranking'),
  rankingHoy: () => call(rankingHoySchema, '/ranking/hoy'),
  buscados: () => call(buscadosSchema, '/ranking/buscados'),
  defensas: () => call(defensasSchema, '/ranking/defensas'),
  temidos: () => call(temidosSchema, '/ranking/temidos'),
  altos: () => call(altosSchema, '/ranking/altos'),
  reclutas: () => call(reclutasSchema, '/reclutas'),
  logros: () => call(logrosSchema, '/logros'),
  logrosVistos: () => call(okResponse, '/logros/vistos', post({})),
  hoy: () => call(hoySchema, '/hoy'),
  /** Las tablas de hoy, una por tramo de nivel. */
  rankings: () => call(rankingsSchema, '/rankings'),
  recomendadas: (slug: string, excluir: string[]) =>
    call(
      recomendadasSchema,
      `/brutes/${encodeURIComponent(slug)}/recomendadas?${new URLSearchParams({ excluir: excluir.join(',') })}`,
    ),
  nombrePropuesto: () => call(nombrePropuestoSchema, '/nombres/propuesto'),
  createBrute: (
    name: string,
    gender: Gender,
    masterSlug?: string,
    appearance?: AparienciaElegida,
  ) => call(createBruteResponse, '/brutes', post({ name, gender, masterSlug, appearance })),
  claimPreview: (token: string) =>
    call(claimPreviewResponse, `/claim/${encodeURIComponent(token)}`),
  claim: (token: string) => call(claimResponse, '/claim', post({ token })),

  brute: (slug: string) => call(bruteProfileSchema, `/brutes/${slug}`),
  fights: (slug: string, cursor?: string) =>
    call(
      fightListSchema,
      `/brutes/${slug}/fights${cursor === undefined ? '' : `?cursor=${encodeURIComponent(cursor)}`}`,
    ),
  /** `excluir`: los ya vistos, para pedir otra tanda sin repetirlos. `buscar`: por nombre. */
  opponents: (slug: string, solo?: SoloRivales, excluir: string[] = [], buscar = '') => {
    const query = new URLSearchParams();
    if (buscar !== '') query.set('buscar', buscar);
    else if (solo !== undefined) query.set('solo', solo);
    if (excluir.length > 0) query.set('excluir', excluir.join(','));
    const qs = query.toString();
    return call(opponentsSchema, `/brutes/${slug}/opponents${qs === '' ? '' : `?${qs}`}`);
  },
  startFight: (slug: string, opponentSlug: string) =>
    call(startFightResponse, `/brutes/${slug}/fights`, post({ opponentSlug })),

  avisoPeleas: () =>
    call(avisoPeleasSchema, '/avisos/peleas', undefined, { timeoutMs: AVISO_TIMEOUT_MS }),
  /** Para la portada: tambien las de hoy ya vistas y, con `desde`, las que ya ensenaba. */
  avisoPeleasDeHoy: (desde: string | null) =>
    call(
      avisoPeleasSchema,
      `/avisos/peleas?hoy=1${desde === null ? '' : `&desde=${encodeURIComponent(desde)}`}`,
      undefined,
      { timeoutMs: AVISO_TIMEOUT_MS },
    ),
  marcarPeleasVistas: (hasta: string) => call(okResponse, '/avisos/peleas/vistas', post({ hasta })),
  /** «Ya lo vi»: fuera tambien de la portada, hasta que haya ataques posteriores. */
  descartarPeleas: (hasta: string) =>
    call(okResponse, '/avisos/peleas/descartadas', post({ hasta })),

  avisoCompetencia: () =>
    call(avisoCompetenciaSchema, '/avisos/competencia', undefined, { timeoutMs: AVISO_TIMEOUT_MS }),
  descartarCompetencia: (dia: string) =>
    call(okResponse, '/avisos/competencia/descartada', post({ dia })),

  clavePush: () => call(pushClaveResponse, '/push/clave'),
  suscribirPush: (sub: PushSubscriptionBody) =>
    call(okResponse, '/push/suscripcion', post(pushSubscriptionBody.parse(sub))),
  bajaPush: (endpoint: string) => call(okResponse, '/push/baja', post({ endpoint })),

  levelUp: (slug: string) => call(pendienteSchema, `/brutes/${slug}/level-up`),
  chooseLevelUp: (slug: string, eleccion: LevelUpBody) =>
    call(levelUpResponse, `/brutes/${slug}/level-up`, post(eleccion)),
  repartirPuntos: (slug: string, reparto: PuntosBody) =>
    call(puntosResponse, `/brutes/${slug}/puntos`, post(reparto)),
  dejarManas: (slug: string, quedan: string[]) =>
    call(manasResponse, `/brutes/${slug}/manas`, post({ quedan })),
  cambiarAspecto: (slug: string, aspecto: AspectoBody) =>
    call(aspectoResponse, `/brutes/${slug}/appearance`, post(aspecto)),

  manejo: (slug: string) => call(manejoSchema, `/brutes/${slug}/manejo`),
  guardarManejo: (slug: string, manejo: ManejoArmas) =>
    call(manejoSchema, `/brutes/${slug}/manejo`, post(manejo)),

  fight: (id: string) => call(fightReplaySchema, `/fights/${id}`),

  duoMe: () => call(duoMeSchema, '/2v2/me'),
  duoRivals: (team: readonly [string, string]) =>
    call(duoRivalsSchema, `/2v2/rivals?team=${team.map(encodeURIComponent).join(',')}`),
  startDuo: (team: readonly [string, string], rival: DuoRivalRef) =>
    call(startDuoResponse, '/2v2', post({ team, rival })),
  duoHistory: (cursor?: string) =>
    call(
      duoListSchema,
      `/2v2${cursor === undefined ? '' : `?cursor=${encodeURIComponent(cursor)}`}`,
    ),
  duo: (id: string) => call(duoReplaySchema, `/2v2/${id}`),
  feedback: (body: FeedbackBody) => call(okResponse, '/feedback', post(body)),

  register: (email: string, password: string) =>
    call(okResponse, '/account/register', post({ email, password })),
  login: (email: string, password: string, adoptar: boolean) =>
    call(meSchema, '/account/login', post({ email, password, adoptar })),
  loginLink: (email: string) => call(okResponse, '/account/link', post({ email })),
  loginLinkPreview: (token: string) =>
    call(loginLinkPreview, `/account/link/${encodeURIComponent(token)}`),
  useLoginLink: (token: string, adoptar: boolean) =>
    call(meSchema, '/account/link/use', post({ token, adoptar })),
  changePassword: (password: string, actual?: string) =>
    call(okResponse, '/account/password', post({ password, actual })),
  logout: () => call(okResponse, '/account/logout', post({})),
  report: (slug: string, reason: string) =>
    fetch('/api/reports', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, reason }),
    }).then((r) => {
      if (!r.ok) throw new ApiError(r.status, 'No se ha podido enviar la denuncia');
    }),
};
