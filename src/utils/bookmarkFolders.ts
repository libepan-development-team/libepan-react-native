import {
  normalizeLocalScope,
  readLocalRaw,
  removeLocalRaw,
  scopedStorageKey,
  writeLocalRaw,
  type LocalScope,
} from './scopedLocalStorage';

/**
 * Bookmark folders (X-style): named folders a bookmarked post can be filed
 * into, one folder per post. This is viewer-local organization, stored
 * per profile (see scopedLocalStorage): web persists to localStorage,
 * native keeps it in memory for the session. The pre-scoping shared key
 * is claimed by the first signed-in profile that loads it.
 */
export interface BookmarkFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface BookmarkFolderState {
  folders: BookmarkFolder[];
  /** postId -> folderId. Posts absent here are unfiled. */
  assignments: Record<string, string>;
}

export const MAX_FOLDER_NAME_LENGTH = 40;

const STORAGE_KEY = 'libepan:bookmark-folders:v2';
const LEGACY_STORAGE_KEY = 'libepan:bookmark-folders:v1';

const EMPTY_STATE: BookmarkFolderState = { folders: [], assignments: {} };

const memoryStateByScope = new Map<string, BookmarkFolderState>();
let legacyClaimedBy: string | null = null;

function isBookmarkFolderState(value: unknown): value is BookmarkFolderState {
  if (typeof value !== 'object' || value === null) return false;
  const state = value as Partial<BookmarkFolderState>;
  return (
    Array.isArray(state.folders) &&
    state.folders.every(
      (folder) =>
        typeof folder === 'object' &&
        folder !== null &&
        typeof folder.id === 'string' &&
        typeof folder.name === 'string' &&
        typeof folder.createdAt === 'number'
    ) &&
    typeof state.assignments === 'object' &&
    state.assignments !== null &&
    Object.values(state.assignments).every((folderId) => typeof folderId === 'string')
  );
}

/** Drop assignments that point at folders which no longer exist. */
function pruneAssignments(state: BookmarkFolderState): BookmarkFolderState {
  const folderIds = new Set(state.folders.map((folder) => folder.id));
  const assignments = Object.fromEntries(
    Object.entries(state.assignments).filter(([, folderId]) => folderIds.has(folderId))
  );
  return { folders: state.folders, assignments };
}

function parse(raw: string | null): BookmarkFolderState | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isBookmarkFolderState(parsed) ? pruneAssignments(parsed) : null;
  } catch {
    return null;
  }
}

/** Persists under the profile's key. Returns false if the write failed. */
function persist(scope: string, state: BookmarkFolderState): boolean {
  memoryStateByScope.set(scope, state);
  return writeLocalRaw(scopedStorageKey(STORAGE_KEY, scope), JSON.stringify(state));
}

export function loadBookmarkFolderState(scope: LocalScope): BookmarkFolderState {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return EMPTY_STATE;
  const cached = memoryStateByScope.get(profileId);
  if (cached) return cached;

  const scopedRaw = readLocalRaw(scopedStorageKey(STORAGE_KEY, profileId));
  if (scopedRaw !== null) {
    const state = parse(scopedRaw) ?? EMPTY_STATE;
    memoryStateByScope.set(profileId, state);
    return state;
  }

  // No per-profile folders yet: claim the pre-scoping shared state,
  // unless another profile already claimed it this session and the
  // copy could not be persisted.
  if (legacyClaimedBy && legacyClaimedBy !== profileId) {
    memoryStateByScope.set(profileId, EMPTY_STATE);
    return EMPTY_STATE;
  }
  const legacyRaw = readLocalRaw(LEGACY_STORAGE_KEY);
  if (legacyRaw === null) {
    memoryStateByScope.set(profileId, EMPTY_STATE);
    return EMPTY_STATE;
  }
  const state = parse(legacyRaw);
  if (!state) {
    // Unreadable legacy data is left untouched rather than deleted;
    // it is never shown to any profile.
    memoryStateByScope.set(profileId, EMPTY_STATE);
    return EMPTY_STATE;
  }
  if (persist(profileId, state)) {
    removeLocalRaw(LEGACY_STORAGE_KEY);
  } else {
    legacyClaimedBy = profileId;
  }
  return state;
}

export function saveBookmarkFolderState(scope: LocalScope, state: BookmarkFolderState): void {
  const profileId = normalizeLocalScope(scope);
  if (!profileId) return;
  persist(profileId, state);
}
