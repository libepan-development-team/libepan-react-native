import type { PostMedia, ReplyScope } from '@/types/sns';
import {
  normalizeLocalScope,
  readLocalRaw,
  removeLocalRaw,
  scopedStorageKey,
  writeLocalRaw,
  type LocalScope,
} from '@/utils/scopedLocalStorage';

/**
 * Local compose drafts (multiple, X-style), stored per profile (see
 * scopedLocalStorage) so switching profiles or accounts never exposes
 * another profile's unpublished drafts. Web persists to localStorage;
 * native keeps them in memory for the session.
 *
 * Storage history:
 * - v1 (`libepan:compose-draft:v1`): a single draft object, no id.
 * - v2 (`libepan:compose-drafts:v2`): an array of drafts with ids,
 *   newest first, shared device-wide.
 * - v3 (`libepan:compose-drafts:v3:<profileId>`): the same array, keyed
 *   by profile. The shared v1/v2 keys are claimed once by the first
 *   signed-in profile that loads drafts and removed only after the
 *   per-profile copy succeeds, so an upgrade never loses drafts and a
 *   deleted draft never resurrects from a legacy key.
 *
 * Drafts never leave the device and are never sent to the backend until
 * the user posts them, so this carries no schema or RLS impact.
 */
export interface ComposeDraft {
  id: string;
  content: string;
  pollOptions: string[] | null;
  pollDurationHours: number;
  replyToPostId?: string;
  quoteOfPostId?: string;
  replyScope?: ReplyScope;
  /** Attached photos (local URIs). Absent in drafts saved before photos existed. */
  media?: PostMedia[];
  savedAt: number;
}

/** Oldest drafts beyond this cap are dropped when a new one is saved. */
export const MAX_COMPOSE_DRAFTS = 50;

const LEGACY_V1_STORAGE_KEY = 'libepan:compose-draft:v1';
const LEGACY_V2_STORAGE_KEY = 'libepan:compose-drafts:v2';
const STORAGE_KEY = 'libepan:compose-drafts:v3';
/** Deterministic id for the migrated v1 draft, so reloads don't duplicate it. */
const LEGACY_DRAFT_ID = 'legacy-v1';

const memoryDraftsByScope = new Map<string, ComposeDraft[]>();
let legacyClaimedBy: string | null = null;

export function createComposeDraftId(): string {
  return `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

const REPLY_SCOPES: ReplyScope[] = ['everyone', 'following', 'verified'];

function boundedString(value: unknown, maxLength: number): string | undefined {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength
    ? value
    : undefined;
}

function sanitizeMedia(value: unknown): PostMedia[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const media: PostMedia[] = [];
  for (const item of value) {
    if (media.length >= 4) break;
    if (typeof item !== 'object' || item === null) continue;
    const candidate = item as Partial<PostMedia>;
    const id = boundedString(candidate.id, 200);
    // A data: URL photo can be megabytes; keep the draft text even if an
    // oversized attachment has to be dropped while sanitizing.
    const url = boundedString(candidate.url, 2_000_000);
    if (!id || !url) continue;
    const accentColors =
      Array.isArray(candidate.accentColors) &&
      candidate.accentColors.length === 2 &&
      candidate.accentColors.every((color) => typeof color === 'string' && color.length <= 32)
        ? (candidate.accentColors as [string, string])
        : (['#2A2A2A', '#111111'] as [string, string]);
    media.push({
      id,
      type: 'image',
      url,
      accentColors,
      caption: typeof candidate.caption === 'string' ? candidate.caption.slice(0, 500) : '',
      aspectRatio:
        typeof candidate.aspectRatio === 'number' &&
        Number.isFinite(candidate.aspectRatio) &&
        candidate.aspectRatio > 0
          ? candidate.aspectRatio
          : 16 / 10,
      altText: typeof candidate.altText === 'string' ? candidate.altText.slice(0, 1000) : '',
    });
  }
  return media.length > 0 ? media : undefined;
}

/**
 * Validate one stored draft field by field. Local storage is user-writable
 * (and may hold drafts from older app versions), so nothing here is
 * trusted: malformed fields are dropped or defaulted instead of crashing
 * the composer, and the text is preserved whenever it is readable.
 */
function sanitizeDraft(value: unknown, fallbackId: string): ComposeDraft | null {
  if (typeof value !== 'object' || value === null) return null;
  const draft = value as Partial<ComposeDraft>;
  if (typeof draft.content !== 'string' || draft.content.length > 2000) return null;

  const pollOptions =
    Array.isArray(draft.pollOptions) &&
    draft.pollOptions.length >= 2 &&
    draft.pollOptions.length <= 4 &&
    draft.pollOptions.every((option) => typeof option === 'string' && option.length <= 100)
      ? draft.pollOptions
      : null;

  return {
    id: boundedString(draft.id, 100) ?? fallbackId,
    content: draft.content,
    pollOptions,
    pollDurationHours:
      typeof draft.pollDurationHours === 'number' &&
      Number.isFinite(draft.pollDurationHours) &&
      draft.pollDurationHours > 0
        ? draft.pollDurationHours
        : 24,
    replyToPostId: boundedString(draft.replyToPostId, 200),
    quoteOfPostId: boundedString(draft.quoteOfPostId, 200),
    replyScope:
      draft.replyScope && REPLY_SCOPES.includes(draft.replyScope) ? draft.replyScope : undefined,
    media: sanitizeMedia(draft.media),
    savedAt:
      typeof draft.savedAt === 'number' && Number.isFinite(draft.savedAt) && draft.savedAt > 0
        ? draft.savedAt
        : 0,
  };
}

function normalizeDrafts(drafts: ComposeDraft[]): ComposeDraft[] {
  const seen = new Set<string>();
  return drafts
    .filter((draft) => {
      if (seen.has(draft.id)) return false;
      seen.add(draft.id);
      return true;
    })
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_COMPOSE_DRAFTS);
}

/** Persists under the profile's key. Returns false if the write failed. */
function persistDrafts(scope: string, drafts: ComposeDraft[]): boolean {
  memoryDraftsByScope.set(scope, drafts);
  const key = scopedStorageKey(STORAGE_KEY, scope);
  if (drafts.length === 0) {
    removeLocalRaw(key);
    return true;
  }
  // blob: URLs die with the page; the in-memory copy keeps them for
  // this session, the persisted copy drops them.
  const persistable = drafts.map((draft) => ({
    ...draft,
    media: draft.media?.filter((item) => item.url && !item.url.startsWith('blob:')),
  }));
  // Storage full/blocked: the in-memory copy still covers this session.
  return writeLocalRaw(key, JSON.stringify(persistable));
}

function parseDraftList(raw: string): ComposeDraft[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return normalizeDrafts(
      parsed
        .map((item, index) => sanitizeDraft(item, `recovered-${index}`))
        .filter((draft): draft is ComposeDraft => draft !== null)
    );
  } catch {
    return null;
  }
}

/** Reads the pre-scoping shared drafts (v2 list, else the v1 single). */
function readLegacyDrafts(): ComposeDraft[] | null {
  const v2Raw = readLocalRaw(LEGACY_V2_STORAGE_KEY);
  if (v2Raw !== null) {
    const drafts = parseDraftList(v2Raw);
    if (drafts) return drafts;
    // Corrupt v2 falls through to the legacy single draft below.
  }
  const v1Raw = readLocalRaw(LEGACY_V1_STORAGE_KEY);
  if (v1Raw !== null) {
    try {
      const legacy = sanitizeDraft(JSON.parse(v1Raw) as unknown, LEGACY_DRAFT_ID);
      return legacy ? [{ ...legacy, id: LEGACY_DRAFT_ID }] : [];
    } catch {
      return [];
    }
  }
  return v2Raw !== null ? [] : null;
}

export function loadComposeDrafts(scope: LocalScope): ComposeDraft[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  // The in-memory copy is at least as fresh and keeps photo URIs that
  // cannot be persisted (web blob: URLs die with the page anyway).
  const cached = memoryDraftsByScope.get(profileId);
  if (cached) return [...cached];

  const raw = readLocalRaw(scopedStorageKey(STORAGE_KEY, profileId));
  if (raw !== null) {
    // Corrupt per-profile data reads as "no drafts" instead of crashing
    // compose, and never falls back to the shared legacy keys.
    const drafts = parseDraftList(raw) ?? [];
    memoryDraftsByScope.set(profileId, drafts);
    return [...drafts];
  }

  // No per-profile drafts yet: claim the pre-scoping shared drafts,
  // unless another profile already claimed them this session and the
  // copy could not be persisted.
  if (legacyClaimedBy && legacyClaimedBy !== profileId) {
    memoryDraftsByScope.set(profileId, []);
    return [];
  }
  const legacyDrafts = readLegacyDrafts();
  if (legacyDrafts === null) {
    memoryDraftsByScope.set(profileId, []);
    return [];
  }
  if (persistDrafts(profileId, legacyDrafts)) {
    // The per-profile copy is authoritative now (including "no
    // drafts"), so the shared keys must not come back for anyone.
    removeLocalRaw(LEGACY_V2_STORAGE_KEY);
    removeLocalRaw(LEGACY_V1_STORAGE_KEY);
  } else {
    legacyClaimedBy = profileId;
  }
  return [...legacyDrafts];
}

/** Insert or replace one draft (by id), newest first. Returns the full list. */
export function upsertComposeDraft(scope: LocalScope, draft: ComposeDraft): ComposeDraft[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  const current = loadComposeDrafts(profileId);
  const next = normalizeDrafts([draft, ...current.filter((item) => item.id !== draft.id)]);
  persistDrafts(profileId, next);
  return [...next];
}

/** Remove one draft by id; every other draft is left untouched. */
export function removeComposeDraft(scope: LocalScope, id: string): ComposeDraft[] {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return [];
  const next = loadComposeDrafts(profileId).filter((draft) => draft.id !== id);
  persistDrafts(profileId, next);
  return [...next];
}
