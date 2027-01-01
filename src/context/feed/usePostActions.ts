import { useCallback, useRef, useState } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { CreatePostInput, EngagementActionType, Post } from '@/types/sns';
import type { EngagementSignal } from './useEngagementSignal';
import type { FeedData } from './useFeedData';

type UsePostActionsParams = Pick<
  FeedData,
  'currentUser' | 'allPosts' | 'syncAfterMutation' | 'bumpRankSnapshot'
> & { repos: DataRepositories; applySignal: EngagementSignal['applySignal'] };

/** How long a deleted post can still be restored before it is really deleted. */
export const DELETE_UNDO_WINDOW_MS = 6000;

type PostToggleKind = 'toggleLike' | 'toggleRepost' | 'toggleBookmark';
type PostToggleAction = Extract<EngagementActionType, 'like' | 'repost' | 'bookmark'>;

/** The post if it exists and belongs to the current user, else null. */
function findOwnPost(allPosts: Post[], postId: string, currentUserId: string): Post | null {
  const target = allPosts.find((p) => p.id === postId);
  return target && target.authorId === currentUserId ? target : null;
}

/** Create/edit/delete/pin plus like/repost/bookmark for timeline posts. */
export function usePostActions({
  repos,
  currentUser,
  allPosts,
  syncAfterMutation,
  bumpRankSnapshot,
  applySignal,
}: UsePostActionsParams) {
  /** Apply the ranking signal for an engagement and record it, if asked. */
  const applyEngagement = useCallback(
    (post: Post, action: EngagementActionType, direction: 1 | -1, record: boolean) => {
      applySignal(post.authorId, post.topics, action, direction);
      if (record) {
        void repos.feed.recordEngagement({
          postId: post.id,
          authorId: post.authorId,
          type: action,
          topics: post.topics,
        });
      }
    },
    [applySignal, repos]
  );

  const createPost = useCallback(
    async (input: CreatePostInput): Promise<Post | null> => {
      // Photo-only posts are fine (X allows them); text, a quote, or media
      // must be present.
      if (
        !currentUser ||
        (!input.content.trim() && !input.quoteOfPostId && !(input.media?.length))
      )
        return null;
      const created = await repos.feed.createPost(currentUser.id, input);
      if (input.replyToPostId) {
        const target = allPosts.find((p) => p.id === input.replyToPostId);
        if (target) {
          applyEngagement(target, 'reply', 1, true);
        }
      }
      await syncAfterMutation();
      bumpRankSnapshot();
      return created;
    },
    [allPosts, applyEngagement, bumpRankSnapshot, currentUser, repos, syncAfterMutation]
  );

  const editPost = useCallback(
    async (postId: string, content: string): Promise<Post | null> => {
      if (!currentUser) return null;
      const target = findOwnPost(allPosts, postId, currentUser.id);
      if (!target) return null;
      if (!content.trim() && !target.quoteOfPostId && !target.articleId) return null;
      const updated = await repos.feed.updatePost(postId, currentUser.id, content);
      await syncAfterMutation();
      return updated;
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  // Deferred deletion (Gmail-style Undo): the post is hidden immediately,
  // but the repository delete only runs once the undo window expires.
  // FeedContext filters pendingDeleteIds out of every visible list.
  const [pendingDeleteIds, setPendingDeleteIds] = useState<ReadonlySet<string>>(new Set());
  const deleteTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const deletePost = useCallback(
    async (postId: string): Promise<(() => void) | null> => {
      if (!currentUser) return null;
      if (!findOwnPost(allPosts, postId, currentUser.id)) return null;
      if (deleteTimersRef.current.has(postId)) return null;
      const authorId = currentUser.id;
      setPendingDeleteIds((previous) => new Set(previous).add(postId));
      const timer = setTimeout(() => {
        deleteTimersRef.current.delete(postId);
        void (async () => {
          await repos.feed.deletePost(postId, authorId);
          await syncAfterMutation();
          setPendingDeleteIds((previous) => {
            const next = new Set(previous);
            next.delete(postId);
            return next;
          });
        })();
      }, DELETE_UNDO_WINDOW_MS);
      deleteTimersRef.current.set(postId, timer);
      return () => {
        const pending = deleteTimersRef.current.get(postId);
        if (!pending) return;
        clearTimeout(pending);
        deleteTimersRef.current.delete(postId);
        setPendingDeleteIds((previous) => {
          const next = new Set(previous);
          next.delete(postId);
          return next;
        });
      };
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  const togglePinPost = useCallback(
    async (postId: string) => {
      if (!currentUser) return;
      const target = findOwnPost(allPosts, postId, currentUser.id);
      if (!target || target.replyToPostId) return;
      await repos.feed.setPinnedPost(postId, currentUser.id, !target.pinned);
      await syncAfterMutation();
    },
    [allPosts, currentUser, repos, syncAfterMutation]
  );

  /**
   * Shared like/repost/bookmark flow: resolve the post before toggling,
   * apply the signal in the toggle's direction, then resync. Only likes
   * are recorded as engagement events.
   */
  const togglePostEngagement = useCallback(
    async (postId: string, kind: PostToggleKind, action: PostToggleAction) => {
      if (!currentUser) return;
      const post = allPosts.find((p) => p.id === postId);
      const result = await repos.feed[kind](postId, currentUser.id);
      if (post) {
        applyEngagement(post, action, result.active ? 1 : -1, action === 'like');
      }
      await syncAfterMutation();
    },
    [allPosts, applyEngagement, currentUser, repos, syncAfterMutation]
  );

  const toggleLike = useCallback(
    (postId: string) => togglePostEngagement(postId, 'toggleLike', 'like'),
    [togglePostEngagement]
  );

  const toggleRepost = useCallback(
    (postId: string) => togglePostEngagement(postId, 'toggleRepost', 'repost'),
    [togglePostEngagement]
  );

  const toggleBookmark = useCallback(
    (postId: string) => togglePostEngagement(postId, 'toggleBookmark', 'bookmark'),
    [togglePostEngagement]
  );

  const voteOnPoll = useCallback(
    async (postId: string, optionId: string) => {
      if (!currentUser) return;
      await repos.feed.voteOnPoll(postId, currentUser.id, optionId);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  return {
    createPost,
    editPost,
    deletePost,
    pendingDeleteIds,
    togglePinPost,
    toggleLike,
    toggleRepost,
    toggleBookmark,
    voteOnPoll,
  };
}
