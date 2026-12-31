import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type {
  CreateFanClubInput,
  CreateFanClubPostInput,
  FanClub,
  FanClubPost,
  FanClubPostComment,
} from '@/types/sns';
import type { FeedData } from './useFeedData';

type UseFanClubActionsParams = Pick<
  FeedData,
  'currentUser' | 'fanClubs' | 'setFanClubs' | 'fanClubPostsByClub' | 'setFanClubPostsByClub'
> & {
  repos: DataRepositories;
};

/**
 * Fan club membership / posting. Like videos, these patch local state from
 * repository results instead of resyncing the whole feed.
 */
export function useFanClubActions({
  repos,
  currentUser,
  setFanClubs,
  setFanClubPostsByClub,
}: UseFanClubActionsParams) {
  const upsertClub = useCallback(
    (club: FanClub) => {
      setFanClubs((prev) => {
        const exists = prev.some((c) => c.id === club.id);
        const next = exists ? prev.map((c) => (c.id === club.id ? club : c)) : [club, ...prev];
        return next.sort(
          (a, b) => Number(b.isMember) - Number(a.isMember) || b.memberCount - a.memberCount
        );
      });
    },
    [setFanClubs]
  );

  const createFanClub = useCallback(
    async (input: CreateFanClubInput): Promise<FanClub | null> => {
      if (!currentUser) return null;
      const club = await repos.fanClubs.createFanClub(currentUser.id, input);
      upsertClub(club);
      setFanClubPostsByClub((prev) => ({ ...prev, [club.id]: [] }));
      return club;
    },
    [currentUser, repos, setFanClubPostsByClub, upsertClub]
  );

  const toggleFanClubMembership = useCallback(
    async (clubId: string): Promise<FanClub | null> => {
      if (!currentUser) return null;
      const club = await repos.fanClubs.toggleMembership(clubId, currentUser.id);
      upsertClub(club);
      if (club.isMember) {
        const posts = await repos.fanClubs.getFanClubPosts(clubId, currentUser.id);
        setFanClubPostsByClub((prev) => ({ ...prev, [clubId]: posts }));
      } else {
        // Leaving drops the members-only feed from local state too.
        setFanClubPostsByClub((prev) => {
          const next = { ...prev };
          delete next[clubId];
          return next;
        });
      }
      return club;
    },
    [currentUser, repos, setFanClubPostsByClub, upsertClub]
  );

  const createFanClubPost = useCallback(
    async (clubId: string, input: CreateFanClubPostInput): Promise<FanClubPost | null> => {
      if (!currentUser) return null;
      const post = await repos.fanClubs.createFanClubPost(clubId, currentUser.id, input);
      setFanClubPostsByClub((prev) => ({
        ...prev,
        [clubId]: [post, ...(prev[clubId] ?? [])],
      }));
      setFanClubs((prev) =>
        prev.map((c) => (c.id === clubId ? { ...c, postCount: c.postCount + 1 } : c))
      );
      return post;
    },
    [currentUser, repos, setFanClubPostsByClub, setFanClubs]
  );

  const toggleFanClubPostLike = useCallback(
    async (clubId: string, postId: string) => {
      if (!currentUser) return;
      const result = await repos.fanClubs.toggleFanClubPostLike(postId, currentUser.id);
      setFanClubPostsByClub((prev) => ({
        ...prev,
        [clubId]: (prev[clubId] ?? []).map((p) =>
          p.id === postId
            ? {
                ...p,
                stats: { ...p.stats, likes: result.count },
                viewerState: { liked: result.active },
              }
            : p
        ),
      }));
    },
    [currentUser, repos, setFanClubPostsByClub]
  );

  const bumpCommentCount = useCallback(
    (clubId: string, postId: string, delta: number) => {
      setFanClubPostsByClub((prev) => ({
        ...prev,
        [clubId]: (prev[clubId] ?? []).map((p) =>
          p.id === postId
            ? { ...p, stats: { ...p.stats, comments: Math.max(0, p.stats.comments + delta) } }
            : p
        ),
      }));
    },
    [setFanClubPostsByClub]
  );

  const getFanClubPostComments = useCallback(
    async (postId: string): Promise<FanClubPostComment[]> => {
      if (!currentUser) return [];
      return repos.fanClubs.getFanClubPostComments(postId, currentUser.id);
    },
    [currentUser, repos]
  );

  const createFanClubPostComment = useCallback(
    async (
      clubId: string,
      postId: string,
      content: string
    ): Promise<FanClubPostComment | null> => {
      if (!currentUser || !content.trim()) return null;
      const comment = await repos.fanClubs.createFanClubPostComment(
        postId,
        currentUser.id,
        content
      );
      bumpCommentCount(clubId, postId, 1);
      return comment;
    },
    [bumpCommentCount, currentUser, repos]
  );

  const deleteFanClubPostComment = useCallback(
    async (clubId: string, postId: string, commentId: string): Promise<boolean> => {
      if (!currentUser) return false;
      try {
        await repos.fanClubs.deleteFanClubPostComment(commentId, currentUser.id);
      } catch {
        return false;
      }
      bumpCommentCount(clubId, postId, -1);
      return true;
    },
    [bumpCommentCount, currentUser, repos]
  );

  return {
    createFanClub,
    toggleFanClubMembership,
    createFanClubPost,
    toggleFanClubPostLike,
    getFanClubPostComments,
    createFanClubPostComment,
    deleteFanClubPostComment,
  };
}
