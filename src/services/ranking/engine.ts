/**
 * Libepan feed-ranking engine (pure, platform-independent).
 *
 * This is the code that runs "in the cloud": the Cloudflare Worker in
 * workers/feed-ranking imports it directly, and the client's mock-cloud
 * adapter runs the identical functions behind an async boundary while no
 * endpoint is configured. Nothing here touches React Native, the DOM, or
 * Node, and every input/output is JSON-serializable.
 *
 * Shape follows X's published architecture, scaled down to mock size:
 *   1. Candidate generation — in-network (followed authors) plus several
 *      out-of-network sources (interest topics, affinity graph, trending,
 *      media), each with a quota.
 *   2. Scoring — predicted-engagement weighting where conversation
 *      (replies, quotes) and saves outweigh cheap likes, combined with
 *      velocity (how fast a post is heating up), freshness decay, and
 *      per-profile personalization (topic interests + author affinity).
 *   3. Re-ranking — author/topic diversity caps and a small, deterministic
 *      exploration slot so the feed does not collapse into a filter bubble.
 *
 * Scores are internal. The product deliberately has no algorithm
 * customization UI and never displays scores or reasons.
 */

import type {
  CandidateSource,
  ProfileSignals,
  RankRequest,
  RankResponse,
  RankedItem,
  RankingCandidate,
  RankingStats,
  TrendRequest,
  TrendResponse,
  TrendResult,
} from './types';

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Engagement points per action. Replies and quotes cost the most effort
 * and signal real conversation, saves signal lasting value, reposts
 * signal endorsement to one's own followers, and likes are nearly free —
 * so they are weighted in that order (X's heavy ranker makes the same
 * qualitative choice).
 */
export const ENGAGEMENT_POINTS = {
  like: 1,
  bookmark: 2.2,
  repost: 2.8,
  quote: 3.4,
  reply: 4,
} as const;

export function engagementPoints(stats: RankingStats): number {
  return (
    Math.max(0, stats.likes) * ENGAGEMENT_POINTS.like +
    Math.max(0, stats.bookmarks) * ENGAGEMENT_POINTS.bookmark +
    Math.max(0, stats.reposts) * ENGAGEMENT_POINTS.repost +
    Math.max(0, stats.quotes ?? 0) * ENGAGEMENT_POINTS.quote +
    Math.max(0, stats.replies) * ENGAGEMENT_POINTS.reply
  );
}

/** Loose topic key: case/underscore/hyphen-insensitive (`react-native` ~ `reactnative`). */
export function normalizeTopicKey(raw: string): string {
  return raw
    .trim()
    .replace(/^[#＃]/, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[-_\s]/g, '');
}

function candidateTopicKeys(candidate: RankingCandidate): Set<string> {
  const keys = new Set<string>();
  for (const topic of candidate.topics) {
    const key = normalizeTopicKey(topic);
    if (key) keys.add(key);
  }
  for (const tag of candidate.hashtags) {
    const key = normalizeTopicKey(tag);
    if (key) keys.add(key);
  }
  return keys;
}

function ageHours(candidate: RankingCandidate, nowMs: number): number {
  return Math.max(0, (nowMs - candidate.createdAtMs) / MS_PER_HOUR);
}

/**
 * Freshness with a half-life: short posts fade in ~8h, article shares keep
 * value longer (~20h) because long-form reading is less time-sensitive.
 */
function freshness(candidate: RankingCandidate, nowMs: number): number {
  const halfLifeHours = candidate.hasArticle ? 20 : 8;
  return Math.pow(0.5, ageHours(candidate, nowMs) / halfLifeHours);
}

/**
 * Velocity ("盛り上がり"): engagement points per hour, age-smoothed so a
 * brand-new post with two likes does not outrank a post sustaining real
 * conversation. The +0.75h smoothing and the sub-linear age exponent mean
 * a post must keep earning reactions to stay hot; combined with freshness
 * decay this approximates recent acceleration from cumulative stats.
 */
function velocity(candidate: RankingCandidate, nowMs: number): number {
  const points = engagementPoints(candidate.stats);
  const perHour = points / Math.pow(ageHours(candidate, nowMs) + 0.75, 0.8);
  return Math.log1p(perHour);
}

/** Reaction rate per view, Bayesian-smoothed toward a small prior. */
function reactionRate(candidate: RankingCandidate): number {
  const points = engagementPoints(candidate.stats);
  const views = Math.max(0, candidate.stats.views);
  // Prior of ~2 points per 100 views keeps tiny samples from dominating.
  return Math.min(0.35, (points + 2) / (views + 100));
}

interface ScoredCandidate {
  candidate: RankingCandidate;
  source: CandidateSource;
  score: number;
  topicKeys: Set<string>;
  topicMatch: number;
  inNetwork: boolean;
}

function topicMatchScore(
  topicKeys: Set<string>,
  topicWeights: Record<string, number>
): number {
  if (topicKeys.size === 0) return 0;
  let sum = 0;
  let matched = 0;
  for (const key of topicKeys) {
    const weight = topicWeights[key];
    if (weight && weight > 0) {
      sum += Math.min(1.5, weight);
      matched += 1;
    }
  }
  if (matched === 0) return 0;
  // sqrt saturation: stuffing hashtags cannot linearly inflate the match.
  return Math.min(1.8, sum / Math.sqrt(matched));
}

function primaryLanguage(tag: string): string {
  return tag.toLowerCase().split('-')[0] ?? '';
}

/**
 * Stage 1 — candidate generation.
 *
 * Replies never enter the For You pool (their conversation value is folded
 * into the parent post's score instead). Each out-of-network source gets a
 * quota of the cap so no single source floods the pool; when the whole
 * pool fits under the cap (the mock), everything is considered and the
 * source label only informs scoring.
 */
export function generateCandidates(
  candidates: RankingCandidate[],
  signals: ProfileSignals,
  nowMs: number,
  candidateCap: number
): { candidate: RankingCandidate; source: CandidateSource }[] {
  const following = new Set(signals.followingIds);
  const pool = candidates.filter((candidate) => !candidate.isReply);

  const isInNetwork = (candidate: RankingCandidate) =>
    candidate.authorId === signals.profileId ||
    following.has(candidate.authorId) ||
    Boolean(candidate.repostedById && following.has(candidate.repostedById));

  // Affinity graph: topics that high-affinity authors post about. Authors
  // the profile has never interacted with, but who write about the same
  // things as authors it loves, are the classic out-of-network source.
  const graphTopics = new Set<string>();
  for (const candidate of pool) {
    const affinity = signals.authorAffinity[candidate.authorId] ?? 0;
    if (affinity >= 0.3 && candidate.authorId !== signals.profileId) {
      for (const key of candidateTopicKeys(candidate)) graphTopics.add(key);
    }
  }

  const classify = (candidate: RankingCandidate): CandidateSource | null => {
    if (isInNetwork(candidate)) return 'in_network';
    const keys = candidateTopicKeys(candidate);
    if (topicMatchScore(keys, signals.topicWeights) >= 0.35) return 'topic';
    const affinity = signals.authorAffinity[candidate.authorId] ?? 0;
    if (affinity >= 0.25) return 'affinity_graph';
    for (const key of keys) {
      if (graphTopics.has(key)) return 'affinity_graph';
    }
    // Heating up right now, regardless of who wrote it.
    if (velocity(candidate, nowMs) >= 1.6 && ageHours(candidate, nowMs) <= 24) {
      return 'trending';
    }
    if ((candidate.mediaCount > 0 || candidate.hasArticle) && engagementPoints(candidate.stats) >= 8) {
      return 'media';
    }
    return null;
  };

  const labeled = pool.map((candidate) => ({ candidate, source: classify(candidate) }));

  if (pool.length <= candidateCap) {
    // Small pool: keep everything; unlabeled posts are exploration fodder.
    return labeled.map(({ candidate, source }) => ({
      candidate,
      source: source ?? 'exploration',
    }));
  }

  // Quotas keep the mix X-like: mostly in-network, a large personalized
  // out-of-network slice, and a protected trending/media slice.
  const quotas: Record<CandidateSource, number> = {
    in_network: Math.floor(candidateCap * 0.45),
    topic: Math.floor(candidateCap * 0.25),
    affinity_graph: Math.floor(candidateCap * 0.15),
    trending: Math.floor(candidateCap * 0.1),
    media: Math.floor(candidateCap * 0.05),
    exploration: 0,
  };
  const bySource = new Map<CandidateSource, RankingCandidate[]>();
  for (const { candidate, source } of labeled) {
    if (!source) continue;
    const list = bySource.get(source) ?? [];
    list.push(candidate);
    bySource.set(source, list);
  }
  const picked: { candidate: RankingCandidate; source: CandidateSource }[] = [];
  const pickedIds = new Set<string>();
  for (const source of Object.keys(quotas) as CandidateSource[]) {
    const list = (bySource.get(source) ?? [])
      .sort((a, b) => velocity(b, nowMs) - velocity(a, nowMs))
      .slice(0, quotas[source]);
    for (const candidate of list) {
      if (pickedIds.has(candidate.id)) continue;
      pickedIds.add(candidate.id);
      picked.push({ candidate, source });
    }
  }
  // Backfill any unused quota with the hottest remaining labeled posts.
  if (picked.length < candidateCap) {
    const rest = labeled
      .filter(({ candidate, source }) => source && !pickedIds.has(candidate.id))
      .sort((a, b) => velocity(b.candidate, nowMs) - velocity(a.candidate, nowMs));
    for (const { candidate, source } of rest) {
      if (picked.length >= candidateCap) break;
      pickedIds.add(candidate.id);
      picked.push({ candidate, source: source as CandidateSource });
    }
  }
  return picked;
}

/** Stage 2 — score one candidate for one profile. */
function scoreCandidate(
  candidate: RankingCandidate,
  source: CandidateSource,
  signals: ProfileSignals,
  nowMs: number
): ScoredCandidate {
  const following = new Set(signals.followingIds);
  const seen = new Set(signals.seenPostIds);
  const topicKeys = candidateTopicKeys(candidate);
  const topicMatch = topicMatchScore(topicKeys, signals.topicWeights);
  const inNetwork =
    candidate.authorId === signals.profileId ||
    following.has(candidate.authorId) ||
    Boolean(candidate.repostedById && following.has(candidate.repostedById));

  const points = engagementPoints(candidate.stats);
  // Log scale: the difference between 10 and 100 points matters far more
  // than between 10,010 and 10,100, so small accounts can still surface.
  const engagement = Math.log1p(points);
  const heat = velocity(candidate, nowMs);
  const rate = reactionRate(candidate);
  const fresh = freshness(candidate, nowMs);

  // Personalization: what this profile has taught us it likes.
  const affinity = Math.min(1.6, Math.max(0, signals.authorAffinity[candidate.authorId] ?? 0));
  const followBoost = following.has(candidate.authorId) ? 0.85 : 0;
  const repostBoost =
    candidate.repostedById && following.has(candidate.repostedById) ? 0.4 : 0;
  const selfBoost = candidate.authorId === signals.profileId ? 0.5 : 0;

  // Conversation depth: replies to this post, weighted by their own
  // engagement, reward posts that start discussions worth reading.
  const conversation =
    Math.log1p(Math.max(0, candidate.conversationReplyCount ?? 0)) * 0.35 +
    Math.min(1, Math.max(0, candidate.conversationQuality ?? 0) / 6) * 0.5;

  // Small format bonuses: media and articles earn a little extra dwell;
  // polls invite a tap. Kept small so format never beats substance.
  const format =
    (candidate.mediaCount > 0 ? 0.22 : 0) +
    (candidate.hasArticle ? 0.3 : 0) +
    (candidate.hasPoll ? 0.12 : 0) +
    (candidate.isQuote ? 0.08 : 0);

  // Trust signals are deliberately tiny: verified status and follower
  // count should break ties, not create a rich-get-richer loop.
  const trust =
    (candidate.authorVerified ? 0.06 : 0) +
    Math.min(0.18, Math.log1p(Math.max(0, candidate.authorFollowersCount)) / 60);

  const languageMatch =
    primaryLanguage(candidate.language) === primaryLanguage(signals.language)
      ? 0.18
      : -0.25;

  // Out-of-network posts must earn their place: a mild discount that
  // personalization or heat can easily overcome (X mixes roughly half
  // out-of-network into For You).
  const networkFactor = inNetwork ? 1 : 0.9;

  let score =
    (engagement * 1.15 +
      heat * 1.5 +
      rate * 3.2 +
      topicMatch * 2.0 +
      affinity * 1.45 +
      followBoost +
      repostBoost +
      selfBoost +
      conversation +
      format +
      trust +
      languageMatch) *
      networkFactor +
    fresh * 1.15;

  // Already shown to this profile: demote hard but keep reachable, so a
  // refresh surfaces new posts first without making seen posts vanish.
  if (seen.has(candidate.id)) score *= 0.45;

  // Very old posts need exceptional heat/personalization to resurface.
  const age = ageHours(candidate, nowMs);
  if (age > 72 && !candidate.hasArticle) score *= 0.55;

  return { candidate, source, score, topicKeys, topicMatch, inNetwork };
}

/** Deterministic 0..1 hash so exploration picks are stable per profile/day. */
function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/**
 * Stage 3 — diversity + exploration re-ranking (greedy).
 *
 * - Same-author penalty grows with each pick, with a soft cap inside the
 *   top 20 so one prolific author cannot fill the first screen.
 * - Topic-overlap penalty against the last few picks spreads subjects.
 * - Every `explorationEvery`-th slot is reserved for the best
 *   out-of-network post the profile has no affinity for yet, chosen with a
 *   deterministic per-profile/day jitter. This is the filter-bubble
 *   escape hatch; the pick still needs real heat to qualify.
 */
function rerank(
  scored: ScoredCandidate[],
  signals: ProfileSignals,
  nowMs: number,
  limit: number,
  explorationEvery: number
): RankedItem[] {
  const pool = [...scored];
  const result: RankedItem[] = [];
  const authorCounts = new Map<string, number>();
  const recentTopicSets: Set<string>[] = [];
  const dayBucket = Math.floor(nowMs / (24 * MS_PER_HOUR));

  const isExplorationCandidate = (item: ScoredCandidate) =>
    !item.inNetwork &&
    item.topicMatch < 0.35 &&
    (signals.authorAffinity[item.candidate.authorId] ?? 0) < 0.1 &&
    velocity(item.candidate, nowMs) >= 0.9;

  while (pool.length > 0 && result.length < limit) {
    const position = result.length;
    const explorationSlot =
      explorationEvery > 0 && position > 0 && (position + 1) % explorationEvery === 0;

    let bestIdx = -1;
    let bestAdjusted = -Infinity;
    for (let i = 0; i < pool.length; i += 1) {
      const item = pool[i];
      if (explorationSlot && !isExplorationCandidate(item)) continue;

      const authorSeen = authorCounts.get(item.candidate.authorId) ?? 0;
      // Soft cap: beyond 3 picks in the top 20 an author is heavily
      // penalized, but never fully banned (a breaking thread still shows).
      const capPenalty = position < 20 && authorSeen >= 3 ? 0.35 : 1;
      const authorPenalty = Math.pow(0.68, authorSeen) * capPenalty;

      let topicPenalty = 1;
      for (const recent of recentTopicSets) {
        let overlap = 0;
        for (const key of item.topicKeys) if (recent.has(key)) overlap += 1;
        if (overlap > 0 && item.topicKeys.size > 0) {
          topicPenalty *= 1 - 0.16 * (overlap / item.topicKeys.size);
        }
      }

      let adjusted = item.score * authorPenalty * topicPenalty;
      if (explorationSlot) {
        // Deterministic jitter: same profile sees a stable exploration
        // pick within a day; different profiles explore differently.
        adjusted *=
          0.85 +
          0.3 * stableHash(`${signals.profileId}:${item.candidate.id}:${dayBucket}`);
      }

      if (
        adjusted > bestAdjusted ||
        (adjusted === bestAdjusted &&
          bestIdx >= 0 &&
          item.candidate.createdAtMs > pool[bestIdx].candidate.createdAtMs)
      ) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) {
      // No exploration candidate qualified; fall back to a normal pick.
      if (explorationSlot) {
        const fallback = rerankStep(pool, authorCounts, recentTopicSets, position);
        bestIdx = fallback.index;
        bestAdjusted = fallback.adjusted;
      } else {
        break;
      }
    }

    const [picked] = pool.splice(bestIdx, 1);
    result.push({
      postId: picked.candidate.id,
      score: bestAdjusted,
      source: explorationSlot && isExplorationCandidate(picked) ? 'exploration' : picked.source,
    });
    authorCounts.set(
      picked.candidate.authorId,
      (authorCounts.get(picked.candidate.authorId) ?? 0) + 1
    );
    recentTopicSets.push(picked.topicKeys);
    if (recentTopicSets.length > 3) recentTopicSets.shift();
  }
  return result;
}

function rerankStep(
  pool: ScoredCandidate[],
  authorCounts: Map<string, number>,
  recentTopicSets: Set<string>[],
  position: number
): { index: number; adjusted: number } {
  let bestIdx = 0;
  let bestAdjusted = -Infinity;
  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    const authorSeen = authorCounts.get(item.candidate.authorId) ?? 0;
    const capPenalty = position < 20 && authorSeen >= 3 ? 0.35 : 1;
    let topicPenalty = 1;
    for (const recent of recentTopicSets) {
      let overlap = 0;
      for (const key of item.topicKeys) if (recent.has(key)) overlap += 1;
      if (overlap > 0 && item.topicKeys.size > 0) {
        topicPenalty *= 1 - 0.16 * (overlap / item.topicKeys.size);
      }
    }
    const adjusted = item.score * Math.pow(0.68, authorSeen) * capPenalty * topicPenalty;
    if (adjusted > bestAdjusted) {
      bestAdjusted = adjusted;
      bestIdx = i;
    }
  }
  return { index: bestIdx, adjusted: bestAdjusted };
}

/** Full For You ranking: generation -> scoring -> diversity/exploration. */
export function rankCandidates(request: RankRequest): RankResponse {
  const { candidates, signals, nowMs } = request;
  const candidateCap = Math.max(1, request.options?.candidateCap ?? 300);
  const limit = Math.max(0, request.options?.limit ?? candidates.length);
  const explorationEvery = request.options?.explorationEvery ?? 8;

  const generated = generateCandidates(candidates, signals, nowMs, candidateCap);
  const scored = generated.map(({ candidate, source }) =>
    scoreCandidate(candidate, source, signals, nowMs)
  );
  const items = rerank(scored, signals, nowMs, limit, explorationEvery);
  return {
    items,
    candidateCount: candidates.length,
    consideredCount: generated.length,
    generatedAtMs: nowMs,
  };
}

/**
 * Trend aggregation: velocity x scale, time-decayed, optionally
 * personalized. A tag with many old posts should lose to a tag exploding
 * in the last few hours, so recent items carry a momentum multiplier and
 * everything decays with a 6h half-life. Personalization is a gentle
 * multiplier only — trends stay recognizably shared, just tilted toward
 * what this profile cares about.
 */
export function computeTrends(request: TrendRequest): TrendResponse {
  const { items, nowMs } = request;
  const limit = Math.max(0, request.limit ?? 6);
  const topicWeights = request.topicWeights ?? {};

  interface Bucket {
    key: string;
    spellings: Map<string, number>;
    postCount: number;
    recentCount: number;
    score: number;
    recentScore: number;
  }
  const buckets = new Map<string, Bucket>();

  for (const item of items) {
    const ageMs = Math.max(0, nowMs - item.createdAtMs);
    const decay = Math.pow(0.5, ageMs / (6 * MS_PER_HOUR));
    const heat = 1 + Math.log1p(engagementPoints(item.stats)) / 3;
    const seenInItem = new Set<string>();
    for (const tag of item.tags) {
      const key = normalizeTopicKey(tag.key);
      if (!key || seenInItem.has(key)) continue;
      seenInItem.add(key);
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          key,
          spellings: new Map(),
          postCount: 0,
          recentCount: 0,
          score: 0,
          recentScore: 0,
        };
        buckets.set(key, bucket);
      }
      bucket.spellings.set(tag.name, (bucket.spellings.get(tag.name) ?? 0) + 1);
      bucket.postCount += 1;
      if (ageMs <= 24 * MS_PER_HOUR) bucket.recentCount += 1;
      bucket.score += decay * heat;
      if (ageMs <= 3 * MS_PER_HOUR) bucket.recentScore += decay * heat;
    }
  }

  const trends: TrendResult[] = Array.from(buckets.values())
    .map((bucket) => {
      const name =
        Array.from(bucket.spellings.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
        bucket.key;
      // Momentum: the share of the score earned in the last 3 hours.
      // A tag whose heat is mostly recent is accelerating, not coasting.
      const momentum = bucket.score > 0 ? bucket.recentScore / bucket.score : 0;
      const personal = 1 + 0.35 * Math.min(1.5, Math.max(0, topicWeights[bucket.key] ?? 0));
      const score = bucket.score * (1 + momentum * 0.8) * personal;
      return {
        key: bucket.key,
        name,
        postCount: bucket.postCount,
        recentCount: bucket.recentCount,
        velocityScore: Math.max(1, Math.round(score * 10)),
        score,
        category: (bucket.recentCount >= 3 || momentum >= 0.5
          ? 'trending'
          : 'hashtagTrend') as TrendResult['category'],
      };
    })
    .sort((a, b) => b.score - a.score || b.postCount - a.postCount)
    .slice(0, limit);

  return { trends, generatedAtMs: nowMs };
}
