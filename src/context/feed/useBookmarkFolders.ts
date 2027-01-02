import { useCallback, useEffect, useRef, useState } from 'react';

import {
  loadBookmarkFolderState,
  MAX_FOLDER_NAME_LENGTH,
  saveBookmarkFolderState,
  type BookmarkFolder,
  type BookmarkFolderState,
} from '@/utils/bookmarkFolders';

/**
 * Bookmark-folder state: create / rename / delete folders and file posts
 * into them. Deleting a folder unfiles its posts (the bookmarks stay) and
 * resolves to an undo function, mirroring the post-delete undo pattern.
 */
export function useBookmarkFolders(profileId: string | null) {
  // Folders are per profile: the state carries its owner's id, and a
  // profile switch swaps in that profile's folders during render so
  // the previous profile's folders never flash on screen.
  const [scoped, setScoped] = useState<{ profileId: string | null; state: BookmarkFolderState }>(
    () => ({ profileId, state: loadBookmarkFolderState(profileId) })
  );
  if (scoped.profileId !== profileId) {
    setScoped({ profileId, state: loadBookmarkFolderState(profileId) });
  }
  const state =
    scoped.profileId === profileId ? scoped.state : loadBookmarkFolderState(profileId);

  // Actions read through refs so chained calls in one tick (create a
  // folder, then file a post into it) see each other's writes. The
  // refs are re-synced after every render and on every update.
  const stateRef = useRef(state);
  const profileIdRef = useRef(profileId);
  useEffect(() => {
    stateRef.current = state;
    profileIdRef.current = profileId;
  });

  const readCurrent = useCallback((): BookmarkFolderState => {
    // Right after a profile switch the refs may still hold the
    // previous profile's state; never act on that.
    return profileIdRef.current === profileId
      ? stateRef.current
      : loadBookmarkFolderState(profileId);
  }, [profileId]);

  const update = useCallback(
    (next: BookmarkFolderState) => {
      stateRef.current = next;
      profileIdRef.current = profileId;
      saveBookmarkFolderState(profileId, next);
      setScoped({ profileId, state: next });
    },
    [profileId]
  );

  const createBookmarkFolder = useCallback(
    (name: string): BookmarkFolder | null => {
      const state = readCurrent();
      const trimmed = name.trim().slice(0, MAX_FOLDER_NAME_LENGTH);
      if (!trimmed) return null;
      // Reuse an existing folder with the same name instead of duplicating it.
      const existing = state.folders.find(
        (folder) => folder.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) return existing;
      const folder: BookmarkFolder = {
        id: `folder-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        name: trimmed,
        createdAt: Date.now(),
      };
      update({ ...state, folders: [...state.folders, folder] });
      return folder;
    },
    [readCurrent, update]
  );

  const renameBookmarkFolder = useCallback(
    (folderId: string, name: string) => {
      const state = readCurrent();
      const trimmed = name.trim().slice(0, MAX_FOLDER_NAME_LENGTH);
      if (!trimmed) return;
      update({
        ...state,
        folders: state.folders.map((folder) =>
          folder.id === folderId ? { ...folder, name: trimmed } : folder
        ),
      });
    },
    [readCurrent, update]
  );

  const deleteBookmarkFolder = useCallback(
    (folderId: string): (() => void) => {
      const state = readCurrent();
      const snapshot = state;
      const ownerProfileId = profileId;
      update({
        folders: state.folders.filter((folder) => folder.id !== folderId),
        assignments: Object.fromEntries(
          Object.entries(state.assignments).filter(([, id]) => id !== folderId)
        ),
      });
      // Undo must not write one profile's folders into another's if
      // the profile switched while the toast was up.
      return () => {
        if (profileIdRef.current === ownerProfileId) update(snapshot);
      };
    },
    [profileId, readCurrent, update]
  );

  const setPostBookmarkFolder = useCallback(
    (postId: string, folderId: string | null) => {
      const state = readCurrent();
      if (folderId && !state.folders.some((folder) => folder.id === folderId)) return;
      const assignments = { ...state.assignments };
      if (folderId) {
        assignments[postId] = folderId;
      } else {
        delete assignments[postId];
      }
      update({ ...state, assignments });
    },
    [readCurrent, update]
  );

  return {
    bookmarkFolders: state.folders,
    bookmarkFolderAssignments: state.assignments,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    setPostBookmarkFolder,
  };
}
