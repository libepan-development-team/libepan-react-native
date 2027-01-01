/**
 * Libepan feed-ranking Worker.
 *
 * Ranking and trend computation run here, in the cloud — not on device.
 * The scoring itself lives in the shared pure engine
 * (src/services/ranking/engine.ts) so the client mock-cloud adapter and
 * this Worker can never drift apart.
 *
 * Endpoints:
 *   GET  /health    -> { ok: true }
 *   POST /rank      -> RankResponse    (body: RankRequest)
 *   POST /trending  -> TrendResponse   (body: TrendRequest)
 *
 * Production notes (see README): candidates and per-profile signals are
 * currently supplied by the client because the backend is still mock.
 * Before real launch this Worker must fetch candidates/signals from the
 * database itself, require authentication, restrict CORS origins, and
 * rate-limit. Never trust client-supplied stats in production.
 */

import { computeTrends, rankCandidates } from '../../../src/services/ranking/engine';
import type {
  RankRequest,
  RankingCandidate,
  TrendRequest,
} from '../../../src/services/ranking/types';

const MAX_CANDIDATES = 1000;
const MAX_TREND_ITEMS = 2000;
const MAX_BODY_BYTES = 1_000_000;

const CORS_HEADERS: Record<string, string> = {
  // Mock phase: any origin may call the ranking API. Restrict this to the
  // app's own origins before production (see README).
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...CORS_HEADERS },
  });
}

function badRequest(message: string): Response {
  return json({ error: message }, 400);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isStringArray(value: unknown, maxLength: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxLength &&
    value.every((item) => typeof item === 'string' && item.length <= 200)
  );
}

function isWeightRecord(value: unknown): value is Record<string, number> {
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length <= 500 &&
    entries.every(([key, weight]) => key.length <= 200 && isFiniteNumber(weight))
  );
}

function isValidCandidate(value: unknown): value is RankingCandidate {
  if (!isRecord(value)) return false;
  const stats = value.stats;
  return (
    typeof value.id === 'string' &&
    value.id.length <= 200 &&
    typeof value.authorId === 'string' &&
    value.authorId.length <= 200 &&
    isFiniteNumber(value.createdAtMs) &&
    isStringArray(value.topics, 50) &&
    isStringArray(value.hashtags, 50) &&
    typeof value.language === 'string' &&
    isRecord(stats) &&
    isFiniteNumber(stats.replies) &&
    isFiniteNumber(stats.reposts) &&
    isFiniteNumber(stats.likes) &&
    isFiniteNumber(stats.bookmarks) &&
    isFiniteNumber(stats.views) &&
    isFiniteNumber(value.mediaCount) &&
    typeof value.hasArticle === 'boolean' &&
    typeof value.hasPoll === 'boolean' &&
    typeof value.isReply === 'boolean' &&
    typeof value.isQuote === 'boolean' &&
    typeof value.authorVerified === 'boolean' &&
    isFiniteNumber(value.authorFollowersCount)
  );
}

function parseRankRequest(body: unknown): RankRequest | string {
  if (!isRecord(body)) return 'Body must be a JSON object';
  if (!Array.isArray(body.candidates) || body.candidates.length > MAX_CANDIDATES) {
    return `candidates must be an array of at most ${MAX_CANDIDATES}`;
  }
  if (!body.candidates.every(isValidCandidate)) return 'Invalid candidate shape';
  if (!isRecord(body.signals)) return 'signals must be an object';
  const signals = body.signals;
  if (
    typeof signals.profileId !== 'string' ||
    !isWeightRecord(signals.topicWeights) ||
    !isWeightRecord(signals.authorAffinity) ||
    !isStringArray(signals.followingIds, 5000) ||
    !isStringArray(signals.seenPostIds, 1000) ||
    typeof signals.language !== 'string'
  ) {
    return 'Invalid signals shape';
  }
  if (!isFiniteNumber(body.nowMs)) return 'nowMs must be a finite number';
  return body as unknown as RankRequest;
}

function parseTrendRequest(body: unknown): TrendRequest | string {
  if (!isRecord(body)) return 'Body must be a JSON object';
  if (!Array.isArray(body.items) || body.items.length > MAX_TREND_ITEMS) {
    return `items must be an array of at most ${MAX_TREND_ITEMS}`;
  }
  for (const item of body.items) {
    if (!isRecord(item)) return 'Invalid trend item shape';
    if (
      typeof item.id !== 'string' ||
      !isFiniteNumber(item.createdAtMs) ||
      !Array.isArray(item.tags) ||
      item.tags.length > 50 ||
      !item.tags.every(
        (tag) =>
          isRecord(tag) && typeof tag.key === 'string' && typeof tag.name === 'string'
      ) ||
      !isRecord(item.stats)
    ) {
      return 'Invalid trend item shape';
    }
  }
  if (body.topicWeights !== undefined && !isWeightRecord(body.topicWeights)) {
    return 'Invalid topicWeights shape';
  }
  if (!isFiniteNumber(body.nowMs)) return 'nowMs must be a finite number';
  if (body.limit !== undefined && !isFiniteNumber(body.limit)) {
    return 'limit must be a finite number';
  }
  return body as unknown as TrendRequest;
}

async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new Error('Request body too large');
  }
  return JSON.parse(text) as unknown;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (url.pathname === '/health') {
      if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
      return json({ ok: true, service: 'libepan-feed-ranking' });
    }
    if (url.pathname !== '/rank' && url.pathname !== '/trending') {
      return json({ error: 'Not found' }, 404);
    }
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }

    let body: unknown;
    try {
      body = await readJsonBody(request);
    } catch {
      return badRequest('Body must be valid JSON within the size limit');
    }

    if (url.pathname === '/rank') {
      const parsed = parseRankRequest(body);
      if (typeof parsed === 'string') return badRequest(parsed);
      return json(rankCandidates(parsed));
    }
    const parsed = parseTrendRequest(body);
    if (typeof parsed === 'string') return badRequest(parsed);
    return json(computeTrends(parsed));
  },
};
