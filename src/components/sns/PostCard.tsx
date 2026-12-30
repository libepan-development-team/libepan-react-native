import { MenuView } from '@expo/ui/community/menu';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { Post } from '@/types/sns';
import { formatCount, formatRelativeTime } from '@/utils/format';

import { AppIcon } from './AppIcon';
import { ArticleCard } from './ArticleCard';
import { Avatar } from './Avatar';
import { ProfileLink } from './ProfileLink';
import { QuoteCard } from './QuoteCard';
import { RichPostText } from './RichPostText';

export interface PostCardProps {
  post: Post;
  hideAuthorLink?: boolean;
  showThreadLine?: boolean;
  onLike: (postId: string) => void;
  onRepost: (postId: string) => void;
  onBookmark: (postId: string) => void;
  onPress?: (postId: string) => void;
  onPressTag?: (tag: string) => void;
}

export function PostCard({
  post,
  showThreadLine = false,
  hideAuthorLink = false,
  onLike,
  onRepost,
  onBookmark,
  onPress,
  onPressTag,
}: PostCardProps) {
  const theme = useTheme();
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);

  const handleOpenPost = () => {
    if (onPress) {
      onPress(post.id);
    } else {
      router.push(`/post/${post.id}`);
    }
  };

  const handleQuote = () => {
    setRepostMenuOpen(false);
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

  const handleTagPress = (tag: string) => {
    if (onPressTag) {
      onPressTag(tag);
    } else {
      router.push({ pathname: '/explore', params: { q: tag } });
    }
  };

  const avatar = <Avatar name={post.author.displayName} color={post.author.avatarColor} size={42} />;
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
        {formatCount(post.stats.reposts)}
      </Text>
    </>
  );

  return (
    <View style={[styles.container, { borderBottomColor: theme.border }]}>
      {post.repostedBy && (
        <View style={styles.repostBanner}>
          <View style={styles.repostIconCol}>
            <AppIcon name="repost" size={14} color={theme.textSecondary} />
          </View>
          <Text style={[styles.repostText, { color: theme.textSecondary }]}>
            {post.repostedBy.displayName} さんがリポストしました
          </Text>
        </View>
      )}

      <View style={styles.row}>
        <View style={styles.avatarCol}>
          {hideAuthorLink ? avatar : (
            <ProfileLink userId={post.authorId} name={post.author.displayName}>{avatar}</ProfileLink>
          )}
          {showThreadLine && (
            <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
          )}
        </View>

        <View style={styles.contentCol}>
          <View style={styles.header}>
            {hideAuthorLink ? <View style={styles.author}>{authorName}</View> : (
              <ProfileLink userId={post.authorId} name={post.author.displayName} style={styles.author}>
                {authorName}
              </ProfileLink>
            )}
            <Text style={[styles.dot, { color: theme.textSecondary }]}>·</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="投稿の詳細を開く"
              onPress={handleOpenPost}>
              <Text style={[styles.time, { color: theme.textSecondary }]}>
                {formatRelativeTime(post.createdAt)}
              </Text>
            </Pressable>
            {Platform.OS !== 'web' && (
              <View style={styles.moreMenuWrap}>
                <MenuView
                  actions={[
                    {
                      id: 'reply',
                      title: '返信する',
                      image: Platform.OS === 'ios' ? 'bubble.left' : undefined,
                    },
                    {
                      id: 'repost',
                      title: post.viewerState.reposted ? 'リポストを取り消す' : 'リポスト',
                      image: Platform.OS === 'ios' ? 'arrow.2.squarepath' : undefined,
                    },
                    {
                      id: 'bookmark',
                      title: post.viewerState.bookmarked ? 'ブックマークを解除' : 'ブックマーク',
                      image:
                        Platform.OS === 'ios'
                          ? post.viewerState.bookmarked
                            ? 'bookmark.fill'
                            : 'bookmark'
                          : undefined,
                    },
                    {
                      id: 'share',
                      title: '共有',
                      image: Platform.OS === 'ios' ? 'square.and.arrow.up' : undefined,
                    },
                  ]}
                  onPressAction={({ nativeEvent }) => {
                    switch (nativeEvent.event) {
                      case 'reply':
                        handleReply();
                        break;
                      case 'repost':
                        onRepost(post.id);
                        break;
                      case 'bookmark':
                        onBookmark(post.id);
                        break;
                      case 'share':
                        void handleShare();
                        break;
                    }
                  }}>
                  <View style={styles.moreBtn} accessibilityLabel="投稿メニュー">
                    <AppIcon name="more" size={16} color={theme.textSecondary} />
                  </View>
                </MenuView>
              </View>
            )}
          </View>

          <RichPostText
            content={post.content}
            style={styles.bodyText}
            onPress={handleOpenPost}
            onPressTag={handleTagPress}
          />

          {post.article && <ArticleCard article={post.article} variant="embedded" />}

          {post.media.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="投稿の詳細を開く"
              onPress={handleOpenPost} style={styles.mediaList}>
              {post.media.map((media) => (
                <View
                  key={media.id}
                  style={[
                    styles.mediaCard,
                    {
                      aspectRatio: media.aspectRatio,
                      borderColor: theme.border,
                      backgroundColor: media.accentColors[0],
                    },
                  ]}>
                  {media.url ? (
                    <Image
                      source={{ uri: media.url }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      accessibilityLabel={media.altText}
                    />
                  ) : (
                    <View
                      style={[
                        styles.mediaPlaceholder,
                        {
                          backgroundColor: media.accentColors[0],
                        },
                      ]}>
                      <View
                        style={[
                          styles.mediaGlow,
                          { backgroundColor: media.accentColors[1] },
                        ]}
                      />
                      <View style={styles.mediaOverlayContent}>
                        <View style={styles.mediaBadge}>
                          <AppIcon name="layers" size={14} color="#FFFFFF" />
                          <Text style={styles.mediaBadgeText}>PREVIEW</Text>
                        </View>
                        <Text style={styles.mediaCaption}>{media.caption}</Text>
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </Pressable>
          )}

          {post.quote && <QuoteCard post={post.quote} />}

          <View style={styles.actionsRow}>
            <Pressable
              onPress={handleReply}
              hitSlop={8}
              accessibilityLabel="返信"
              style={({ pressed }) => [styles.actionBtn, pressed && styles.actionPressed]}>
              <AppIcon name="reply" size={17} color={theme.textSecondary} />
              <Text style={[styles.actionCount, { color: theme.textSecondary }]}>
                {formatCount(post.stats.replies)}
              </Text>
            </Pressable>

            <View style={styles.repostWrap}>
              {Platform.OS === 'web' ? (
                <Pressable
                  onPress={() => setRepostMenuOpen((open) => !open)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="リポストメニュー"
                  style={({ pressed }) => [styles.actionBtn, pressed && styles.actionPressed]}>
                  {repostButtonContent}
                </Pressable>
              ) : (
                <MenuView
                  actions={[
                    {
                      id: 'repost',
                      title: post.viewerState.reposted ? 'リポストを取り消す' : 'リポスト',
                      image: Platform.OS === 'ios' ? 'arrow.2.squarepath' : undefined,
                    },
                    {
                      id: 'quote',
                      title: '引用する',
                      image: Platform.OS === 'ios' ? 'quote.bubble' : undefined,
                    },
                  ]}
                  onPressAction={({ nativeEvent }) => {
                    if (nativeEvent.event === 'repost') onRepost(post.id);
                    if (nativeEvent.event === 'quote') handleQuote();
                  }}>
                  <View style={styles.actionBtn} accessibilityLabel="リポストメニュー">
                    {repostButtonContent}
                  </View>
                </MenuView>
              )}
              {Platform.OS === 'web' && repostMenuOpen && (
                <View
                  style={[
                    styles.repostMenu,
                    { backgroundColor: theme.background, borderColor: theme.borderStrong },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setRepostMenuOpen(false);
                      onRepost(post.id);
                    }}
                    style={({ pressed }) => [
                      styles.repostMenuItem,
                      pressed && { backgroundColor: theme.backgroundElement },
                    ]}>
                    <AppIcon name="repost" size={16} color={theme.text} />
                    <Text style={[styles.repostMenuText, { color: theme.text }]}>
                      {post.viewerState.reposted ? 'リポストを取り消す' : 'リポスト'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleQuote}
                    style={({ pressed }) => [
                      styles.repostMenuItem,
                      pressed && { backgroundColor: theme.backgroundElement },
                    ]}>
                    <AppIcon name="quote" size={16} color={theme.text} />
                    <Text style={[styles.repostMenuText, { color: theme.text }]}>引用する</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <Pressable
              onPress={() => onLike(post.id)}
              hitSlop={8}
              accessibilityLabel="いいね"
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
                {formatCount(post.stats.likes)}
              </Text>
            </Pressable>

            <View style={styles.viewsGroup}>
              <AppIcon name="views" size={15} color={theme.textSecondary} />
              <Text style={[styles.actionCount, { color: theme.textSecondary }]}>
                {formatCount(post.stats.views)}
              </Text>
            </View>

            <View style={styles.trailingActions}>
              <Pressable
                onPress={() => onBookmark(post.id)}
                hitSlop={8}
                accessibilityLabel="ブックマーク"
                style={({ pressed }) => pressed && styles.actionPressed}>
                <AppIcon
                  name={post.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                  size={17}
                  color={post.viewerState.bookmarked ? theme.accent : theme.textSecondary}
                />
              </Pressable>

              <Pressable
                onPress={handleShare}
                hitSlop={8}
                accessibilityLabel="共有"
                style={({ pressed }) => pressed && styles.actionPressed}>
                <AppIcon name="share" size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  repostBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  repostIconCol: {
    width: 42,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  repostText: {
    fontSize: 12,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    marginTop: 6,
    borderRadius: 1,
  },
  contentCol: {
    flex: 1,
    minWidth: 0,
  },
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
  moreBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 999,
  },
  bodyText: {
    marginTop: 2,
  },
  mediaList: {
    marginTop: 10,
    gap: 8,
  },
  mediaCard: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  mediaPlaceholder: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    overflow: 'hidden',
  },
  mediaGlow: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    opacity: 0.35,
  },
  mediaOverlayContent: {
    gap: 8,
  },
  mediaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mediaBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  mediaCaption: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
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
  repostWrap: {
    position: 'relative',
    zIndex: 10,
  },
  repostMenu: {
    position: 'absolute',
    bottom: 28,
    left: 0,
    minWidth: 190,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingVertical: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  repostMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  repostMenuText: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionPressed: {
    opacity: 0.6,
  },
});
