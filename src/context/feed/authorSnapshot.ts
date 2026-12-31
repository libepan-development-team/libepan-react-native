import type { Article, NotificationItem, Post, UserProfile } from '@/types/sns';

/**
 * After a profile edit, already-loaded items embed a stale copy of the
 * author. These helpers swap in the fresh profile wherever the edited user
 * appears as an author/actor, preserving the original object shapes.
 */

type WithAuthor = { authorId: string; author: UserProfile };

function withFreshAuthor<T extends WithAuthor>(item: T, updated: UserProfile): T {
  return item.authorId === updated.id ? { ...item, author: { ...updated } } : item;
}

export function applyAuthorSnapshotToPosts(posts: Post[], updated: UserProfile): Post[] {
  return posts.map((post) => {
    const next = withFreshAuthor(post, updated);
    return post.article ? { ...next, article: withFreshAuthor(post.article, updated) } : next;
  });
}

export function applyAuthorSnapshotToArticles(
  articles: Article[],
  updated: UserProfile
): Article[] {
  return articles.map((article) => withFreshAuthor(article, updated));
}

export function applyAuthorSnapshotToNotifications(
  items: NotificationItem[],
  updated: UserProfile
): NotificationItem[] {
  return items.map((item) => ({
    ...item,
    actor: item.actor.id === updated.id ? { ...updated } : item.actor,
    post: item.post ? withFreshAuthor(item.post, updated) : item.post,
  }));
}
