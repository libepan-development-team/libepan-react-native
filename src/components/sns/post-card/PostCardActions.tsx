import { MenuView } from '@expo/ui/community/menu';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { formatCount } from '@/utils/format';

import { AnchoredMenuButton } from '../AnchoredMenu';
import { AppIcon } from '../AppIcon';

interface PostCardActionsProps {
  post: Post;
  onReply: () => void;
  onQuote: () => void;
  onRepost: () => void;
  onLike: () => void;
  onBookmark: () => void;
  onShare: () => void;
}

/** Reply / repost / like / views / bookmark / share action bar. */
export function PostCardActions({
  post,
  onReply,
  onQuote,
  onRepost,
  onLike,
  onBookmark,
  onShare,
}: PostCardActionsProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  const repostButtonContent = (
    <>
      <AppIcon
        name="repost"
        size={18}
        color={post.viewerState.reposted ? theme.repost : theme.textSecondary}
      />
      <Text
        style={[
          styles.actionCount,
          { color: post.viewerState.reposted ? theme.repost : theme.textSecondary },
        ]}>
        {formatCount(post.stats.reposts, locale)}
      </Text>
    </>
  );

  return (
    <View style={styles.actionsRow}>
      <Pressable
        onPress={onReply}
        hitSlop={8}
        accessibilityLabel={t('post.reply')}
        style={({ pressed }) => [styles.actionBtn, pressed && styles.actionPressed]}>
        <AppIcon name="reply" size={17} color={theme.textSecondary} />
        <Text style={[styles.actionCount, { color: theme.textSecondary }]}>
          {formatCount(post.stats.replies, locale)}
        </Text>
      </Pressable>

      {Platform.OS === 'web' ? (
        <AnchoredMenuButton
          accessibilityLabel={t('post.repostMenu')}
          align="left"
          placement="above"
          items={[
            {
              id: 'repost',
              title: post.viewerState.reposted ? t('post.undoRepost') : t('post.repost'),
              icon: 'repost',
              onPress: onRepost,
            },
            {
              id: 'quote',
              title: t('post.quote'),
              icon: 'quote',
              onPress: onQuote,
            },
          ]}>
          <View style={styles.actionBtn}>{repostButtonContent}</View>
        </AnchoredMenuButton>
      ) : (
        <MenuView
          actions={[
            {
              id: 'repost',
              title: post.viewerState.reposted ? t('post.undoRepost') : t('post.repost'),
              image: Platform.OS === 'ios' ? 'arrow.2.squarepath' : undefined,
            },
            {
              id: 'quote',
              title: t('post.quote'),
              image: Platform.OS === 'ios' ? 'quote.bubble' : undefined,
            },
          ]}
          onPressAction={({ nativeEvent }) => {
            if (nativeEvent.event === 'repost') onRepost();
            if (nativeEvent.event === 'quote') onQuote();
          }}>
          <View style={styles.actionBtn} accessibilityLabel={t('post.repostMenu')}>
            {repostButtonContent}
          </View>
        </MenuView>
      )}

      <Pressable
        onPress={onLike}
        hitSlop={8}
        accessibilityLabel={t('post.like')}
        style={({ pressed }) => [styles.actionBtn, pressed && styles.actionPressed]}>
        <AppIcon
          name={post.viewerState.liked ? 'likeFilled' : 'like'}
          size={17}
          color={post.viewerState.liked ? theme.like : theme.textSecondary}
        />
        <Text
          style={[
            styles.actionCount,
            { color: post.viewerState.liked ? theme.like : theme.textSecondary },
          ]}>
          {formatCount(post.stats.likes, locale)}
        </Text>
      </Pressable>

      <View style={styles.viewsGroup}>
        <AppIcon name="views" size={15} color={theme.textSecondary} />
        <Text style={[styles.actionCount, { color: theme.textSecondary }]}>
          {formatCount(post.stats.views, locale)}
        </Text>
      </View>

      <View style={styles.trailingActions}>
        <Pressable
          onPress={onBookmark}
          hitSlop={8}
          accessibilityLabel={t('post.bookmark')}
          style={({ pressed }) => pressed && styles.actionPressed}>
          <AppIcon
            name={post.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
            size={17}
            color={post.viewerState.bookmarked ? theme.accent : theme.textSecondary}
          />
        </Pressable>

        <Pressable
          onPress={onShare}
          hitSlop={8}
          accessibilityLabel={t('common.share')}
          style={({ pressed }) => pressed && styles.actionPressed}>
          <AppIcon name="share" size={16} color={theme.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingRight: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 44,
    paddingVertical: 2,
  },
  viewsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 44,
  },
  trailingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionCount: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  actionPressed: {
    opacity: 0.6,
  },
});
