import {
  articleMatchesHashtag,
  normalizeHashtagKey,
  parseHashtagQuery,
  postMatchesHashtag,
} from '@/utils/hashtag';
import { parseSearchQuery, type ParsedSearchQuery } from '@/utils/searchQuery';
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

function postSearchText(p: Post): string {
  return [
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
}

function matchesOperators(
  parsed: ParsedSearchQuery,
  item: {
    authorHandle: string;
    authorVerified: boolean;
    createdAt: string;
    likes: number;
    reposts: number;
    replies: number;
    hasMedia: boolean;
    hasPoll: boolean;
    isReply: boolean;
    mentions: string[];
    lang?: string;
  }
): boolean {
  if (
    parsed.fromHandles.length > 0 &&
    !parsed.fromHandles.includes(item.authorHandle.toLowerCase())
  ) {
    return false;
  }
  if (
    parsed.toHandles.length > 0 &&
    !parsed.toHandles.some((h) => item.mentions.some((m) => m.toLowerCase() === h))
  ) {
    return false;
  }
  const createdMs = Date.parse(item.createdAt);
  if (parsed.sinceMs !== undefined && createdMs < parsed.sinceMs) return false;
  if (parsed.untilMs !== undefined && createdMs >= parsed.untilMs) return false;
  if (parsed.minLikes !== undefined && item.likes < parsed.minLikes) return false;
  if (parsed.minReposts !== undefined && item.reposts < parsed.minReposts) return false;
  if (parsed.minReplies !== undefined && item.replies < parsed.minReplies) return false;
  if (parsed.lang && item.lang?.toLowerCase() !== parsed.lang) return false;
  const filterHit = (f: string) =>
    f === 'media'
      ? item.hasMedia
      : f === 'polls'
        ? item.hasPoll
        : f === 'replies'
          ? item.isReply
          : item.authorVerified;
  if (!parsed.filters.every(filterHit)) return false;
  if (parsed.excludedFilters.some(filterHit)) return false;
  return true;
}

export function searchPostsIn(allPosts: Post[], query: string): Post[] {
  const hashtag = parseHashtagQuery(query);
  if (hashtag) {
    return allPosts
      .filter((p) => postMatchesHashtag(p, hashtag.key))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  const parsed = parseSearchQuery(query);
  if (!parsed.hasOperators && parsed.terms.length === 0 && parsed.excludedTerms.length === 0) {
    return allPosts
      .filter((p) => !p.replyToPostId)
      .sort((a, b) => b.stats.likes - a.stats.likes);
  }
  return allPosts
    .filter((p) => {
      if (!parsed.hashtags.every((tag) => postMatchesHashtag(p, tag))) return false;
      if (
        !matchesOperators(parsed, {
          authorHandle: p.author.handle,
          authorVerified: p.author.verified,
          createdAt: p.createdAt,
          likes: p.stats.likes,
          reposts: p.stats.reposts,
          replies: p.stats.replies,
          hasMedia: p.media.length > 0,
          hasPoll: Boolean(p.poll),
          isReply: Boolean(p.replyToPostId),
          mentions: p.mentions,
          lang: p.language,
        })
      ) {
        return false;
      }
      const text = postSearchText(p);
      return (
        parsed.terms.every((term) => text.includes(term)) &&
        !parsed.excludedTerms.some((term) => text.includes(term))
      );
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function searchArticlesIn(publishedArticles: Article[], query: string): Article[] {
  const hashtag = parseHashtagQuery(query);
  if (hashtag) {
    return publishedArticles.filter((a) => articleMatchesHashtag(a, hashtag.key));
  }
  const parsed = parseSearchQuery(query);
  if (!parsed.hasOperators && parsed.terms.length === 0 && parsed.excludedTerms.length === 0) {
    return publishedArticles;
  }
  return publishedArticles.filter((a) => {
    if (!parsed.hashtags.every((tag) => articleMatchesHashtag(a, tag))) return false;
    if (
      !matchesOperators(parsed, {
        authorHandle: a.author.handle,
        authorVerified: a.author.verified,
        createdAt: a.publishedAt ?? a.createdAt,
        likes: a.stats.likes,
        reposts: a.stats.reposts,
        replies: a.stats.replies,
        // Articles have no media/poll/reply form; those filters exclude them.
        hasMedia: false,
        hasPoll: false,
        isReply: false,
        mentions: [],
      })
    ) {
      return false;
    }
    const text =
      `${a.title} ${a.subtitle} ${a.body} ${a.author.displayName} ${a.author.handle} ${a.tags.join(' ')}`.toLowerCase();
    return (
      parsed.terms.every((term) => text.includes(term)) &&
      !parsed.excludedTerms.some((term) => text.includes(term))
    );
  });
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
