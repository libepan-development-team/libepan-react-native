import type { Post } from '@/types/sns';

/**
 * Profile post order: the pinned post first, then newest first.
 * Returns a new array; the input is not mutated.
 */
export function sortProfilePosts(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}
