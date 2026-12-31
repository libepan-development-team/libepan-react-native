import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { Article, SaveArticleInput } from '@/types/sns';
import type { EngagementSignal } from './useEngagementSignal';
import type { FeedData } from './useFeedData';

type UseArticleActionsParams = Pick<
  FeedData,
  'currentUser' | 'publishedArticles' | 'myArticles' | 'syncAfterMutation' | 'bumpRankSnapshot'
> & { repos: DataRepositories; applySignal: EngagementSignal['applySignal'] };

type ArticleToggleKind = 'toggleRepost' | 'toggleBookmark';

/** Save/delete plus like/repost/bookmark for articles. */
export function useArticleActions({
  repos,
  currentUser,
  publishedArticles,
  myArticles,
  syncAfterMutation,
  bumpRankSnapshot,
  applySignal,
}: UseArticleActionsParams) {
  const saveArticle = useCallback(
    async (input: SaveArticleInput): Promise<Article | null> => {
      if (!currentUser) return null;
      // Drafts may be untitled as long as they have a body (autosave).
      if (input.status === 'published' && !input.title.trim()) return null;
      if (input.status === 'draft' && !input.title.trim() && !input.body.trim()) return null;
      const saved = await repos.articles.saveArticle(currentUser.id, input);
      await syncAfterMutation();
      bumpRankSnapshot();
      return saved;
    },
    [bumpRankSnapshot, currentUser, repos, syncAfterMutation]
  );

  const deleteArticle = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      await repos.articles.deleteArticle(articleId, currentUser.id);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  const toggleArticleLike = useCallback(
    async (articleId: string) => {
      if (!currentUser) return;
      const target =
        publishedArticles.find((a) => a.id === articleId) ??
        myArticles.find((a) => a.id === articleId);
      const result = await repos.articles.toggleLike(articleId, currentUser.id);
      if (target) {
        applySignal(target.authorId, target.tags, 'like', result.active ? 1 : -1);
      }
      await syncAfterMutation();
    },
    [applySignal, currentUser, myArticles, publishedArticles, repos, syncAfterMutation]
  );

  /** Repost/bookmark share the same toggle-then-resync flow (no signal). */
  const toggleArticleEngagement = useCallback(
    async (articleId: string, kind: ArticleToggleKind) => {
      if (!currentUser) return;
      await repos.articles[kind](articleId, currentUser.id);
      await syncAfterMutation();
    },
    [currentUser, repos, syncAfterMutation]
  );

  const toggleArticleRepost = useCallback(
    (articleId: string) => toggleArticleEngagement(articleId, 'toggleRepost'),
    [toggleArticleEngagement]
  );

  const toggleArticleBookmark = useCallback(
    (articleId: string) => toggleArticleEngagement(articleId, 'toggleBookmark'),
    [toggleArticleEngagement]
  );

  return {
    saveArticle,
    deleteArticle,
    toggleArticleLike,
    toggleArticleRepost,
    toggleArticleBookmark,
  };
}
