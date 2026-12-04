/**
 * Cliente de la API. Cada respuesta se valida con los esquemas de
 * `@camorra/shared`: es el otro extremo del contrato que ya cumple el servidor.
 */
import type { z } from 'zod';
import type { Gender } from '@camorra/engine';
import {
  type FeedbackBody,
  avisoPeleasSchema,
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
  levelUpSchema,
  meSchema,
  okResponse,
  opponentsSchema,
  outfitResponse,
  rankingSchema,
  startFightResponse,
} from '@camorra/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T extends z.ZodType>(
  schema: T,
  path: string,
  init?: { method: 'POST'; body: unknown },
): Promise<z.infer<T>> {
  const response = await fetch(`/api${path}`, {
    method: init?.method ?? 'GET',
    headers: { 'content-type': 'application/json' },
    ...(init === undefined ? {} : { body: JSON.stringify(init.body) }),
  });

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body
        ? String(body.error)
        : 'No se ha podido contactar con el servidor';
    throw new ApiError(response.status, message);
  }
  return schema.parse(body);
}

const post = (body: unknown) => ({ method: 'POST', body }) as const;

export const api = {
  me: () => call(meSchema, '/me'),
  ranking: () => call(rankingSchema, '/ranking'),
  createBrute: (name: string, gender: Gender, masterSlug?: string) =>
    call(createBruteResponse, '/brutes', post({ name, gender, masterSlug })),
  claimPreview: (token: string) =>
    call(claimPreviewResponse, `/claim/${encodeURIComponent(token)}`),
  claim: (token: string) => call(claimResponse, '/claim', post({ token })),

  brute: (slug: string) => call(bruteProfileSchema, `/brutes/${slug}`),
  fights: (slug: string) => call(fightListSchema, `/brutes/${slug}/fights`),
  /** `excluir`: los ya vistos, para pedir otra tanda sin repetirlos. */
  opponents: (slug: string, soloBots = false, excluir: string[] = []) => {
    const query = new URLSearchParams();
    if (soloBots) query.set('solo', 'bots');
    if (excluir.length > 0) query.set('excluir', excluir.join(','));
    const qs = query.toString();
    return call(opponentsSchema, `/brutes/${slug}/opponents${qs === '' ? '' : `?${qs}`}`);
  },
  startFight: (slug: string, opponentSlug: string) =>
    call(startFightResponse, `/brutes/${slug}/fights`, post({ opponentSlug })),

  avisoPeleas: () => call(avisoPeleasSchema, '/avisos/peleas'),
  marcarPeleasVistas: (hasta: string) => call(okResponse, '/avisos/peleas/vistas', post({ hasta })),

  levelUp: (slug: string) => call(levelUpSchema, `/brutes/${slug}/level-up`),
  chooseLevelUp: (slug: string, choiceIndex: 0 | 1) =>
    call(levelUpResponse, `/brutes/${slug}/level-up`, post({ choiceIndex })),
  chooseOutfit: (slug: string, keep: 'old' | 'new') =>
    call(outfitResponse, `/brutes/${slug}/outfit`, post({ keep })),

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
