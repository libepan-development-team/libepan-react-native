/**
 * Per-profile signal learning (pure functions).
 *
 * Each profile under a Libepan ID learns independently: the development
 * profile's love of ranking threads must not leak into the daily-life
 * profile's feed. State is a small JSON-serializable summary (topic
 * weights, author affinity, seen posts) — in production this lives
 * server-side next to the ranking Worker; in the mock it lives in memory
 * for the session.
 *
 * Learning rules:
 * - Stronger actions teach more (reply > repost > save > like > view),
 *   mirroring the engagement weights in the scoring engine.
 * - Weights decay with a 14-day half-life, so last month's obsession
 *   fades unless reinforced. Decay is applied lazily on each update.
 * - Undoing an action (unlike, unfollow) subtracts the same delta.
 * - Seed interests from the profile give a sensible cold start, then
 *   real behavior takes over.
 */

import { normalizeTopicKey } from './engine';
import type { ProfileSignals } from './types';

export type SignalAction = 'view' | 'like' | 'bookmark' | 'repost' | 'reply' | 'follow';

export interface ProfileSignalState {
  profileId: string;
  topicWeights: Record<string, number>;
  authorAffinity: Record<string, number>;
  /** Most-recent-first, capped; used to demote already-shown posts. */
  seenPostIds: string[];
  /** Interest topics already seeded, so re-seeding never resets learning. */
  seededInterests: string[];
  updatedAtMs: number;
}

const SIGNAL_DELTAS: Record<SignalAction, { author: number; topic: number }> = {
  view: { author: 0.01, topic: 0.006 },
  like: { author: 0.16, topic: 0.14 },
  bookmark: { author: 0.22, topic: 0.2 },
  repost: { author: 0.3, topic: 0.24 },
  reply: { author: 0.38, topic: 0.28 },
  follow: { author: 0.6, topic: 0.18 },
};

const DECAY_HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_TOPIC_WEIGHT = 1.5;
const MAX_AUTHOR_AFFINITY = 2;
const MAX_SEEN_POSTS = 300;
/** Cold-start weight for a profile's declared interests. */
const SEED_TOPIC_WEIGHT = 0.75;

function decayRecord(
  record: Record<string, number>,
  factor: number
): Record<string, number> {
  if (factor >= 0.999) return record;
  const next: Record<string, number> = {};
  for (const [key, value] of Object.entries(record)) {
    const decayed = value * factor;
    // Drop noise so the summary stays small enough to ship to the Worker.
    if (decayed >= 0.01) next[key] = decayed;
  }
  return next;
}

function decayed(state: ProfileSignalState, nowMs: number): ProfileSignalState {
  const elapsed = Math.max(0, nowMs - state.updatedAtMs);
  const factor = Math.pow(0.5, elapsed / DECAY_HALF_LIFE_MS);
  return {
    ...state,
    topicWeights: decayRecord(state.topicWeights, factor),
    authorAffinity: decayRecord(state.authorAffinity, factor),
    updatedAtMs: nowMs,
  };
}

/** Create (or top up) a profile's signal state from its declared interests. */
export function seedProfileSignals(
  existing: ProfileSignalState | undefined,
  profileId: string,
  interests: string[],
  nowMs: number
): ProfileSignalState {
  const base: ProfileSignalState = existing ?? {
    profileId,
    topicWeights: {},
    authorAffinity: {},
    seenPostIds: [],
    seededInterests: [],
    updatedAtMs: nowMs,
  };
  const topicWeights = { ...base.topicWeights };
  const seededInterests = [...base.seededInterests];
  for (const interest of interests) {
    const key = normalizeTopicKey(interest);
    if (!key || seededInterests.includes(key)) continue;
    seededInterests.push(key);
    topicWeights[key] = Math.max(topicWeights[key] ?? 0, SEED_TOPIC_WEIGHT);
  }
  return { ...base, topicWeights, seededInterests };
}

export interface SignalEvent {
  authorId: string;
  topics: string[];
  action: SignalAction;
  /** +1 for doing, -1 for undoing (unlike / unfollow). */
  direction?: 1 | -1;
  /** For views: the post that was shown. */
  postId?: string;
}

/** Apply one engagement event to a profile's state (immutable update). */
export function applySignal(
  state: ProfileSignalState,
  event: SignalEvent,
  nowMs: number
): ProfileSignalState {
  const next = decayed(state, nowMs);
  const delta = SIGNAL_DELTAS[event.action];
  const direction = event.direction ?? 1;

  const authorAffinity = { ...next.authorAffinity };
  if (event.authorId && event.authorId !== state.profileId) {
    const value = (authorAffinity[event.authorId] ?? 0) + delta.author * direction;
    authorAffinity[event.authorId] = Math.max(0, Math.min(MAX_AUTHOR_AFFINITY, value));
  }

  const topicWeights = { ...next.topicWeights };
  for (const rawTopic of event.topics) {
    const key = normalizeTopicKey(rawTopic);
    if (!key) continue;
    const value = (topicWeights[key] ?? 0) + delta.topic * direction;
    topicWeights[key] = Math.max(0, Math.min(MAX_TOPIC_WEIGHT, value));
  }

  let seenPostIds = next.seenPostIds;
  if (event.action === 'view' && event.postId && !seenPostIds.includes(event.postId)) {
    seenPostIds = [event.postId, ...seenPostIds].slice(0, MAX_SEEN_POSTS);
  }

  return { ...next, authorAffinity, topicWeights, seenPostIds };
}

/** Mark several posts as shown at once (feed impressions). */
export function markSeen(
  state: ProfileSignalState,
  posts: { id: string; authorId: string; topics: string[] }[],
  nowMs: number
): ProfileSignalState {
  let next = state;
  for (const post of posts) {
    if (next.seenPostIds.includes(post.id)) continue;
    next = applySignal(
      next,
      { authorId: post.authorId, topics: post.topics, action: 'view', postId: post.id },
      nowMs
    );
  }
  return next;
}

/** Project the stored state into the wire summary the engine consumes. */
export function toProfileSignals(
  state: ProfileSignalState,
  followingIds: Iterable<string>,
  language: string
): ProfileSignals {
  return {
    profileId: state.profileId,
    topicWeights: state.topicWeights,
    authorAffinity: state.authorAffinity,
    followingIds: Array.from(followingIds),
    seenPostIds: state.seenPostIds,
    language,
  };
}
