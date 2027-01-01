import type { NotificationItem, NotificationType, Post, UserProfile } from '@/types/sns';

/**
 * A row in the notification list. Repeated reactions to the same post
 * (likes / reposts) and bursts of new followers collapse into one group,
 * the way X and Instagram keep a busy post from flooding the list.
 * Replies and mentions always stay individual: their text is the point.
 */
export interface NotificationGroup {
  /** Stable list key, derived from the newest item in the group. */
  id: string;
  type: NotificationType;
  /** Distinct actors, newest first. */
  actors: UserProfile[];
  /** The post reacted to (absent for follows). */
  post?: Post;
  /** Timestamp of the newest notification in the group. */
  createdAt: string;
  /** True only when every notification in the group has been read. */
  read: boolean;
  /** How many raw notifications collapsed into this row. */
  count: number;
}

/**
 * Reactions to one post group together for a week after the newest one;
 * a like arriving later starts a fresh row instead of resurfacing old
 * names. Follows group within a day, matching a "new followers" burst.
 */
const GROUP_WINDOW_MS: Partial<Record<NotificationType, number>> = {
  like: 7 * 24 * 60 * 60 * 1000,
  repost: 7 * 24 * 60 * 60 * 1000,
  follow: 24 * 60 * 60 * 1000,
};

function groupKey(item: NotificationItem): string | null {
  if (item.type === 'follow') return 'follow';
  if ((item.type === 'like' || item.type === 'repost') && item.post) {
    return `${item.type}:${item.post.id}`;
  }
  return null;
}

/**
 * Collapse `items` into display groups, newest group first. Input order
 * does not matter; items are sorted by time before grouping so each
 * group's actors and timestamp come from its newest notification.
 */
export function groupNotifications(items: readonly NotificationItem[]): NotificationGroup[] {
  const sorted = [...items].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
  const groups: NotificationGroup[] = [];
  // Open (still joinable) group per key. Only the newest group for a key
  // can accept members; once one falls outside its window, the next
  // matching item opens a new group in its place.
  const open = new Map<string, NotificationGroup>();

  for (const item of sorted) {
    const key = groupKey(item);
    const candidate = key ? open.get(key) : undefined;
    const windowMs = GROUP_WINDOW_MS[item.type];
    if (
      key &&
      candidate &&
      windowMs !== undefined &&
      Date.parse(candidate.createdAt) - Date.parse(item.createdAt) <= windowMs
    ) {
      if (!candidate.actors.some((actor) => actor.id === item.actor.id)) {
        candidate.actors.push(item.actor);
      }
      candidate.read = candidate.read && item.read;
      candidate.count += 1;
      continue;
    }

    const group: NotificationGroup = {
      id: item.id,
      type: item.type,
      actors: [item.actor],
      post: item.post,
      createdAt: item.createdAt,
      read: item.read,
      count: 1,
    };
    groups.push(group);
    if (key) open.set(key, group);
  }

  return groups;
}
