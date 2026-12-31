import { useMemo, useState } from 'react';

import { rankTimeline } from '@/services/algorithm';
import type { FeedMode } from '@/types/sns';
import type { EngagementSignal } from './useEngagementSignal';
import type { FeedData } from './useFeedData';

type UseRankedFeedParams = Pick<FeedData, 'allPosts' | 'currentUser' | 'rankSnapshotMs'> &
  Pick<EngagementSignal, 'interestWeights' | 'authorAffinity'> & {
    followingIds: ReadonlySet<string>;
  };

/** Feed mode plus the ranked for-you / following timelines. */
export function useRankedFeed({
  allPosts,
  currentUser,
  followingIds,
  interestWeights,
  authorAffinity,
  rankSnapshotMs,
}: UseRankedFeedParams) {
  const [feedMode, setFeedMode] = useState<FeedMode>('for_you');

  const signalContext = useMemo(
    () => ({
      currentUserId: currentUser?.id ?? 'user_me',
      followingIds,
      interestWeights,
      authorAffinity,
      nowMs: rankSnapshotMs,
    }),
    [currentUser?.id, followingIds, interestWeights, authorAffinity, rankSnapshotMs]
  );

  const forYouFeed = useMemo(
    () => rankTimeline(allPosts, 'for_you', signalContext),
    [allPosts, signalContext]
  );

  const followingFeed = useMemo(
    () => rankTimeline(allPosts, 'following', signalContext),
    [allPosts, signalContext]
  );

  const rankedFeed = feedMode === 'for_you' ? forYouFeed : followingFeed;

  return { feedMode, setFeedMode, rankedFeed, forYouFeed, followingFeed };
}
