import {
  articleMatchesHashtag,
  normalizeHashtagKey,
  parseHashtagQuery,
  postMatchesHashtag,
} from '@/utils/hashtag';
import type { Article, NotificationItem, Post, UserProfile } from '@/types/sns';

/**
 * Pure derivations over the loaded feed data. Kept free of React state so
 * the memoization wrappers in useFeedSelectors stay thin.
 */

export function followingIdsFrom(suggestedUsers: UserProfile[]): ReadonlySet<string> {
  const set = new Set<string>();
  for (const user of suggestedUsers) {
    if (user.isFollowing) {
      set.add(user.id);
    }
  }
  return set;
}

export function repliesForPost(allPosts: Post[], postId: string): Post[] {
  return allPosts
    .filter((p) => p.replyToPostId === postId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export function searchPostsIn(allPosts: Post[], query: string): Post[] {
  const hashtag = parseHashtagQuery(query);
  if (hashtag) {
    return allPosts
      .filter((p) => postMatchesHashtag(p, hashtag.key))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return allPosts
      .filter((p) => !p.replyToPostId)
      .sort((a, b) => b.stats.likes - a.stats.likes);
  }
  return allPosts
    .filter((p) => {
      const text = [
        p.content,
        p.author.displayName,
        p.author.handle,
        p.article?.title ?? '',
        p.article?.subtitle ?? '',
        ...p.hashtags,
        ...p.topics,
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(normalized);
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function searchArticlesIn(publishedArticles: Article[], query: string): Article[] {
  const hashtag = parseHashtagQuery(query);
  if (hashtag) {
    return publishedArticles.filter((a) => articleMatchesHashtag(a, hashtag.key));
  }
  const normalized = query.trim().toLowerCase();
  if (!normalized) return publishedArticles;
  return publishedArticles.filter((a) =>
    `${a.title} ${a.subtitle} ${a.body} ${a.author.displayName} ${a.tags.join(' ')}`
      .toLowerCase()
      .includes(normalized)
  );
}

export function hashtagFeedFrom(
  allPosts: Post[],
  publishedArticles: Article[],
  tag: string
): { posts: Post[]; articles: Article[] } {
  const key = normalizeHashtagKey(tag);
  const posts = allPosts.filter((p) => postMatchesHashtag(p, key));
  // An article already shown via its timeline share post is not repeated.
  const sharedArticleIds = new Set(
    posts.map((p) => p.articleId).filter((id): id is string => Boolean(id))
  );
  return {
    posts,
    articles: publishedArticles.filter(
      (a) => articleMatchesHashtag(a, key) && !sharedArticleIds.has(a.id)
    ),
  };
}

export function collectKnownUsers({
  currentUser,
  suggestedUsers,
  allPosts,
  publishedArticles,
  notifications,
}: {
  currentUser: UserProfile | null;
  suggestedUsers: UserProfile[];
  allPosts: Post[];
  publishedArticles: Article[];
  notifications: NotificationItem[];
}): UserProfile[] {
  const byId = new Map<string, UserProfile>();
  const add = (user: UserProfile | null | undefined) => {
    if (user && !byId.has(user.id)) byId.set(user.id, user);
  };
  add(currentUser);
  for (const user of suggestedUsers) add(user);
  for (const post of allPosts) {
    add(post.author);
    add(post.repostedBy);
    add(post.quote?.author);
  }
  for (const article of publishedArticles) add(article.author);
  for (const item of notifications) add(item.actor);
  return Array.from(byId.values());
}

export function findUserByHandleIn(
  knownUsers: UserProfile[],
  handle: string
): UserProfile | null {
  const normalized = handle.replace(/^[@\uFF20]/, '').toLowerCase();
  return knownUsers.find((user) => user.handle.toLowerCase() === normalized) ?? null;
}
