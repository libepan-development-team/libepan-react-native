import { Platform } from 'react-native';

import type { ReplyScope } from '@/types/sns';

/**
 * Local compose draft. Web persists to localStorage; native keeps it in
 * memory for the session, matching how app settings are stored today
 * (no AsyncStorage dependency in the project yet).
 */
export interface ComposeDraft {
  content: string;
  pollOptions: string[] | null;
  pollDurationHours: number;
  replyToPostId?: string;
  quoteOfPostId?: string;
  replyScope?: ReplyScope;
  savedAt: number;
}

const STORAGE_KEY = 'libepan:compose-draft:v1';

let memoryDraft: ComposeDraft | null = null;

function isComposeDraft(value: unknown): value is ComposeDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Partial<ComposeDraft>;
  return (
    typeof draft.content === 'string' &&
    (draft.pollOptions === null ||
      (Array.isArray(draft.pollOptions) &&
        draft.pollOptions.every((option) => typeof option === 'string'))) &&
    typeof draft.pollDurationHours === 'number'
  );
}

export function loadComposeDraft(): ComposeDraft | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return memoryDraft;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isComposeDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveComposeDraft(draft: ComposeDraft): void {
  memoryDraft = draft;
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Storage full/blocked: the in-memory copy still covers this session.
  }
}

export function clearComposeDraft(): void {
  memoryDraft = null;
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing else to do; the draft is gone from memory either way.
  }
}
