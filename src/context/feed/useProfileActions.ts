import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { UpdateProfileInput, UserProfile } from '@/types/sns';
import {
  applyAuthorSnapshotToArticles,
  applyAuthorSnapshotToNotifications,
  applyAuthorSnapshotToPosts,
} from './authorSnapshot';
import type { EngagementSignal } from './useEngagementSignal';
import type { FeedData } from './useFeedData';

type UseProfileActionsParams = Pick<
  FeedData,
  | 'currentUser'
  | 'setCurrentUser'
  | 'ownProfiles'
  | 'setOwnProfiles'
  | 'suggestedUsers'
  | 'setSuggestedUsers'
  | 'setAllPosts'
  | 'setPublishedArticles'
  | 'setMyArticles'
  | 'setNotifications'
  | 'setPendingFollowIds'
  | 'followRequestsRef'
  | 'followRevisionRef'
  | 'bumpRankSnapshot'
> & { repos: DataRepositories; applyFollowSignal: EngagementSignal['applyFollowSignal'] };

/** Profile loading/editing and follow/unfollow. */
export function useProfileActions({
  repos,
  currentUser,
  setCurrentUser,
  ownProfiles,
  setOwnProfiles,
  suggestedUsers,
  setSuggestedUsers,
  setAllPosts,
  setPublishedArticles,
  setMyArticles,
  setNotifications,
  setPendingFollowIds,
  followRequestsRef,
  followRevisionRef,
  bumpRankSnapshot,
  applyFollowSignal,
}: UseProfileActionsParams) {
  const loadProfile = useCallback(
    async (userId: string) => {
      const profile = await repos.profiles.getProfileById(userId);
      if (!profile) return null;
      return { profile, posts: await repos.feed.getPostsByAuthor(userId) };
    },
    [repos]
  );

  const loadConnections = useCallback(
    async (userId: string) => {
      const profile = await repos.profiles.getProfileById(userId);
      if (!profile) return null;
      const [following, followers] = await Promise.all([
        repos.profiles.getFollowing(userId),
        repos.profiles.getFollowers(userId),
      ]);
      return { profile, following, followers };
    },
    [repos]
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserProfile | null> => {
      if (!currentUser) return null;
      const updated = await repos.profiles.updateCurrentUser(input);
      setCurrentUser(updated);
      setOwnProfiles((profiles) =>
        profiles.map((profile) => (profile.id === updated.id ? updated : profile))
      );
      setAllPosts((posts) => applyAuthorSnapshotToPosts(posts, updated));
      setPublishedArticles((articles) => applyAuthorSnapshotToArticles(articles, updated));
      setMyArticles((articles) => applyAuthorSnapshotToArticles(articles, updated));
      setNotifications((items) => applyAuthorSnapshotToNotifications(items, updated));
      return updated;
    },
    [
      currentUser,
      repos,
      setAllPosts,
      setCurrentUser,
      setOwnProfiles,
      setMyArticles,
      setNotifications,
      setPublishedArticles,
    ]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string) => {
      if (
        !currentUser ||
        ownProfiles.some((profile) => profile.id === targetUserId) ||
        followRequestsRef.current.has(targetUserId)
      ) {
        return;
      }

      const requests = followRequestsRef.current;
      requests.add(targetUserId);
      followRevisionRef.current += 1;
      setPendingFollowIds(new Set(requests));
      try {
        const target =
          suggestedUsers.find((u) => u.id === targetUserId) ??
          (await repos.profiles.getProfileById(targetUserId));
        if (!target) throw new Error('User not found');

        const { active, count, requested } = await repos.profiles.toggleFollow(
          currentUser.id,
          targetUserId
        );
        // Requesting/cancelling a private-account follow is not a follow yet.
        const delta = (active ? 1 : 0) - (target.isFollowing ? 1 : 0);
        const updatedTarget = {
          ...target,
          isFollowing: active,
          followRequestPending: Boolean(requested),
          followersCount: count,
        };
        setSuggestedUsers((users) =>
          users.some((user) => user.id === targetUserId)
            ? users.map((user) => (user.id === targetUserId ? updatedTarget : user))
            : [...users, updatedTarget]
        );
        setCurrentUser(
          (user) =>
            user && {
              ...user,
              followingCount: Math.max(0, user.followingCount + delta),
            }
        );
        if (delta !== 0) {
          applyFollowSignal(target.id, target.interests, delta > 0 ? 1 : -1);
          bumpRankSnapshot();
        }
      } finally {
        requests.delete(targetUserId);
        setPendingFollowIds(new Set(requests));
      }
    },
    [
      applyFollowSignal,
      bumpRankSnapshot,
      currentUser,
      ownProfiles,
      followRequestsRef,
      followRevisionRef,
      repos,
      setCurrentUser,
      setPendingFollowIds,
      setSuggestedUsers,
      suggestedUsers,
    ]
  );

  return { loadProfile, loadConnections, updateProfile, toggleFollow };
}
