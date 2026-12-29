import type {
  AlgorithmWeights,
  EngagementActionType,
  FeedMode,
  Post,
  RankedPost,
  RankReasonCode,
  ScoreBreakdown,
  UserSignalContext,
} from '@/types/sns';

import { RANKING_PRESETS } from './presets';

/** Engagement weights modeled after heavy-ranker conversation prioritization. */
export const ENGAGEMENT_ACTION_POINTS = {
  like: 1.0,
  bookmark: 2.5,
  repost: 3.2,
  reply: 4.6,
} as const;

/** Incremental signal deltas when the viewer interacts with a post or user. */
export const SIGNAL_FEEDBACK_DELTA: Record<
  EngagementActionType,
  { author: number; topic: number }
> = {
  view: { author: 0.02, topic: 0.01 },
  like: { author: 0.18, topic: 0.16 },
  bookmark: { author: 0.24, topic: 0.22 },
  repost: { author: 0.32, topic: 0.25 },
  reply: { author: 0.4, topic: 0.28 },
  follow: { author: 0.65, topic: 0.2 },
};

const MS_PER_HOUR = 1000 * 60 * 60;

/**
 * Exponential time decay: returns 1.0 for brand-new posts, 0.5 after `halfLifeHours`.
 * Guarded against negative ages (clock skew) and non-positive half-life values.
 */
export function computeRecencyDecay(
  createdAtIso: string,
  nowMs: number,
  halfLifeHours: number
): number {
  const createdMs = Date.parse(createdAtIso);
  if (Number.isNaN(createdMs)) return 0.5;
  const ageHours = Math.max(0, (nowMs - createdMs) / MS_PER_HOUR);
  const safeHalfLife = Math.max(0.5, halfLifeHours);
  return Math.pow(0.5, ageHours / safeHalfLife);
}

/**
 * Log-scaled weighted engagement score so high-follower viral posts
 * remain rankable alongside meaningful conversations from smaller accounts.
 */
export function computeEngagementScore(post: Post): number {
  const { replies, reposts, likes, bookmarks, views } = post.stats;
  const rawPoints =
    likes * ENGAGEMENT_ACTION_POINTS.like +
    bookmarks * ENGAGEMENT_ACTION_POINTS.bookmark +
    reposts * ENGAGEMENT_ACTION_POINTS.repost +
    replies * ENGAGEMENT_ACTION_POINTS.reply;

  const logBase = Math.log1p(Math.max(0, rawPoints)) / 2.2;
  const engagementRate = views > 20 ? Math.min(0.4, rawPoints / views) : 0;
  return logBase + engagementRate * 1.8;
}

/**
 * Relationship affinity combining follow graph membership, accumulated interaction
 * affinity, self-post boost, and a light verification trust signal.
 */
export function computeAffinityScore(post: Post, context: UserSignalContext): number {
  if (post.authorId === context.currentUserId) {
    return 1.35;
  }

  let score = 0;
  if (context.followingIds.has(post.authorId)) {
    score += 0.9;
  }
  if (post.repostedBy && context.followingIds.has(post.repostedBy.id)) {
    score += 0.45;
  }

  const interactionAffinity = context.authorAffinity[post.authorId] ?? 0;
  score += Math.min(1.2, Math.max(0, interactionAffinity));

  if (post.author.verified) {
    score += 0.08;
  }
  return score;
}

/**
 * Matches post topics and hashtags against the viewer's interest weight map.
 */
export function computeTopicScore(
  post: Post,
  interestWeights: Readonly<Record<string, number>>
): number {
  const tags = new Set<string>();
  for (const topic of post.topics) {
    tags.add(topic.toLowerCase());
  }
  for (const tag of post.hashtags) {
    tags.add(tag.replace(/^#/, '').toLowerCase());
  }
  if (tags.size === 0) return 0;

  let matchedSum = 0;
  let matchCount = 0;
  for (const tag of tags) {
    const weight = interestWeights[tag];
    if (weight && weight > 0) {
      matchedSum += Math.min(1.5, weight);
      matchCount += 1;
    }
  }
  if (matchCount === 0) return 0;

  // Saturate softly so posts stuffed with hashtags don't exploit the score.
  return Math.min(1.8, matchedSum / Math.sqrt(matchCount));
}

function buildReasons(
  post: Post,
  breakdown: ScoreBreakdown,
  context: UserSignalContext,
  decay: number
): RankReasonCode[] {
  const reasons: RankReasonCode[] = [];

  if (post.authorId === context.currentUserId) {
    reasons.push('self');
    return reasons;
  }

  if (post.article) {
    reasons.push('article');
  }
  if (context.followingIds.has(post.authorId) && reasons.length < 2) {
    reasons.push('following');
  }
  if (post.stats.replies >= 18 && reasons.length < 2) {
    reasons.push('high_conversation');
  } else if (breakdown.engagement >= 1.55 && reasons.length < 2) {
    reasons.push('trending');
  }
  if (breakdown.topicMatch >= 0.45 && reasons.length < 2) {
    reasons.push('interest_match');
  }
  if (decay >= 0.78 && reasons.length < 2) {
    reasons.push('fresh');
  }
  if (post.media.length > 0 && reasons.length < 2) {
    reasons.push('media');
  }

  return reasons.slice(0, 2);
}

/**
 * Computes the pre-diversity score breakdown for a single post.
 */
export function scorePost(
  post: Post,
  mode: FeedMode,
  context: UserSignalContext,
  weights: AlgorithmWeights
): RankedPost {
  const nowMs = context.nowMs ?? Date.now();
  const baseEngagement = computeEngagementScore(post);
  // Long-form articles age more slowly than short status posts.
  const effectiveHalfLife = post.article
    ? weights.halfLifeHours * 1.6
    : weights.halfLifeHours;
  const decay = computeRecencyDecay(post.createdAt, nowMs, effectiveHalfLife);
  const baseAffinity = computeAffinityScore(post, context);
  const baseTopic = computeTopicScore(post, context.interestWeights);
  const baseMedia = post.article ? 1.2 : post.media.length > 0 ? 1 : 0;

  const engagement = baseEngagement * weights.engagement;
  const recency = decay * weights.recency;
  const affinity = baseAffinity * weights.affinity;
  const topicMatch = baseTopic * weights.topicMatch;
  const mediaBonus = baseMedia * weights.mediaBonus;

  const isInNetwork =
    post.authorId === context.currentUserId ||
    context.followingIds.has(post.authorId) ||
    Boolean(post.repostedBy && context.followingIds.has(post.repostedBy.id));

  const networkFactor =
    mode === 'for_you' && !isInNetwork ? weights.outOfNetworkFactor : 1.0;

  const rawScore = (engagement + affinity + topicMatch + mediaBonus) * networkFactor + recency;

  // Apply gentle time decay to overall momentum so old viral posts eventually yield to new ones.
  // Keep `recency` dominating when halfLifeHours is short (`latest` preset).
  const decayFloor = mode === 'following' ? 0.45 : 0.35;
  const decayMultiplier = decayFloor + (1 - decayFloor) * decay;
  const viewedPenalty = context.viewedPostIds?.has(post.id) ? 0.85 : 1.0;
  const preDiversityScore = rawScore * decayMultiplier * viewedPenalty;

  const breakdown: ScoreBreakdown = {
    engagement,
    recency,
    affinity,
    topicMatch,
    mediaBonus,
    rawScore,
    decayMultiplier,
    diversityMultiplier: 1.0,
    finalScore: preDiversityScore,
  };

  return {
    post,
    score: preDiversityScore,
    breakdown,
    reasons: buildReasons(post, breakdown, context, decay),
  };
}

/**
 * Multi-stage timeline ranker:
 * 1) Candidate filter (excludes replies; `following` keeps followed + self)
 * 2) Feature scoring (engagement, recency decay, author affinity, topic match, media)
 * 3) Greedy author-diversity re-ranking to avoid back-to-back crowding
 */
export function rankTimeline(
  posts: Post[],
  mode: FeedMode,
  context: UserSignalContext,
  weights: AlgorithmWeights = RANKING_PRESETS.balanced.weights
): RankedPost[] {
  const candidates = posts.filter((post) => {
    if (post.replyToPostId) return false;
    if (mode === 'following') {
      return (
        post.authorId === context.currentUserId ||
        context.followingIds.has(post.authorId) ||
        Boolean(post.repostedBy && context.followingIds.has(post.repostedBy.id))
      );
    }
    return true;
  });

  const pool = candidates.map((post) => scorePost(post, mode, context, weights));
  const result: RankedPost[] = [];
  const authorCounts = new Map<string, number>();

  while (pool.length > 0) {
    let bestIdx = 0;
    let bestAdjustedScore = -Infinity;
    let bestMultiplier = 1;

    for (let i = 0; i < pool.length; i += 1) {
      const item = pool[i];
      const seenCount = authorCounts.get(item.post.authorId) ?? 0;
      const diversityMultiplier =
        seenCount === 0 ? 1.0 : Math.pow(weights.diversityPenalty, seenCount);
      const adjustedScore = item.score * diversityMultiplier;

      if (adjustedScore > bestAdjustedScore) {
        bestAdjustedScore = adjustedScore;
        bestIdx = i;
        bestMultiplier = diversityMultiplier;
      } else if (adjustedScore === bestAdjustedScore) {
        const bestTime = Date.parse(pool[bestIdx].post.createdAt);
        const itemTime = Date.parse(item.post.createdAt);
        if (itemTime > bestTime) {
          bestIdx = i;
          bestMultiplier = diversityMultiplier;
        }
      }
    }

    const [picked] = pool.splice(bestIdx, 1);
    const updatedBreakdown: ScoreBreakdown = {
      ...picked.breakdown,
      diversityMultiplier: bestMultiplier,
      finalScore: bestAdjustedScore,
    };

    result.push({
      ...picked,
      score: bestAdjustedScore,
      breakdown: updatedBreakdown,
    });

    authorCounts.set(picked.post.authorId, (authorCounts.get(picked.post.authorId) ?? 0) + 1);
  }

  return result;
}

/**
 * Pure helper updating author/topic affinity weights after a user engagement event.
 */
export function updateAffinityWeights(
  authorAffinity: Record<string, number>,
  interestWeights: Record<string, number>,
  authorId: string,
  topics: string[],
  action: EngagementActionType,
  direction: 1 | -1 = 1
): {
  authorAffinity: Record<string, number>;
  interestWeights: Record<string, number>;
} {
  const delta = SIGNAL_FEEDBACK_DELTA[action];
  const nextAuthor = { ...authorAffinity };
  const currentAuthorVal = nextAuthor[authorId] ?? 0;
  nextAuthor[authorId] = Math.max(0, Math.min(2.0, currentAuthorVal + delta.author * direction));

  const nextInterests = { ...interestWeights };
  for (const rawTopic of topics) {
    const key = rawTopic.replace(/^#/, '').toLowerCase();
    const currentTopicVal = nextInterests[key] ?? 0.1;
    nextInterests[key] = Math.max(0, Math.min(1.5, currentTopicVal + delta.topic * direction));
  }

  return {
    authorAffinity: nextAuthor,
    interestWeights: nextInterests,
  };
}
