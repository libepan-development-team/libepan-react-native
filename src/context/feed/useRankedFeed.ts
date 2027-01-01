import { useEffect, useMemo, useRef, useState } from 'react';

import { fetchTrends, rankFeedPosts } from '@/services/ranking/client';
import type { FeedMode, RankedPost, TrendTopic } from '@/types/sns';
import type { EngagementSignal } from './useEngagementSignal';
import type { FeedData } from './useFeedData';

type UseRankedFeedParams = Pick<
  FeedData,
  'allPosts' | 'publishedArticles' | 'currentUser' | 'rankSnapshotMs'
> &
  Pick<EngagementSignal, 'getSignalsSnapshot'> & {
    followingIds: ReadonlySet<string>;
    language: string;
  };

/**
 * Feed mode plus the timelines.
 *
 * For You order and trends are computed by the cloud ranking service
 * (Worker when configured, mock-cloud adapter otherwise) from the active
 * profile's signals — never synchronously on device. Ranking passes run
 * on load/refresh/profile-switch/new-post, snapshot the learned signals,
 * and keep the previous order stable in between so liking a post does
 * not reshuffle the feed under the user's finger; learned signals apply
 * on the next pass. The Following tab is plain chronology (X-style).
 */
export function useRankedFeed({
  allPosts,
  publishedArticles,
  currentUser,
  followingIds,
  getSignalsSnapshot,
  language,
  rankSnapshotMs,
}: UseRankedFeedParams) {
  const [feedMode, setFeedMode] = useState<FeedMode>('for_you');
  const [rankedOrder, setRankedOrder] = useState<{ postId: string; score: number }[]>([]);
  const [rankedForProfileId, setRankedForProfileId] = useState<string | null>(null);
  const [trends, setTrends] = useState<TrendTopic[]>([]);
  const [completedRankKey, setCompletedRankKey] = useState<string | null>(null);

  // Latest data for the async pass, without making object identity a
  // ranking trigger (a like replaces post objects but must not re-rank).
  const dataRef = useRef({ allPosts, publishedArticles, currentUser, followingIds });
  useEffect(() => {
    dataRef.current = { allPosts, publishedArticles, currentUser, followingIds };
  });

  const profileId = currentUser?.id ?? null;
  const interestsKey = currentUser?.interests.join(',') ?? '';
  const postsSignature = useMemo(() => allPosts.map((post) => post.id).join(','), [allPosts]);
  const articlesSignature = useMemo(
    () => publishedArticles.map((article) => article.id).join(','),
    [publishedArticles]
  );
  const followingKey = useMemo(() => Array.from(followingIds).sort().join(','), [followingIds]);

  const rankKey = [
    profileId ?? '',
    interestsKey,
    postsSignature,
    articlesSignature,
    followingKey,
    language,
    rankSnapshotMs,
  ].join('|');
  const isRanking = Boolean(profileId) && completedRankKey !== rankKey;

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    const { allPosts: posts, publishedArticles: articles, currentUser: profile } =
      dataRef.current;
    if (!profile || profile.id !== profileId) return;
    const signals = getSignalsSnapshot(profile, dataRef.current.followingIds, language);
    const nowMs = rankSnapshotMs;

    void (async () => {
      const [ranked, nextTrends] = await Promise.all([
        rankFeedPosts(posts, signals, nowMs),
        fetchTrends(posts, articles, signals, nowMs),
      ]);
      if (cancelled) return;
      setRankedOrder(ranked.map((item) => ({ postId: item.post.id, score: item.score })));
      setRankedForProfileId(profileId);
      setTrends(nextTrends);
      setCompletedRankKey(rankKey);
    })();

    return () => {
      cancelled = true;
    };
    // rankKey bundles the intentional triggers; raw arrays are read
    // through dataRef so object identity changes do not re-rank.
  }, [profileId, rankKey, language, rankSnapshotMs, getSignalsSnapshot]);

  const forYouFeed = useMemo<RankedPost[]>(() => {
    if (!profileId || rankedForProfileId !== profileId) return [];
    const byId = new Map(allPosts.map((post) => [post.id, post]));
    const feed: RankedPost[] = [];
    for (const { postId, score } of rankedOrder) {
      const post = byId.get(postId);
      if (post) feed.push({ post, score });
    }
    return feed;
  }, [allPosts, profileId, rankedForProfileId, rankedOrder]);

  const followingFeed = useMemo<RankedPost[]>(() => {
    if (!currentUser) return [];
    return allPosts
      .filter(
        (post) =>
          !post.replyToPostId &&
          (post.authorId === currentUser.id ||
            followingIds.has(post.authorId) ||
            Boolean(post.repostedBy && followingIds.has(post.repostedBy.id)))
      )
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((post) => ({ post, score: 0 }));
  }, [allPosts, currentUser, followingIds]);

  const rankedFeed = feedMode === 'for_you' ? forYouFeed : followingFeed;

  return { feedMode, setFeedMode, rankedFeed, forYouFeed, followingFeed, trends, isRanking };
}
