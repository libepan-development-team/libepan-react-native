import { useCallback, useRef, useState } from 'react';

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
export function useBookmarkFolders() {
  const [state, setState] = useState<BookmarkFolderState>(() => loadBookmarkFolderState());
  // Actions read through a ref so chained calls in one tick (create a folder,
  // then file a post into it) see each other's writes.
  const stateRef = useRef(state);

  const update = useCallback((next: BookmarkFolderState) => {
    stateRef.current = next;
    saveBookmarkFolderState(next);
    setState(next);
  }, []);

  const createBookmarkFolder = useCallback(
    (name: string): BookmarkFolder | null => {
      const state = stateRef.current;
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
    [update]
  );

  const renameBookmarkFolder = useCallback(
    (folderId: string, name: string) => {
      const state = stateRef.current;
      const trimmed = name.trim().slice(0, MAX_FOLDER_NAME_LENGTH);
      if (!trimmed) return;
      update({
        ...state,
        folders: state.folders.map((folder) =>
          folder.id === folderId ? { ...folder, name: trimmed } : folder
        ),
      });
    },
    [update]
  );

  const deleteBookmarkFolder = useCallback(
    (folderId: string): (() => void) => {
      const state = stateRef.current;
      const snapshot = state;
      update({
        folders: state.folders.filter((folder) => folder.id !== folderId),
        assignments: Object.fromEntries(
          Object.entries(state.assignments).filter(([, id]) => id !== folderId)
        ),
      });
      return () => update(snapshot);
    },
    [update]
  );

  const setPostBookmarkFolder = useCallback(
    (postId: string, folderId: string | null) => {
      const state = stateRef.current;
      if (folderId && !state.folders.some((folder) => folder.id === folderId)) return;
      const assignments = { ...state.assignments };
      if (folderId) {
        assignments[postId] = folderId;
      } else {
        delete assignments[postId];
      }
      update({ ...state, assignments });
    },
    [update]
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
