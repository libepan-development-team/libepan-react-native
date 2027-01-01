import { useCallback, useMemo } from 'react';

import type { DataRepositories } from '@/services/repositories';
import type { Conversation, DirectMessage } from '@/types/sns';
import type { FeedData } from './useFeedData';

type UseMessageActionsParams = Pick<
  FeedData,
  'currentUser' | 'conversations' | 'setConversations'
> & {
  repos: DataRepositories;
};

export interface MessageThread {
  conversation: Conversation;
  messages: DirectMessage[];
}

/**
 * Direct-message actions (the inbox list itself lives in useFeedData).
 * Opening a thread marks it read and refreshes the inbox so unread
 * badges clear everywhere at once.
 */
export function useMessageActions({
  repos,
  currentUser,
  conversations,
  setConversations,
}: UseMessageActionsParams) {
  const unreadMessagesCount = useMemo(
    () => conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0),
    [conversations]
  );

  const refreshConversations = useCallback(async () => {
    if (!currentUser) return;
    setConversations(await repos.messages.getConversations(currentUser.id));
  }, [currentUser, repos, setConversations]);

  const loadMessageThread = useCallback(
    async (otherUserId: string): Promise<MessageThread | null> => {
      if (!currentUser || currentUser.id === otherUserId) return null;
      try {
        const conversation = await repos.messages.getOrCreateConversation(
          currentUser.id,
          otherUserId
        );
        const messages = await repos.messages.getMessages(currentUser.id, otherUserId);
        await repos.messages.markConversationRead(currentUser.id, otherUserId);
        await refreshConversations();
        return { conversation: { ...conversation, unreadCount: 0 }, messages };
      } catch {
        return null;
      }
    },
    [currentUser, refreshConversations, repos]
  );

  const sendDirectMessage = useCallback(
    async (otherUserId: string, content: string): Promise<DirectMessage | null> => {
      if (!currentUser || !content.trim()) return null;
      try {
        const message = await repos.messages.sendMessage(
          currentUser.id,
          otherUserId,
          content
        );
        await refreshConversations();
        return message;
      } catch {
        return null;
      }
    },
    [currentUser, refreshConversations, repos]
  );

  return { unreadMessagesCount, loadMessageThread, sendDirectMessage };
}
