import { useCallback, useMemo } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { Report, ReportReason, UserProfile } from '@/types/sns';
import type { FeedData } from './useFeedData';

type UseSafetyActionsParams = Pick<FeedData, 'safetyState' | 'setSafetyState' | 'refresh'> & {
  repos: DataRepositories;
  currentUser: UserProfile | null;
};

/**
 * Safety actions for the active profile: reports to the operators and
 * block/mute. Block/mute update the safety state immediately, then reload
 * the snapshot so the author's content disappears from every surface.
 */
export function useSafetyActions({
  repos,
  currentUser,
  safetyState,
  setSafetyState,
  refresh,
}: UseSafetyActionsParams) {
  const blockedUserIds = useMemo(
    () => new Set(safetyState.blockedUserIds),
    [safetyState.blockedUserIds]
  );
  const mutedUserIds = useMemo(
    () => new Set(safetyState.mutedUserIds),
    [safetyState.mutedUserIds]
  );

  const reportPost = useCallback(
    async (postId: string, reason: ReportReason, detail?: string): Promise<Report | null> => {
      if (!currentUser) return null;
      return repos.safety.reportPost(currentUser.id, postId, reason, detail);
    },
    [currentUser, repos]
  );

  const reportUser = useCallback(
    async (userId: string, reason: ReportReason, detail?: string): Promise<Report | null> => {
      if (!currentUser) return null;
      return repos.safety.reportUser(currentUser.id, userId, reason, detail);
    },
    [currentUser, repos]
  );

  const reportLibepediaPage = useCallback(
    async (pageId: string, reason: ReportReason, detail?: string): Promise<Report | null> => {
      if (!currentUser) return null;
      return repos.safety.reportLibepediaPage(currentUser.id, pageId, reason, detail);
    },
    [currentUser, repos]
  );

  const applySafetyChange = useCallback(
    async (change: (viewerId: string) => Promise<typeof safetyState>) => {
      if (!currentUser) return;
      const next = await change(currentUser.id);
      setSafetyState(next);
      // Reload so feeds/search/lists reflect the new visibility at once.
      await refresh();
    },
    [currentUser, refresh, setSafetyState]
  );

  const blockUser = useCallback(
    (userId: string) => applySafetyChange((viewerId) => repos.safety.blockUser(viewerId, userId)),
    [applySafetyChange, repos]
  );
  const unblockUser = useCallback(
    (userId: string) =>
      applySafetyChange((viewerId) => repos.safety.unblockUser(viewerId, userId)),
    [applySafetyChange, repos]
  );
  const muteUser = useCallback(
    (userId: string) => applySafetyChange((viewerId) => repos.safety.muteUser(viewerId, userId)),
    [applySafetyChange, repos]
  );
  const unmuteUser = useCallback(
    (userId: string) => applySafetyChange((viewerId) => repos.safety.unmuteUser(viewerId, userId)),
    [applySafetyChange, repos]
  );

  return {
    blockedUserIds,
    mutedUserIds,
    blockedUsers: safetyState.blockedUsers,
    mutedUsers: safetyState.mutedUsers,
    reportPost,
    reportUser,
    reportLibepediaPage,
    blockUser,
    unblockUser,
    muteUser,
    unmuteUser,
  };
}
