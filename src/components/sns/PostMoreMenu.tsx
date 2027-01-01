import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { DELETE_UNDO_WINDOW_MS } from '@/context/feed/usePostActions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';

import { AnchoredMenuButton } from './AnchoredMenu';
import { AppIcon, type AppIconName } from './AppIcon';
import { BookmarkFolderSheet } from './BookmarkFolderSheet';
import { ReportSheet } from './ReportSheet';
import { showToast } from './Toast';
import { useSafetyConfirm } from './useSafetyConfirm';

export interface PostMoreMenuProps {
  post: Post;
  /** Generic actions shown for any post (timeline cards pass these). */
  onReply?: () => void;
  onRepost?: () => void;
  onBookmark?: () => void;
  onShare?: () => void;
  /**
   * Called after the post is deleted, or its author is blocked/muted
   * (e.g. leave the detail screen, where the post no longer exists).
   */
  onDeleted?: () => void;
}

interface MenuItem {
  id: string;
  title: string;
  icon: AppIconName;
  sfSymbol: Extract<NonNullable<MenuAction['image']>, string>;
  destructive?: boolean;
  run: () => void;
}

/**
 * The "…" menu for a post. Own posts get edit / pin / delete on top of the
 * generic actions. Native uses the platform menu (SwiftUI / Compose); web,
 * where MenuView actions do not fire, gets an anchored dropdown instead.
 */
export function PostMoreMenu({
  post,
  onReply,
  onRepost,
  onBookmark,
  onShare,
  onDeleted,
}: PostMoreMenuProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser, deletePost, togglePinPost, blockedUserIds, mutedUserIds } = useFeed();
  const { confirmBlock, confirmMute, unblockWithToast, unmuteWithToast } = useSafetyConfirm();
  const [reportOpen, setReportOpen] = useState(false);
  const [folderSheetOpen, setFolderSheetOpen] = useState(false);

  const isOwn = currentUser?.id === post.authorId;

  // No confirmation dialog: the post disappears at once and a toast offers
  // Undo for a few seconds before the deletion is committed (Gmail-style).
  const confirmDelete = () => {
    void (async () => {
      const undo = await deletePost(post.id);
      if (!undo) return;
      onDeleted?.();
      showToast(t(post.replyToPostId ? 'post.replyDeleted' : 'post.deleted'), {
        label: t('common.undo'),
        durationMs: DELETE_UNDO_WINDOW_MS,
        onPress: undo,
      });
    })();
  };

  const items: MenuItem[] = [];
  if (isOwn) {
    items.push({
      id: 'edit',
      title: t('post.editPost'),
      icon: 'edit',
      sfSymbol: 'pencil',
      run: () => router.push({ pathname: '/compose', params: { editPost: post.id } }),
    });
    if (!post.replyToPostId) {
      items.push({
        id: 'pin',
        title: post.pinned ? t('post.unpinFromProfile') : t('post.pinToProfile'),
        icon: post.pinned ? 'pinFilled' : 'pin',
        sfSymbol: post.pinned ? 'pin.slash' : 'pin',
        run: () => void togglePinPost(post.id),
      });
    }
  }
  if (onReply) {
    items.push({
      id: 'reply',
      title: t('compose.submitReply'),
      icon: 'reply',
      sfSymbol: 'bubble.left',
      run: onReply,
    });
  }
  if (onRepost) {
    items.push({
      id: 'repost',
      title: post.viewerState.reposted ? t('post.undoRepost') : t('post.repost'),
      icon: 'repost',
      sfSymbol: 'arrow.2.squarepath',
      run: onRepost,
    });
  }
  if (onBookmark) {
    items.push({
      id: 'bookmark',
      title: post.viewerState.bookmarked ? t('post.removeBookmark') : t('post.bookmark'),
      icon: post.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark',
      sfSymbol: post.viewerState.bookmarked ? 'bookmark.fill' : 'bookmark',
      run: onBookmark,
    });
    items.push({
      id: 'bookmark-folder',
      title: t('bookmarks.addToFolder'),
      icon: 'folder',
      sfSymbol: 'folder',
      run: () => setFolderSheetOpen(true),
    });
  }
  if (onShare) {
    items.push({
      id: 'share',
      title: t('common.share'),
      icon: 'share',
      sfSymbol: 'square.and.arrow.up',
      run: onShare,
    });
  }
  if (!isOwn) {
    // Safety actions for other people's posts (X-style order).
    const author = post.author;
    if (mutedUserIds.has(post.authorId)) {
      items.push({
        id: 'unmute',
        title: t('safety.unmuteUser', { handle: author.handle }),
        icon: 'mute',
        sfSymbol: 'speaker.wave.2',
        run: () => void unmuteWithToast(author),
      });
    } else {
      items.push({
        id: 'mute',
        title: t('safety.muteUser', { handle: author.handle }),
        icon: 'mute',
        sfSymbol: 'speaker.slash',
        run: () => confirmMute(author, onDeleted),
      });
    }
    if (blockedUserIds.has(post.authorId)) {
      items.push({
        id: 'unblock',
        title: t('safety.unblockUser', { handle: author.handle }),
        icon: 'block',
        sfSymbol: 'hand.raised.slash',
        run: () => void unblockWithToast(author),
      });
    } else {
      items.push({
        id: 'block',
        title: t('safety.blockUser', { handle: author.handle }),
        icon: 'block',
        sfSymbol: 'hand.raised',
        destructive: true,
        run: () => confirmBlock(author, onDeleted),
      });
    }
    items.push({
      id: 'report',
      title: t('safety.report'),
      icon: 'flag',
      sfSymbol: 'flag',
      run: () => setReportOpen(true),
    });
  }
  if (isOwn) {
    items.push({
      id: 'delete',
      title: t('post.deletePost'),
      icon: 'trash',
      sfSymbol: 'trash',
      destructive: true,
      run: confirmDelete,
    });
  }

  if (items.length === 0) return null;

  const trigger = (
    <View style={styles.trigger} accessibilityLabel={t('post.menu')}>
      <AppIcon name="more" size={IconSize.small} color={theme.textTertiary} />
    </View>
  );

  const menu =
    Platform.OS !== 'web' ? (
      <MenuView
        actions={items.map((item) => ({
          id: item.id,
          title: item.title,
          image: Platform.OS === 'ios' ? item.sfSymbol : undefined,
          attributes: item.destructive ? { destructive: true } : undefined,
        }))}
        onPressAction={({ nativeEvent }) => {
          items.find((item) => item.id === nativeEvent.event)?.run();
        }}>
        {trigger}
      </MenuView>
    ) : (
      <AnchoredMenuButton
        accessibilityLabel={t('post.menu')}
        align="right"
        placement="below"
        items={items.map((item) => ({
          id: item.id,
          title: item.title,
          icon: item.icon,
          destructive: item.destructive,
          onPress: item.run,
        }))}>
        {trigger}
      </AnchoredMenuButton>
    );

  return (
    <>
      {menu}
      <BookmarkFolderSheet
        visible={folderSheetOpen}
        post={post}
        onBookmark={onBookmark}
        onClose={() => setFolderSheetOpen(false)}
      />
      <ReportSheet
        visible={reportOpen}
        targetType="post"
        targetId={post.id}
        targetHandle={post.author.handle}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
});
