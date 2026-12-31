import { useCallback } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { FeedData } from './useFeedData';

type UseNotificationActionsParams = Pick<FeedData, 'currentUser' | 'setNotifications'> & {
  repos: DataRepositories;
};

/** Notification actions (the list itself lives in useFeedData). */
export function useNotificationActions({
  repos,
  currentUser,
  setNotifications,
}: UseNotificationActionsParams) {
  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    await repos.notifications.markAllRead(currentUser.id);
    const updated = await repos.notifications.getNotifications(currentUser.id);
    setNotifications(updated);
  }, [currentUser, repos, setNotifications]);

  return { markAllNotificationsRead };
}
