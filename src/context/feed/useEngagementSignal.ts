import { useCallback, useState } from 'react';

import { updateAffinityWeights } from '@/services/algorithm';
import type { EngagementActionType } from '@/types/sns';

const INITIAL_AUTHOR_AFFINITY: Record<string, number> = {
  user_aoi: 0.35,
  user_ren: 0.45,
};

/**
 * Owns the ranking signal weights (topic interests + author affinity) and
 * the shared ways actions update them, so post/article/profile actions do
 * not each re-implement the updateAffinityWeights + setState pair.
 */
export function useEngagementSignal() {
  const [interestWeights, setInterestWeights] = useState<Record<string, number>>({});
  const [authorAffinity, setAuthorAffinity] = useState<Record<string, number>>(
    INITIAL_AUTHOR_AFFINITY
  );

  /** Apply one engagement signal computed from the current weights. */
  const applySignal = useCallback(
    (authorId: string, topics: string[], action: EngagementActionType, direction: 1 | -1) => {
      const next = updateAffinityWeights(
        authorAffinity,
        interestWeights,
        authorId,
        topics,
        action,
        direction
      );
      setAuthorAffinity(next.authorAffinity);
      setInterestWeights(next.interestWeights);
    },
    [authorAffinity, interestWeights]
  );

  /**
   * Follow/unfollow updates each weight map functionally (independently of
   * the other map's current value), matching the original toggleFollow.
   */
  const applyFollowSignal = useCallback(
    (targetId: string, interests: string[], delta: 1 | -1) => {
      setAuthorAffinity(
        (previous) =>
          updateAffinityWeights(previous, {}, targetId, interests, 'follow', delta).authorAffinity
      );
      setInterestWeights(
        (previous) =>
          updateAffinityWeights({}, previous, targetId, interests, 'follow', delta).interestWeights
      );
    },
    []
  );

  /** Seed interest weights from the profile's interests, once. */
  const seedInterestWeights = useCallback((interests: string[]) => {
    setInterestWeights((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const seeded: Record<string, number> = {};
      for (const topic of interests) {
        seeded[topic.toLowerCase()] = 0.75;
      }
      return seeded;
    });
  }, []);

  return { interestWeights, authorAffinity, applySignal, applyFollowSignal, seedInterestWeights };
}

export type EngagementSignal = ReturnType<typeof useEngagementSignal>;
