import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { formatCount, formatFullDate } from '@/utils/format';

export default function ArticleReaderScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    currentUser,
    suggestedUsers,
    getArticleById,
    toggleFollow,
    toggleArticleLike,
    toggleArticleRepost,
    toggleArticleBookmark,
    deleteArticle,
  } = useFeed();

  const [deleting, setDeleting] = useState(false);

  const article = id ? getArticleById(id) : null;

  if (!article) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>記事</Text>
          </View>
          <View style={styles.notFoundWrap}>
            <Text style={[styles.notFoundText, { color: theme.textSecondary }]}>
              記事が見つかりませんでした。
            </Text>
          </View>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  const isAuthor = currentUser?.id === article.authorId;
  const authorFromList = suggestedUsers.find((u) => u.id === article.authorId);
  const isFollowing = Boolean(authorFromList?.isFollowing ?? article.author.isFollowing);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${article.title}\n${article.subtitle}\n— ${article.author.displayName} (@${article.author.handle})`,
      });
    } catch {
      // Ignore cancellation
    }
  };

  const executeDelete = async () => {
    setDeleting(true);
    try {
      await deleteArticle(article.id);
      router.back();
    } finally {
      setDeleting(false);
    }
  };

  const handleDelete = () => {
    const message = 'この記事を削除しますか？タイムライン上の共有投稿も削除されます。';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) {
        void executeDelete();
      }
      return;
    }

    Alert.alert('記事を削除', message, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除する',
        style: 'destructive',
        onPress: () => void executeDelete(),
      },
    ]);
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="戻る">
            <AppIcon name="back" size={22} color={theme.text} />
          </Pressable>
          <View style={styles.headerCenter}>
            <AppIcon name="article" size={16} color={theme.accent} />
            <Text style={[styles.headerTitle, { color: theme.text }]}>記事</Text>
            {article.status === 'draft' && (
              <View style={[styles.draftBadge, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.draftBadgeText, { color: theme.accent }]}>下書き</Text>
              </View>
            )}
          </View>
          {isAuthor ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/article/new', params: { draftId: article.id } })
              }
              style={[styles.editBtn, { borderColor: theme.borderStrong }]}>
              <Text style={[styles.editBtnText, { color: theme.text }]}>編集</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => void handleShare()} hitSlop={8} accessibilityLabel="共有">
              <AppIcon name="share" size={20} color={theme.text} />
            </Pressable>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.cover, { backgroundColor: article.coverColors[0] }]}>
            <View style={[styles.coverGlow, { backgroundColor: article.coverColors[1] }]} />
            <View style={styles.coverTopRow}>
              <View style={styles.coverChip}>
                <AppIcon name="book" size={13} color="#FFFFFF" />
                <Text style={styles.coverChipText}>約 {article.readingMinutes} 分で読了</Text>
              </View>
              <View style={styles.coverChip}>
                <Text style={styles.coverChipText}>
                  {formatCount(article.stats.views)} views
                </Text>
              </View>
            </View>
            <Text style={styles.title}>{article.title}</Text>
            {article.subtitle.length > 0 && (
              <Text style={styles.subtitle}>{article.subtitle}</Text>
            )}
          </View>

          <View style={styles.bodyWrap}>
            <View style={[styles.authorBar, { borderBottomColor: theme.border }]}>
              <Avatar
                name={article.author.displayName}
                color={article.author.avatarColor}
                size={44}
              />
              <View style={styles.authorMeta}>
                <View style={styles.nameRow}>
                  <Text style={[styles.authorName, { color: theme.text }]} numberOfLines={1}>
                    {article.author.displayName}
                  </Text>
                  {article.author.verified && (
                    <AppIcon name="verified" size={15} color={theme.accent} />
                  )}
                </View>
                <Text style={[styles.authorSub, { color: theme.textSecondary }]}>
                  @{article.author.handle} ·{' '}
                  {formatFullDate(article.publishedAt ?? article.updatedAt)}
                </Text>
              </View>

              {!isAuthor && (
                <Pressable
                  onPress={() => void toggleFollow(article.authorId)}
                  style={[
                    styles.followBtn,
                    {
                      backgroundColor: isFollowing ? 'transparent' : theme.inverseBg,
                      borderColor: isFollowing ? theme.borderStrong : theme.inverseBg,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.followBtnText,
                      { color: isFollowing ? theme.text : theme.inverseText },
                    ]}>
                    {isFollowing ? 'フォロー中' : 'フォロー'}
                  </Text>
                </Pressable>
              )}
            </View>

            {article.tags.length > 0 && (
              <View style={styles.tagsRow}>
                {article.tags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => router.push({ pathname: '/explore', params: { q: `#${tag}` } })}
                    style={[styles.tagChip, { backgroundColor: theme.accentSoft }]}>
                    <Text style={[styles.tagChipText, { color: theme.accent }]}>#{tag}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.articleContent}>
              <ArticleBody body={article.body} />
            </View>

            {isAuthor && (
              <View style={[styles.authorActionsBox, { borderTopColor: theme.border }]}>
                <Pressable
                  disabled={deleting}
                  onPress={handleDelete}
                  style={[styles.deleteBtn, { borderColor: theme.like }]}>
                  <Text style={[styles.deleteBtnText, { color: theme.like }]}>
                    {deleting ? '削除中...' : 'この記事を削除'}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>

        {article.status === 'published' && (
          <View
            style={[
              styles.bottomBar,
              {
                borderTopColor: theme.border,
                backgroundColor: theme.background,
              },
            ]}>
            <Pressable
              onPress={() => void toggleArticleRepost(article.id)}
              hitSlop={8}
              style={styles.barAction}>
              <AppIcon
                name="repost"
                size={20}
                color={article.viewerState.reposted ? theme.repost : theme.textSecondary}
              />
              <Text
                style={[
                  styles.barCount,
                  { color: article.viewerState.reposted ? theme.repost : theme.textSecondary },
                ]}>
                {formatCount(article.stats.reposts)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void toggleArticleLike(article.id)}
              hitSlop={8}
              style={styles.barAction}>
              <AppIcon
                name={article.viewerState.liked ? 'likeFilled' : 'like'}
                size={20}
                color={article.viewerState.liked ? theme.like : theme.textSecondary}
              />
              <Text
                style={[
                  styles.barCount,
                  { color: article.viewerState.liked ? theme.like : theme.textSecondary },
                ]}>
                {formatCount(article.stats.likes)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void toggleArticleBookmark(article.id)}
              hitSlop={8}
              style={styles.barAction}>
              <AppIcon
                name={article.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                size={20}
                color={article.viewerState.bookmarked ? theme.accent : theme.textSecondary}
              />
              <Text
                style={[
                  styles.barCount,
                  { color: article.viewerState.bookmarked ? theme.accent : theme.textSecondary },
                ]}>
                {formatCount(article.stats.bookmarks)}
              </Text>
            </Pressable>

            <Pressable onPress={() => void handleShare()} hitSlop={8} style={styles.barAction}>
              <AppIcon name="share" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  draftBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  draftBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  notFoundWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    fontSize: 15,
  },
  scrollContent: {
    paddingBottom: 36,
  },
  cover: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 26,
    gap: 12,
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -60,
    top: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    opacity: 0.42,
  },
  coverTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  coverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
    lineHeight: 34,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 15,
    lineHeight: 23,
  },
  bodyWrap: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  authorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorMeta: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  authorSub: {
    fontSize: 12,
  },
  followBtn: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  followBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  articleContent: {
    marginTop: 20,
  },
  authorActionsBox: {
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  deleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  barCount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
