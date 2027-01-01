import { router } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Hairline, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';

import { AppIcon } from './AppIcon';
import { ArticleCard } from './ArticleCard';
import { Avatar } from './Avatar';
import { PostCardActions } from './post-card/PostCardActions';
import { PostCardHeader } from './post-card/PostCardHeader';
import { PostCardMedia } from './post-card/PostCardMedia';
import { PostPoll } from './post-card/PostPoll';
import { ProfileLink } from './ProfileLink';
import { QuoteCard } from './QuoteCard';
import { RichPostText } from './RichPostText';

export interface PostCardProps {
  post: Post;
  hideAuthorLink?: boolean;
  showThreadLine?: boolean;
  /** Show the "固定された投稿" banner (profile lists only, like X). */
  showPinnedBadge?: boolean;
  onLike: (postId: string) => void;
  onRepost: (postId: string) => void;
  onBookmark: (postId: string) => void;
  onPress?: (postId: string) => void;
  /** Web keyboard navigation (j/k) selection highlight. */
  keyboardFocused?: boolean;
}

export function PostCard({
  post,
  showThreadLine = false,
  hideAuthorLink = false,
  showPinnedBadge = false,
  onLike,
  onRepost,
  onBookmark,
  onPress,
  keyboardFocused = false,
}: PostCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const handleOpenPost = () => {
    if (onPress) {
      onPress(post.id);
    } else {
      router.push(`/post/${post.id}`);
    }
  };

  const handleQuote = () => {
    router.push({ pathname: '/compose', params: { quoteOf: post.id } });
  };

  const handleReply = () => {
    router.push({ pathname: '/compose', params: { replyTo: post.id } });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${post.author.displayName} (@${post.author.handle}): ${post.content}`,
      });
    } catch {
      // Ignore user cancellation
    }
  };

  const avatar = (
    <Avatar
      name={post.author.displayName}
      color={post.author.avatarColor}
      uri={post.author.avatarUrl}
      size={42}
    />
  );

  return (
    <View
      style={[
        styles.container,
        { borderBottomColor: theme.border },
        keyboardFocused && { backgroundColor: theme.accentSoft },
      ]}>
      {showPinnedBadge && post.pinned && (
        <View style={styles.repostBanner}>
          <View style={styles.repostIconCol}>
            <AppIcon name="pinFilled" size={14} color={theme.textSecondary} />
          </View>
          <Text style={[styles.repostText, { color: theme.textSecondary }]}>
            {t('post.pinned')}
          </Text>
        </View>
      )}
      {post.repostedBy && (
        <View style={styles.repostBanner}>
          <View style={styles.repostIconCol}>
            <AppIcon name="repost" size={14} color={theme.textSecondary} />
          </View>
          <Text style={[styles.repostText, { color: theme.textSecondary }]}>
            {t('post.repostedBy', { name: post.repostedBy.displayName })}
          </Text>
        </View>
      )}

      <View style={styles.row}>
        <View style={styles.avatarCol}>
          {hideAuthorLink ? (
            avatar
          ) : (
            <ProfileLink userId={post.authorId} name={post.author.displayName}>
              {avatar}
            </ProfileLink>
          )}
          {showThreadLine && (
            <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
          )}
        </View>

        <View style={styles.contentCol}>
          <PostCardHeader
            post={post}
            hideAuthorLink={hideAuthorLink}
            onOpenPost={handleOpenPost}
            onReply={handleReply}
            onRepost={() => onRepost(post.id)}
            onBookmark={() => onBookmark(post.id)}
            onShare={() => void handleShare()}
          />

          <RichPostText content={post.content} style={styles.bodyText} onPress={handleOpenPost} />

          {post.poll && <PostPoll postId={post.id} poll={post.poll} />}

          {post.article && <ArticleCard article={post.article} variant="embedded" />}

          {post.media.length > 0 && (
            <PostCardMedia
              media={post.media}
              onPress={handleOpenPost}
              onDoubleTapLike={() => {
                // Double-tap only ever likes; unliking stays on the button.
                if (!post.viewerState.liked) onLike(post.id);
              }}
            />
          )}

          {post.quote && <QuoteCard post={post.quote} />}

          <PostCardActions
            post={post}
            onReply={handleReply}
            onQuote={handleQuote}
            onRepost={() => onRepost(post.id)}
            onLike={() => onLike(post.id)}
            onBookmark={() => onBookmark(post.id)}
            onShare={handleShare}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  repostBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    // Same gutter as the avatar row below, so the banner label lines up
    // with the post content column instead of the avatar's right edge.
    gap: Spacing.md,
    marginBottom: Spacing.xs,
  },
  repostIconCol: {
    width: 42,
    alignItems: 'flex-end',
  },
  repostText: {
    ...Typography.captionStrong,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    marginTop: Spacing.xs,
    borderRadius: 1,
  },
  contentCol: {
    flex: 1,
    minWidth: 0,
  },
  bodyText: {
    marginTop: Spacing.xxs,
  },
});
