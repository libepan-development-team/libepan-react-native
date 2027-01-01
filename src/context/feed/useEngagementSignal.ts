import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  applySignal as applySignalToState,
  markSeen as markSeenInState,
  seedProfileSignals,
  toProfileSignals,
  type ProfileSignalState,
} from '@/services/ranking/signals';
import type { ProfileSignals } from '@/services/ranking/types';
import type { EngagementActionType, Post, UserProfile } from '@/types/sns';

/**
 * Per-profile ranking signals.
 *
 * Learning is scoped to the active profile: each of the (up to 5)
 * profiles under one Libepan ID keeps its own topic weights, author
 * affinity, and seen-post history, seeded from that profile's declared
 * interests. Switching profile therefore changes the For You order and
 * the personalized trends. State is session-only while the backend is
 * mock; in production it lives server-side next to the ranking Worker.
 */
export function useEngagementSignal() {
  const [byProfile, setByProfile] = useState<Record<string, ProfileSignalState>>({});
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const byProfileRef = useRef(byProfile);
  useEffect(() => {
    byProfileRef.current = byProfile;
  }, [byProfile]);
  const activeProfileIdRef = useRef<string | null>(null);

  /** Register/seed a profile and make it the learning target. */
  const ensureProfileSignals = useCallback((profile: UserProfile) => {
    activeProfileIdRef.current = profile.id;
    setActiveProfileId(profile.id);
    setByProfile((previous) => {
      const seeded = seedProfileSignals(
        previous[profile.id],
        profile.id,
        profile.interests,
        Date.now()
      );
      if (previous[profile.id] === seeded) return previous;
      return { ...previous, [profile.id]: seeded };
    });
  }, []);

  const updateActive = useCallback(
    (update: (state: ProfileSignalState) => ProfileSignalState) => {
      const profileId = activeProfileIdRef.current;
      if (!profileId) return;
      setByProfile((previous) => {
        const current = previous[profileId];
        if (!current) return previous;
        const nextState = update(current);
        if (nextState === current) return previous;
        return { ...previous, [profileId]: nextState };
      });
    },
    []
  );

  /** Apply one engagement signal to the active profile. */
  const applySignal = useCallback(
    (authorId: string, topics: string[], action: EngagementActionType, direction: 1 | -1) => {
      updateActive((state) =>
        applySignalToState(state, { authorId, topics, action, direction }, Date.now())
      );
    },
    [updateActive]
  );

  /** Follow/unfollow is the strongest explicit affinity signal. */
  const applyFollowSignal = useCallback(
    (targetId: string, interests: string[], delta: 1 | -1) => {
      applySignal(targetId, interests, 'follow', delta);
    },
    [applySignal]
  );

  /** Feed impressions: shown posts are demoted on the next ranking pass. */
  const markPostsSeen = useCallback(
    (posts: Post[]) => {
      if (posts.length === 0) return;
      updateActive((state) =>
        markSeenInState(
          state,
          posts.map((post) => ({ id: post.id, authorId: post.authorId, topics: post.topics })),
          Date.now()
        )
      );
    },
    [updateActive]
  );

  /**
   * Wire summary for the ranking service, read imperatively so ranking
   * passes snapshot the signals instead of re-running on every like.
   */
  const getSignalsSnapshot = useCallback(
    (
      profile: UserProfile,
      followingIds: Iterable<string>,
      language: string
    ): ProfileSignals => {
      const state =
        byProfileRef.current[profile.id] ??
        seedProfileSignals(undefined, profile.id, profile.interests, Date.now());
      return toProfileSignals(state, followingIds, language);
    },
    []
  );

  const activeState = activeProfileId ? byProfile[activeProfileId] : undefined;
  const interestWeights = useMemo(
    () => activeState?.topicWeights ?? {},
    [activeState?.topicWeights]
  );
  const authorAffinity = useMemo(
    () => activeState?.authorAffinity ?? {},
    [activeState?.authorAffinity]
  );

  return {
    interestWeights,
    authorAffinity,
    applySignal,
    applyFollowSignal,
    markPostsSeen,
    ensureProfileSignals,
    getSignalsSnapshot,
  };
}

export type EngagementSignal = ReturnType<typeof useEngagementSignal>;
