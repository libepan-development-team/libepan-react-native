/**
 * Client side of the cloud ranking boundary.
 *
 * Feed ranking and trend computation happen off-device: when
 * EXPO_PUBLIC_RANKING_API_URL points at the deployed Worker
 * (workers/feed-ranking), requests go there over HTTP. Until then a
 * mock-cloud adapter runs the identical engine behind an async,
 * JSON-serialized boundary, so swapping in the real endpoint changes
 * configuration, not code paths.
 *
 * Failure policy: the feed must never go empty because ranking failed.
 * API errors fall back to the local engine; engine errors fall back to
 * plain chronology. Which path served a request is tracked for
 * developers (getLastRankingSource) and logged in development builds;
 * it is never shown in the UI.
 */

import type { Article, Post, RankedPost, TrendTopic } from '@/types/sns';
import { extractHashtags } from '@/utils/hashtag';
import { getBackendConfig } from '../config';
import { computeTrends, engagementPoints, normalizeTopicKey, rankCandidates } from './engine';
import type {
  ProfileSignals,
  RankRequest,
  RankResponse,
  RankingCandidate,
  TrendInputItem,
  TrendRequest,
  TrendResponse,
} from './types';

export type RankingSource =
  | 'cloud'
  | 'mock-cloud'
  | 'fallback-local'
  | 'fallback-chronological';

let lastRankingSource: RankingSource | null = null;
let lastTrendingSource: RankingSource | null = null;

/** Developer diagnostics only — never render this. */
export function getLastRankingSource(): RankingSource | null {
  return lastRankingSource;
}

export function getLastTrendingSource(): RankingSource | null {
  return lastTrendingSource;
}

function noteSource(kind: 'rank' | 'trending', source: RankingSource) {
  if (kind === 'rank') lastRankingSource = source;
  else lastTrendingSource = source;
  if (process.env.NODE_ENV !== 'production') {
    console.info(`[ranking] ${kind} served by ${source}`);
  }
}

const REQUEST_TIMEOUT_MS = 2500;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Ranking API responded ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Mock-cloud adapter: same engine, same wire format. The JSON round-trip
 * is deliberate — it proves the DTOs stay serializable and prevents the
 * caller from accidentally depending on shared object identity.
 */
async function mockCloud<TRequest, TResponse>(
  request: TRequest,
  run: (request: TRequest) => TResponse
): Promise<TResponse> {
  const wire = JSON.parse(JSON.stringify(request)) as TRequest;
  await new Promise((resolve) => setTimeout(resolve, 0));
  return JSON.parse(JSON.stringify(run(wire))) as TResponse;
}

function isRankResponse(value: unknown): value is RankResponse {
  if (!value || typeof value !== 'object') return false;
  const items = (value as RankResponse).items;
  return (
    Array.isArray(items) &&
    items.every(
      (item) =>
        item &&
        typeof item.postId === 'string' &&
        typeof item.score === 'number' &&
        Number.isFinite(item.score)
    )
  );
}

function isTrendResponse(value: unknown): value is TrendResponse {
  if (!value || typeof value !== 'object') return false;
  const trends = (value as TrendResponse).trends;
  return (
    Array.isArray(trends) &&
    trends.every(
      (trend) =>
        trend && typeof trend.key === 'string' && typeof trend.name === 'string'
    )
  );
}

/** Reduce posts to ranking candidates, deriving conversation features. */
export function toRankingCandidates(posts: Post[]): RankingCandidate[] {
  const quoteCounts = new Map<string, number>();
  const replyCounts = new Map<string, number>();
  const replyQuality = new Map<string, number>();
  for (const post of posts) {
    if (post.quoteOfPostId) {
      quoteCounts.set(post.quoteOfPostId, (quoteCounts.get(post.quoteOfPostId) ?? 0) + 1);
    }
    if (post.replyToPostId) {
      replyCounts.set(post.replyToPostId, (replyCounts.get(post.replyToPostId) ?? 0) + 1);
      replyQuality.set(
        post.replyToPostId,
        (replyQuality.get(post.replyToPostId) ?? 0) +
          Math.log1p(engagementPoints(post.stats))
      );
    }
  }
  return posts.map((post) => ({
    id: post.id,
    authorId: post.authorId,
    createdAtMs: Date.parse(post.createdAt) || 0,
    topics: post.topics,
    hashtags: post.hashtags,
    language: post.language,
    stats: { ...post.stats, quotes: quoteCounts.get(post.id) ?? 0 },
    mediaCount: post.media.length,
    hasArticle: Boolean(post.article),
    hasPoll: Boolean(post.poll),
    isReply: Boolean(post.replyToPostId),
    isQuote: Boolean(post.quoteOfPostId),
    repostedById: post.repostedBy?.id,
    conversationReplyCount: replyCounts.get(post.id) ?? 0,
    conversationQuality: replyQuality.get(post.id) ?? 0,
    authorVerified: post.author.verified,
    authorFollowersCount: post.author.followersCount,
  }));
}

function chronological(posts: Post[]): RankedPost[] {
  return posts
    .filter((post) => !post.replyToPostId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((post) => ({ post, score: 0 }));
}

/**
 * Rank the For You feed for one profile via the cloud boundary.
 * Candidates arrive already safety-filtered by the repository layer
 * (blocked/muted/banned authors removed); ranking never re-adds them.
 */
export async function rankFeedPosts(
  posts: Post[],
  signals: ProfileSignals,
  nowMs: number
): Promise<RankedPost[]> {
  const request: RankRequest = {
    candidates: toRankingCandidates(posts),
    signals,
    nowMs,
    options: { limit: posts.length },
  };

  let response: RankResponse;
  const apiUrl = getBackendConfig().rankingApiUrl;
  if (apiUrl) {
    try {
      const remote = await postJson<unknown>(`${apiUrl}/rank`, request);
      if (!isRankResponse(remote)) throw new Error('Malformed ranking response');
      response = remote;
      noteSource('rank', 'cloud');
    } catch {
      try {
        response = rankCandidates(request);
        noteSource('rank', 'fallback-local');
      } catch {
        noteSource('rank', 'fallback-chronological');
        return chronological(posts);
      }
    }
  } else {
    try {
      response = await mockCloud(request, rankCandidates);
      noteSource('rank', 'mock-cloud');
    } catch {
      noteSource('rank', 'fallback-chronological');
      return chronological(posts);
    }
  }

  const byId = new Map(posts.map((post) => [post.id, post]));
  const ranked: RankedPost[] = [];
  const placed = new Set<string>();
  for (const item of response.items) {
    const post = byId.get(item.postId);
    if (!post || placed.has(post.id)) continue;
    placed.add(post.id);
    ranked.push({ post, score: item.score });
  }
  // Safety net: a partial response must not make posts disappear. Any
  // unplaced non-reply candidate trails in chronological order.
  const missing = posts
    .filter((post) => !post.replyToPostId && !placed.has(post.id))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  for (const post of missing) ranked.push({ post, score: -1 });
  return ranked;
}

/** Reduce posts/articles to trend inputs (hashtag based, like the UI). */
export function toTrendItems(posts: Post[], articles: Article[]): TrendInputItem[] {
  const items: TrendInputItem[] = [];
  const sharedArticleTagKeys = new Map<string, Set<string>>();

  for (const post of posts) {
    const tags = new Map<string, string>();
    for (const raw of [...extractHashtags(post.content), ...post.hashtags]) {
      const name = raw.replace(/^[#＃]/, '');
      const key = normalizeTopicKey(name);
      if (key && !tags.has(key)) tags.set(key, name);
    }
    if (post.articleId) {
      const keys = sharedArticleTagKeys.get(post.articleId) ?? new Set<string>();
      for (const key of tags.keys()) keys.add(key);
      sharedArticleTagKeys.set(post.articleId, keys);
    }
    if (tags.size === 0) continue;
    items.push({
      id: post.id,
      createdAtMs: Date.parse(post.createdAt) || 0,
      tags: Array.from(tags.entries()).map(([key, name]) => ({ key, name })),
      stats: post.stats,
    });
  }

  for (const article of articles) {
    if (article.status !== 'published') continue;
    const alreadyCounted = sharedArticleTagKeys.get(article.id);
    const tags = new Map<string, string>();
    for (const rawTag of article.tags) {
      // Article tags may be kebab-case (`react-native`); merge them into
      // the equivalent hashtag bucket (`#ReactNative`).
      const name = rawTag.replace(/-/g, '');
      const key = normalizeTopicKey(name);
      if (!key || tags.has(key) || alreadyCounted?.has(key)) continue;
      tags.set(key, name);
    }
    if (tags.size === 0) continue;
    items.push({
      id: article.id,
      createdAtMs: Date.parse(article.publishedAt ?? article.createdAt) || 0,
      tags: Array.from(tags.entries()).map(([key, name]) => ({ key, name })),
      stats: article.stats,
    });
  }
  return items;
}

/**
 * Personalized trends via the cloud boundary. Falls back to the local
 * engine, then to an empty list (trend UI hides gracefully) — trends are
 * decorative, unlike the feed, so empty beats wrong.
 */
export async function fetchTrends(
  posts: Post[],
  articles: Article[],
  signals: ProfileSignals,
  nowMs: number,
  limit = 6
): Promise<TrendTopic[]> {
  const request: TrendRequest = {
    items: toTrendItems(posts, articles),
    topicWeights: signals.topicWeights,
    nowMs,
    limit,
  };

  let response: TrendResponse;
  const apiUrl = getBackendConfig().rankingApiUrl;
  if (apiUrl) {
    try {
      const remote = await postJson<unknown>(`${apiUrl}/trending`, request);
      if (!isTrendResponse(remote)) throw new Error('Malformed trending response');
      response = remote;
      noteSource('trending', 'cloud');
    } catch {
      response = computeTrends(request);
      noteSource('trending', 'fallback-local');
    }
  } else {
    response = await mockCloud(request, computeTrends);
    noteSource('trending', 'mock-cloud');
  }

  return response.trends.map((trend) => ({
    id: `trend_${trend.key}`,
    category: trend.category,
    topic: `#${trend.name}`,
    tag: trend.name,
    postCount: trend.postCount,
    velocityScore: trend.velocityScore,
  }));
}
