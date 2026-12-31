import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Motion, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

import { AppIcon } from '../AppIcon';
import { PostMoreMenu } from '../PostMoreMenu';
import { ProfileLink } from '../ProfileLink';

interface PostCardHeaderProps {
  post: Post;
  hideAuthorLink: boolean;
  onOpenPost: () => void;
  onReply: () => void;
  onRepost: () => void;
  onBookmark: () => void;
  onShare: () => void;
}

/** Author name/handle, relative time, edited label, and the more menu. */
export function PostCardHeader({
  post,
  hideAuthorLink,
  onOpenPost,
  onReply,
  onRepost,
  onBookmark,
  onShare,
}: PostCardHeaderProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  const authorName = (
    <>
      <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
        {post.author.displayName}
      </Text>
      {post.author.verified && (
        <AppIcon name="verified" size={16} color={theme.accent} style={styles.verifiedIcon} />
      )}
      <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
        @{post.author.handle}
      </Text>
    </>
  );

  return (
    <View style={styles.header}>
      {hideAuthorLink ? (
        <View style={styles.author}>{authorName}</View>
      ) : (
        <ProfileLink userId={post.authorId} name={post.author.displayName} style={styles.author}>
          {authorName}
        </ProfileLink>
      )}
      <Text style={[styles.dot, { color: theme.textSecondary }]}>·</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('post.openDetail')}
        hitSlop={{ top: 10, bottom: 10, left: Spacing.xs, right: Spacing.xs }}
        onPress={onOpenPost}
        style={({ pressed }) => pressed && { opacity: Motion.pressedOpacity }}>
        <Text style={[styles.time, { color: theme.textSecondary }]}>
          {formatRelativeTime(post.createdAt, undefined, locale)}
        </Text>
      </Pressable>
      {post.editedAt && (
        <Text style={[styles.editedLabel, { color: theme.textSecondary }]}>
          · {t('common.edited')}
        </Text>
      )}
      <View style={styles.moreMenuWrap}>
        <PostMoreMenu
          post={post}
          onReply={onReply}
          onRepost={onRepost}
          onBookmark={onBookmark}
          onShare={onShare}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.xxs,
    flexWrap: 'nowrap',
  },
  author: {
    flexDirection: 'row',
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    ...Typography.bodyStrong,
    flexShrink: 1,
  },
  verifiedIcon: {
    // Optical tightening: the badge sits closer to the name than the
    // handle does, so name + badge read as one unit.
    marginLeft: -Spacing.xxs,
  },
  handle: {
    ...Typography.subhead,
    flexShrink: 2,
  },
  dot: {
    ...Typography.subhead,
  },
  time: {
    ...Typography.subhead,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  moreMenuWrap: {
    marginLeft: 'auto',
    paddingLeft: Spacing.xs,
    // Reserve a 44pt slot for the "…" trigger without inflating the
    // header row: extra height is absorbed by negative vertical margins.
    // (The trigger's own padding lives in PostMoreMenu.)
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginVertical: -10,
    marginRight: -Spacing.sm,
  },
  editedLabel: {
    ...Typography.footnote,
    flexShrink: 0,
  },
});
