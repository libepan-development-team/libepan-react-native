import { useCallback, useMemo, useState } from 'react';

import { aggregateHashtags, buildHashtagTrends } from '@/utils/hashtag';
import type { TrendTopic, UserProfile } from '@/types/sns';
import type { FeedData } from './useFeedData';
import {
  collectKnownUsers,
  findUserByHandleIn,
  followingIdsFrom,
  hashtagFeedFrom,
  repliesForPost,
  searchArticlesIn,
  searchPostsIn,
} from './selectors';

type UseFeedSelectorsParams = Pick<
  FeedData,
  | 'currentUser'
  | 'suggestedUsers'
  | 'allPosts'
  | 'publishedArticles'
  | 'myArticles'
  | 'videos'
  | 'notifications'
>;

/** Derived/read-only views over the loaded data, plus the explore query. */
export function useFeedSelectors({
  currentUser,
  suggestedUsers,
  allPosts,
  publishedArticles,
  myArticles,
  videos,
  notifications,
}: UseFeedSelectorsParams) {
  const [exploreQuery, setExploreQuery] = useState('');

  const followingIds = useMemo(() => followingIdsFrom(suggestedUsers), [suggestedUsers]);

  const getRepliesForPost = useCallback(
    (postId: string) => repliesForPost(allPosts, postId),
    [allPosts]
  );

  const getPostById = useCallback(
    (postId: string) => allPosts.find((p) => p.id === postId) ?? null,
    [allPosts]
  );

  const getArticleById = useCallback(
    (articleId: string) =>
      myArticles.find((a) => a.id === articleId) ??
      publishedArticles.find((a) => a.id === articleId) ??
      null,
    [myArticles, publishedArticles]
  );

  const getVideoById = useCallback(
    (videoId: string) => videos.find((v) => v.id === videoId) ?? null,
    [videos]
  );

  const searchPosts = useCallback(
    (query: string) => searchPostsIn(allPosts, query),
    [allPosts]
  );

  const searchArticles = useCallback(
    (query: string) => searchArticlesIn(publishedArticles, query),
    [publishedArticles]
  );

  // Trends are derived from actual hashtag usage so they stay correct as
  // posts/articles are created, instead of being fixed mock values.
  const hashtagStats = useMemo(
    () => aggregateHashtags(allPosts, publishedArticles),
    [allPosts, publishedArticles]
  );

  const trends = useMemo<TrendTopic[]>(
    () => buildHashtagTrends(allPosts, publishedArticles),
    [allPosts, publishedArticles]
  );

  const getHashtagFeed = useCallback(
    (tag: string) => hashtagFeedFrom(allPosts, publishedArticles, tag),
    [allPosts, publishedArticles]
  );

  const knownUsers = useMemo<UserProfile[]>(
    () =>
      collectKnownUsers({
        currentUser,
        suggestedUsers,
        allPosts,
        publishedArticles,
        notifications,
      }),
    [allPosts, currentUser, notifications, publishedArticles, suggestedUsers]
  );

  const findUserByHandle = useCallback(
    (handle: string) => findUserByHandleIn(knownUsers, handle),
    [knownUsers]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return {
    exploreQuery,
    setExploreQuery,
    followingIds,
    getRepliesForPost,
    getPostById,
    getArticleById,
    getVideoById,
    searchPosts,
    searchArticles,
    hashtagStats,
    trends,
    getHashtagFeed,
    knownUsers,
    findUserByHandle,
    unreadNotificationsCount,
  };
}
