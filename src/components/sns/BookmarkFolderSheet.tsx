import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { MAX_FOLDER_NAME_LENGTH, type BookmarkFolder } from '@/utils/bookmarkFolders';

import { AppIcon } from './AppIcon';
import { showToast } from './Toast';

function SheetShell({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.overlay }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.background }]}
            onPress={() => undefined}>
            <View style={[styles.grabber, { backgroundColor: theme.borderStrong }]} />
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface BookmarkFolderSheetProps {
  visible: boolean;
  post: Post;
  /** Bookmarks the post first when it is not bookmarked yet. */
  onBookmark?: () => void;
  onClose: () => void;
}

/**
 * Bottom sheet to file a bookmarked post into a folder (X-style), create a
 * folder inline, or take the post back out to the unfiled list.
 */
export function BookmarkFolderSheet({ visible, post, onBookmark, onClose }: BookmarkFolderSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { bookmarkFolders, bookmarkFolderAssignments, createBookmarkFolder, setPostBookmarkFolder } =
    useFeed();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const currentFolderId = bookmarkFolderAssignments[post.id] ?? null;

  const openKey = visible ? post.id : null;
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null);
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (openKey) {
      setCreating(false);
      setNewName('');
    }
  }

  const fileInto = (folder: BookmarkFolder) => {
    if (!post.viewerState.bookmarked) onBookmark?.();
    setPostBookmarkFolder(post.id, folder.id);
    showToast(t('bookmarks.movedToFolder', { name: folder.name }));
    onClose();
  };

  const createAndFile = () => {
    const folder = createBookmarkFolder(newName);
    if (folder) fileInto(folder);
  };

  const unfile = () => {
    setPostBookmarkFolder(post.id, null);
    onClose();
  };

  return (
    <SheetShell visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {t('bookmarks.addToFolder')}
        </Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {bookmarkFolders.map((folder) => {
          const selected = folder.id === currentFolderId;
          return (
            <Pressable
              key={folder.id}
              onPress={() => fileInto(folder)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: theme.border },
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <AppIcon
                name="folder"
                size={IconSize.medium}
                color={selected ? theme.accent : theme.textSecondary}
              />
              <Text
                style={[styles.rowLabel, { color: theme.text }, selected && styles.rowLabelSelected]}
                numberOfLines={1}>
                {folder.name}
              </Text>
              {selected && <AppIcon name="check" size={IconSize.small} color={theme.accent} />}
            </Pressable>
          );
        })}
        {currentFolderId && (
          <Pressable
            onPress={unfile}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: theme.border },
              pressed && { backgroundColor: theme.backgroundElement },
            ]}>
            <AppIcon name="bookmark" size={IconSize.medium} color={theme.textSecondary} />
            <Text style={[styles.rowLabel, { color: theme.text }]} numberOfLines={1}>
              {t('bookmarks.removeFromFolder')}
            </Text>
          </Pressable>
        )}
        {creating ? (
          <View style={styles.createRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder={t('bookmarks.folderNamePlaceholder')}
              placeholderTextColor={theme.textTertiary}
              maxLength={MAX_FOLDER_NAME_LENGTH}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={createAndFile}
              style={[
                styles.nameInput,
                {
                  color: theme.text,
                  borderColor: theme.borderStrong,
                  backgroundColor: theme.backgroundElement,
                },
              ]}
            />
            <Pressable
              onPress={createAndFile}
              disabled={!newName.trim()}
              accessibilityRole="button"
              accessibilityState={{ disabled: !newName.trim() }}
              style={({ pressed }) => [
                styles.createButton,
                {
                  backgroundColor: theme.accent,
                  opacity: !newName.trim() ? 0.4 : pressed ? Motion.pressedOpacity : 1,
                },
              ]}>
              <Text style={[styles.createButtonText, { color: theme.inverseText }]}>
                {t('bookmarks.createFolder')}
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setCreating(true)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: theme.backgroundElement },
            ]}>
            <AppIcon name="add" size={IconSize.medium} color={theme.accent} />
            <Text style={[styles.rowLabel, { color: theme.accent }]} numberOfLines={1}>
              {t('bookmarks.newFolder')}
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </SheetShell>
  );
}

export interface BookmarkFolderEditorSheetProps {
  visible: boolean;
  /** Folder to rename/delete, or null to create a new one. */
  folder: BookmarkFolder | null;
  onClose: () => void;
  /** Called with the folder after a successful create. */
  onCreated?: (folder: BookmarkFolder) => void;
}

/**
 * Create a folder, or rename / delete an existing one. Deleting keeps the
 * bookmarks themselves (they become unfiled) and offers Undo via toast.
 */
export function BookmarkFolderEditorSheet({
  visible,
  folder,
  onClose,
  onCreated,
}: BookmarkFolderEditorSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { createBookmarkFolder, renameBookmarkFolder, deleteBookmarkFolder } = useFeed();
  const [name, setName] = useState('');

  const openKey = visible ? (folder?.id ?? 'new') : null;
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null);
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (openKey) setName(folder?.name ?? '');
  }

  const canSave = name.trim().length > 0 && name.trim() !== folder?.name;

  const save = () => {
    if (!canSave) return;
    if (folder) {
      renameBookmarkFolder(folder.id, name);
    } else {
      const created = createBookmarkFolder(name);
      if (created) onCreated?.(created);
    }
    onClose();
  };

  const remove = () => {
    if (!folder) return;
    const undo = deleteBookmarkFolder(folder.id);
    showToast(t('bookmarks.folderDeleted', { name: folder.name }), {
      label: t('common.undo'),
      durationMs: 6000,
      onPress: undo,
    });
    onClose();
  };

  return (
    <SheetShell visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {folder ? t('bookmarks.editFolder') : t('bookmarks.newFolder')}
        </Text>
      </View>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('bookmarks.folderNamePlaceholder')}
        placeholderTextColor={theme.textTertiary}
        maxLength={MAX_FOLDER_NAME_LENGTH}
        autoFocus={!folder}
        returnKeyType="done"
        onSubmitEditing={save}
        style={[
          styles.nameInput,
          styles.editorInput,
          {
            color: theme.text,
            borderColor: theme.borderStrong,
            backgroundColor: theme.backgroundElement,
          },
        ]}
      />
      <Pressable
        onPress={save}
        disabled={!canSave}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSave }}
        style={({ pressed }) => [
          styles.primaryButton,
          {
            backgroundColor: theme.accent,
            opacity: !canSave ? 0.4 : pressed ? Motion.pressedOpacity : 1,
          },
        ]}>
        <Text style={[styles.primaryButtonText, { color: theme.inverseText }]}>
          {folder ? t('common.save') : t('bookmarks.createFolder')}
        </Text>
      </Pressable>
      {folder && (
        <Pressable
          onPress={remove}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}>
          <AppIcon name="trash" size={IconSize.small} color={theme.like} />
          <Text style={[styles.deleteButtonText, { color: theme.like }]}>
            {t('bookmarks.deleteFolder')}
          </Text>
        </Pressable>
      )}
    </SheetShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    maxHeight: '88%',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  header: {
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  title: {
    ...Typography.title,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + Spacing.xs,
    paddingHorizontal: Spacing.xs,
    borderBottomWidth: Hairline,
  },
  rowLabel: {
    ...Typography.callout,
    flex: 1,
  },
  rowLabelSelected: {
    fontWeight: '600',
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
  },
  nameInput: {
    flex: 1,
    minHeight: TouchTarget + Spacing.xs,
    borderWidth: Hairline,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.md,
    ...Typography.callout,
  },
  editorInput: {
    flex: 0,
    marginTop: Spacing.sm,
  },
  createButton: {
    minHeight: TouchTarget + Spacing.xs,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  createButtonText: {
    ...Typography.bodyStrong,
  },
  primaryButton: {
    minHeight: TouchTarget + Spacing.xs,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  primaryButtonText: {
    ...Typography.bodyStrong,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget + Spacing.xs,
    borderRadius: Radius.pill,
    marginTop: Spacing.sm,
  },
  deleteButtonText: {
    ...Typography.bodyStrong,
  },
});
