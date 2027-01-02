import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { AppRefreshControl } from '@/components/sns/AppRefreshControl';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { PostCard } from '@/components/sns/PostCard';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Article, Post } from '@/types/sns';
import { formatCount } from '@/utils/format';
import { looseTagKey, normalizeHashtagKey } from '@/utils/hashtag';

type HashtagTab = 'popular' | 'latest';

type FeedItem =
  | { kind: 'post'; id: string; post: Post; createdAt: string; engagement: number }
  | { kind: 'article'; id: string; article: Article; createdAt: string; engagement: number };

function engagementOf(stats: Post['stats']): number {
  return stats.likes + stats.reposts * 2 + stats.replies * 2 + stats.bookmarks;
}

export default function HashtagScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { tag: tagParam } = useLocalSearchParams<{ tag: string }>();
  const { getHashtagFeed, hashtagStats, toggleLike, toggleRepost, toggleBookmark, isRefreshing, refresh } =
    useFeed();
  const [tab, setTab] = useState<HashtagTab>('popular');

  const rawTag = typeof tagParam === 'string' ? tagParam : '';
  let decodedTag = rawTag;
  try {
    decodedTag = decodeURIComponent(rawTag);
  } catch {
    decodedTag = rawTag;
  }
  const tagName = decodedTag.replace(/^[#\uFF03]/, '');
  const key = normalizeHashtagKey(tagName);

  // Prefer the most common spelling in real usage for the header.
  const displayName = useMemo(() => {
    const stat = hashtagStats.find((s) => looseTagKey(s.key) === looseTagKey(key));
    return stat?.name ?? tagName;
  }, [hashtagStats, key, tagName]);

  const { posts, articles } = useMemo(() => getHashtagFeed(tagName), [getHashtagFeed, tagName]);
  const totalCount = posts.length + articles.length;

  const items = useMemo<FeedItem[]>(() => {
    const merged: FeedItem[] = [
      ...posts.map((post) => ({
        kind: 'post' as const,
        id: `post_${post.id}`,
        post,
        createdAt: post.createdAt,
        engagement: engagementOf(post.stats),
      })),
      ...articles.map((article) => ({
        kind: 'article' as const,
        id: `article_${article.id}`,
        article,
        createdAt: article.publishedAt ?? article.createdAt,
        engagement: engagementOf(article.stats),
      })),
    ];
    if (tab === 'latest') {
      merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    } else {
      merged.sort(
        (a, b) =>
          b.engagement - a.engagement || Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
    }
    return merged;
  }, [articles, posts, tab]);

  const header = (
    <View>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <AppIcon name="back" size={22} color={theme.text} />
        </Pressable>
        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            #{displayName}
          </Text>
          <Text style={[styles.count, { color: theme.textSecondary }]}>
            {articles.length > 0
              ? t('hashtag.postsCountWithArticles', {
                  // Plain (non-plural) key, so the compact rendering can be
                  // passed directly as the count placeholder.
                  count: formatCount(totalCount, locale),
                  articles: articles.length,
                })
              : // Plural key needs the numeric count; swap raw digits for
                // the compact formatCount rendering afterwards.
                t('common.postsCount', { count: totalCount }).replace(
                  String(totalCount),
                  formatCount(totalCount, locale)
                )}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('hashtag.postWithTag', { tag: displayName })}
          onPress={() =>
            router.push({ pathname: '/compose', params: { text: `#${displayName} ` } })
          }
          style={({ pressed }) => [
            styles.composeBtn,
            { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
          ]}>
          <AppIcon name="edit" size={14} color={theme.inverseText} />
          <Text style={[styles.composeBtnText, { color: theme.inverseText }]} numberOfLines={1}>
            {t('hashtag.post')}
          </Text>
        </Pressable>
      </View>
      <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
        <NativeSegmentedTabs
          items={[
            { id: 'popular', label: t('common.popular') },
            { id: 'latest', label: t('common.latest') },
          ]}
          selectedId={tab}
          onSelect={setTab}
        />
      </View>
    </View>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <FlatList<FeedItem>
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={
            <AppRefreshControl refreshing={isRefreshing} onRefresh={refresh} />
          }
          ListHeaderComponent={header}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) =>
            item.kind === 'post' ? (
              <PostCard
                post={item.post}
                onLike={toggleLike}
                onRepost={toggleRepost}
                onBookmark={toggleBookmark}
              />
            ) : (
              <ArticleCard article={item.article} variant="list" />
            )
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <AppIcon name="search" size={32} color={theme.textSecondary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {t('hashtag.empty', { tag: displayName })}
              </Text>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {t('hashtag.emptyHint')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/compose', params: { text: `#${displayName} ` } })
                }
                style={({ pressed }) => [
                  styles.emptyComposeBtn,
                  { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={styles.composeBtnText} numberOfLines={1}>
                  {t('hashtag.postWithTag', { tag: displayName })}
                </Text>
              </Pressable>
            </View>
          }
        />
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  count: {
    fontSize: 12,
  },
  composeBtn: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  composeBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyWrap: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
    paddingVertical: 56,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  emptyComposeBtn: {
    maxWidth: '100%',
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
});
