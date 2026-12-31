import { useMemo } from 'react';

import type { UserProfile } from '@/types/sns';
import {
  findActiveToken,
  suggestHashtags,
  type ActiveToken,
  type HashtagStat,
} from '@/utils/hashtag';

export interface ComposeSelection {
  start: number;
  end: number;
}

interface UseComposeCompletionParams {
  content: string;
  selection: ComposeSelection;
  hashtagStats: HashtagStat[];
  knownUsers: UserProfile[];
  currentUserId?: string;
  /** Replace the editor text and move the cursor (parent also refocuses). */
  onApplyText: (next: string, cursor: number) => void;
}

/**
 * Hashtag / mention completion state for the composer: detects the token
 * being typed before the cursor and derives the suggestion lists.
 */
export function useComposeCompletion({
  content,
  selection,
  hashtagStats,
  knownUsers,
  currentUserId,
  onApplyText,
}: UseComposeCompletionParams) {
  const activeToken: ActiveToken | null = useMemo(
    () =>
      selection.start === selection.end ? findActiveToken(content, selection.start) : null,
    [content, selection]
  );

  const hashtagSuggestions = useMemo(() => {
    if (activeToken?.type !== 'hashtag') return [];
    return suggestHashtags(hashtagStats, activeToken.partial).filter(
      (stat) => stat.name !== activeToken.partial
    );
  }, [activeToken, hashtagStats]);

  const mentionSuggestions = useMemo(() => {
    if (activeToken?.type !== 'mention') return [];
    const partial = activeToken.partial.toLowerCase();
    return knownUsers
      .filter((user) => user.id !== currentUserId)
      .filter(
        (user) =>
          !partial ||
          user.handle.toLowerCase().includes(partial) ||
          user.displayName.toLowerCase().includes(partial)
      )
      .slice(0, 6);
  }, [activeToken, currentUserId, knownUsers]);

  const applyCompletion = (insert: string) => {
    if (!activeToken) return;
    const next =
      content.slice(0, activeToken.start) + insert + content.slice(activeToken.end);
    const cursor = activeToken.start + insert.length;
    onApplyText(next, cursor);
  };

  const showSuggestions =
    (activeToken?.type === 'hashtag' && hashtagSuggestions.length > 0) ||
    (activeToken?.type === 'mention' && mentionSuggestions.length > 0);

  return {
    activeToken,
    hashtagSuggestions,
    mentionSuggestions,
    showSuggestions,
    applyCompletion,
  };
}
