/**
 * Wire types for the feed-ranking service.
 *
 * Everything in this folder is platform-independent: no React Native, DOM,
 * or Node APIs. The same modules run inside the Cloudflare Worker
 * (workers/feed-ranking) and, while no ranking endpoint is configured,
 * inside the client's mock-cloud adapter. All inputs/outputs are plain
 * JSON-serializable DTOs so the boundary can move to a real HTTP call
 * without changing callers.
 */

export interface RankingStats {
  replies: number;
  reposts: number;
  likes: number;
  bookmarks: number;
  views: number;
  /** Quote posts pointing at this post, when the caller can derive it. */
  quotes?: number;
}

/** One post reduced to the features ranking needs (no content, no PII). */
export interface RankingCandidate {
  id: string;
  authorId: string;
  createdAtMs: number;
  topics: string[];
  hashtags: string[];
  /** BCP-47-ish language tag of the post, e.g. "ja". */
  language: string;
  stats: RankingStats;
  mediaCount: number;
  hasArticle: boolean;
  hasPoll: boolean;
  isReply: boolean;
  isQuote: boolean;
  repostedById?: string;
  /** Direct replies to this post (conversation depth), when derivable. */
  conversationReplyCount?: number;
  /** Sum of log-scaled engagement of those replies (conversation quality). */
  conversationQuality?: number;
  authorVerified: boolean;
  authorFollowersCount: number;
}

/**
 * Per-profile signal summary. Ranking is personalized per profile (one
 * Libepan ID owns up to 5 profiles), never per account: switching profile
 * must change the feed. Weights are learned from engagement and decay
 * over time; see signals.ts.
 */
export interface ProfileSignals {
  profileId: string;
  /** Topic key -> affinity weight (roughly 0..1.5). */
  topicWeights: Record<string, number>;
  /** Author id -> affinity weight (roughly 0..2). */
  authorAffinity: Record<string, number>;
  followingIds: string[];
  /** Posts already shown to this profile (demoted, not removed). */
  seenPostIds: string[];
  /** Preferred UI/content language, e.g. "ja". */
  language: string;
}

export interface RankOptions {
  /** Max items to return. Defaults to all considered candidates. */
  limit?: number;
  /**
   * Candidate-generation cap. In production the pool is huge and each
   * source contributes a quota; in the mock the pool is smaller than the
   * cap, so everything is considered.
   */
  candidateCap?: number;
  /** Insert an exploration pick every N positions (0 disables). */
  explorationEvery?: number;
}

export interface RankRequest {
  candidates: RankingCandidate[];
  signals: ProfileSignals;
  nowMs: number;
  options?: RankOptions;
}

/** Which candidate source surfaced a post. Internal only; never shown. */
export type CandidateSource =
  | 'in_network'
  | 'topic'
  | 'affinity_graph'
  | 'trending'
  | 'media'
  | 'exploration';

export interface RankedItem {
  postId: string;
  /** Internal score. Must not be rendered in the UI. */
  score: number;
  source: CandidateSource;
}

export interface RankResponse {
  items: RankedItem[];
  /** Candidates received before generation/filtering. */
  candidateCount: number;
  /** Candidates that entered scoring. */
  consideredCount: number;
  generatedAtMs: number;
}

/** One post/article reduced to what trend aggregation needs. */
export interface TrendInputItem {
  id: string;
  createdAtMs: number;
  /** Normalized key + display spelling (no leading `#`). */
  tags: { key: string; name: string }[];
  stats: RankingStats;
}

export interface TrendRequest {
  items: TrendInputItem[];
  /** Personalization: topics this profile cares about rank higher. */
  topicWeights?: Record<string, number>;
  nowMs: number;
  limit?: number;
}

export interface TrendResult {
  key: string;
  name: string;
  postCount: number;
  /** Items from the last 24 hours. */
  recentCount: number;
  /** Velocity-scaled score for display ordering (internal scale). */
  velocityScore: number;
  score: number;
  /** 'trending' when momentum is high, else 'hashtagTrend' (UI label code). */
  category: 'trending' | 'hashtagTrend';
}

export interface TrendResponse {
  trends: TrendResult[];
  generatedAtMs: number;
}
