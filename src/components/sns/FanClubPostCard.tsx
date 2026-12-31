import { Image } from 'expo-image';
import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { FanClubPost } from '@/types/sns';
import { formatCount, formatRelativeTime } from '@/utils/format';

import { AppIcon, type AppIconName } from './AppIcon';
import { ArticleCard } from './ArticleCard';
import { Avatar } from './Avatar';
import { FanClubCommentsSheet } from './FanClubCommentsSheet';
import { VideoThumbnail } from './VideoCard';

const KIND_ICONS: Record<FanClubPost['kind'], AppIconName> = {
  text: 'editNote',
  image: 'image',
  video: 'video',
  article: 'article',
};

/** One members-only post inside a fan club feed. */
export function FanClubPostCard({ post }: { post: FanClubPost }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { toggleFanClubPostLike } = useFeed();
  const liked = post.viewerState.liked;
  const [commentsVisible, setCommentsVisible] = useState(false);

  return (
    <View style={[styles.card, { borderBottomColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Avatar
          name={post.author.displayName}
          color={post.author.avatarColor}
          uri={post.author.avatarUrl}
          size={40}
        />
        <View style={styles.headerText}>
          <View style={styles.authorNameRow}>
            <Text style={[styles.authorName, { color: theme.text }]} numberOfLines={1}>
              {post.author.displayName}
            </Text>
            {post.author.verified && (
              <AppIcon name="verified" size={14} color={theme.accent} />
            )}
          </View>
          <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={1}>
            @{post.author.handle} · {formatRelativeTime(post.createdAt, undefined, locale)}
          </Text>
        </View>
        <View style={[styles.kindBadge, { backgroundColor: theme.accentSoft }]}>
          <AppIcon name={KIND_ICONS[post.kind]} size={13} color={theme.accent} />
          <Text style={[styles.kindText, { color: theme.accent }]}>
            {t('fanClub.membersOnly')}
          </Text>
        </View>
      </View>

      {post.content ? (
        <Text style={[styles.content, { color: theme.text }]}>{post.content}</Text>
      ) : null}

      {post.kind === 'image' &&
        (post.imageUrl ? (
          <Image
            source={{ uri: post.imageUrl }}
            style={styles.image}
            contentFit="cover"
            accessibilityLabel={post.content}
          />
        ) : post.imageColors ? (
          <View style={[styles.imagePlaceholder, { backgroundColor: post.imageColors[0] }]}>
            <View style={[styles.imageGlow, { backgroundColor: post.imageColors[1] }]} />
            <AppIcon name="image" size={40} color="rgba(255,255,255,0.85)" />
          </View>
        ) : null)}

      {post.kind === 'video' && post.video ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={post.video.title}
          onPress={() => router.push(`/video/${post.video!.id}`)}
          style={({ pressed }) => [styles.videoWrap, pressed && { opacity: 0.85 }]}>
          <VideoThumbnail video={post.video} showPlay />
          <Text style={[styles.videoTitle, { color: theme.text }]} numberOfLines={2}>
            {post.video.title}
          </Text>
        </Pressable>
      ) : null}

      {post.kind === 'article' && post.article ? (
        <View style={styles.articleWrap}>
          <ArticleCard article={post.article} variant="embedded" />
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('post.like')}
          accessibilityState={{ selected: liked }}
          hitSlop={8}
          onPress={() => toggleFanClubPostLike(post.clubId, post.id)}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
          <AppIcon
            name={liked ? 'likeFilled' : 'like'}
            size={19}
            color={liked ? theme.like : theme.textSecondary}
          />
          <Text
            style={[styles.actionText, { color: liked ? theme.like : theme.textSecondary }]}>
            {formatCount(post.stats.likes, locale)}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('fanClub.comments')}
          hitSlop={8}
          onPress={() => setCommentsVisible(true)}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
          <AppIcon name="reply" size={19} color={theme.textSecondary} />
          <Text style={[styles.actionText, { color: theme.textSecondary }]}>
            {formatCount(post.stats.comments, locale)}
          </Text>
        </Pressable>
      </View>

      {commentsVisible && (
        <FanClubCommentsSheet
          post={post}
          visible={commentsVisible}
          onClose={() => setCommentsVisible(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
  },
  kindBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  kindText: {
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    fontSize: 15,
    lineHeight: 21,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.medium,
  },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageGlow: {
    position: 'absolute',
    right: -50,
    top: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.55,
  },
  videoWrap: {
    gap: 8,
  },
  videoTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  articleWrap: {
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 28,
    marginTop: 2,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 13,
  },
});
