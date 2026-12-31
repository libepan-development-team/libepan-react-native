import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import { router } from 'expo-router';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';

import { AnchoredMenuButton } from './AnchoredMenu';
import { AppIcon, type AppIconName } from './AppIcon';

export interface PostMoreMenuProps {
  post: Post;
  /** Generic actions shown for any post (timeline cards pass these). */
  onReply?: () => void;
  onRepost?: () => void;
  onBookmark?: () => void;
  onShare?: () => void;
  /** Called after the post is deleted (e.g. leave the detail screen). */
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
  const { currentUser, deletePost, togglePinPost } = useFeed();

  const isOwn = currentUser?.id === post.authorId;

  const confirmDelete = () => {
    const message = post.replyToPostId
      ? t('post.deleteReplyConfirm')
      : t('post.deletePostConfirm');
    const execute = async () => {
      await deletePost(post.id);
      onDeleted?.();
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) {
        void execute();
      }
      return;
    }
    Alert.alert(t('post.deletePost'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void execute() },
    ]);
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

  if (Platform.OS !== 'web') {
    return (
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
    );
  }

  return (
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
}

const styles = StyleSheet.create({
  trigger: {
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
});
