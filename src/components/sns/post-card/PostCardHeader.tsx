import { Pressable, StyleSheet, Text, View } from 'react-native';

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
        <AppIcon name="verified" size={15} color={theme.accent} style={styles.verifiedIcon} />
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
        onPress={onOpenPost}>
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
    gap: 4,
    marginBottom: 3,
    flexWrap: 'nowrap',
  },
  author: { flexDirection: 'row', flexShrink: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  displayName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  verifiedIcon: {
    marginLeft: 1,
  },
  handle: {
    fontSize: 14,
    flexShrink: 2,
  },
  dot: {
    fontSize: 14,
  },
  time: {
    fontSize: 14,
    flexShrink: 0,
  },
  moreMenuWrap: {
    marginLeft: 'auto',
    paddingLeft: 4,
  },
  editedLabel: {
    fontSize: 13,
    flexShrink: 0,
  },
});
