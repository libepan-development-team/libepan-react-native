import { Platform } from 'react-native';

/**
 * Bookmark folders (X-style): named folders a bookmarked post can be filed
 * into, one folder per post. This is viewer-local organization, so it lives
 * outside the repositories until Supabase lands: web persists to
 * localStorage, native keeps it in memory for the session, matching how
 * drafts and search history are stored today.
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

const STORAGE_KEY = 'libepan:bookmark-folders:v1';

const EMPTY_STATE: BookmarkFolderState = { folders: [], assignments: {} };

let memoryState: BookmarkFolderState | null = null;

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

export function loadBookmarkFolderState(): BookmarkFolderState {
  if (memoryState) return memoryState;
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return EMPTY_STATE;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed: unknown = JSON.parse(raw);
    if (!isBookmarkFolderState(parsed)) return EMPTY_STATE;
    memoryState = pruneAssignments(parsed);
    return memoryState;
  } catch {
    return EMPTY_STATE;
  }
}

export function saveBookmarkFolderState(state: BookmarkFolderState): void {
  memoryState = state;
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full/blocked: the in-memory copy still covers this session.
  }
}
