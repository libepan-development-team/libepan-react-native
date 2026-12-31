import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { PostCard } from '@/components/sns/PostCard';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { UserRow } from '@/components/sns/UserRow';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatCount } from '@/utils/format';
import { parseHashtagQuery, suggestHashtags } from '@/utils/hashtag';
import { openHashtag } from '@/utils/openHashtag';

export default function ExploreScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  // Plural form needs the numeric count; swap the raw digits for the
  // compact formatCount rendering afterwards to keep e.g. "1.2万 件の投稿".
  const postsCountLabel = (count: number) =>
    t('common.postsCount', { count }).replace(String(count), formatCount(count, locale));
  const params = useLocalSearchParams<{ q?: string }>();
  const {
    exploreQuery: query,
    setExploreQuery: setQuery,
    trends,
    hashtagStats,
    suggestedUsers,
    publishedArticles,
    searchPosts,
    searchArticles,
    toggleLike,
    toggleRepost,
    toggleBookmark,
  } = useFeed();

  const paramQuery = typeof params.q === 'string' ? params.q : '';
  useEffect(() => {
    if (paramQuery) setQuery(paramQuery);
  }, [paramQuery, setQuery]);

  const isSearching = query.trim().length > 0;

  const matchedUsers = useMemo(() => {
    if (!isSearching) return suggestedUsers;
    const normalized = query.trim().toLowerCase();
    return suggestedUsers.filter((u) =>
      `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase().includes(normalized)
    );
  }, [isSearching, query, suggestedUsers]);

  const matchedArticles = useMemo(() => searchArticles(query), [query, searchArticles]);
  const matchedPosts = useMemo(() => searchPosts(query), [query, searchPosts]);

  // `#tag` input links straight to the hashtag page; partial input suggests tags.
  const hashtagQuery = useMemo(() => parseHashtagQuery(query), [query]);
  const hashtagSuggestions = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed.startsWith('#') && !trimmed.startsWith('\uFF03')) return [];
    return suggestHashtags(hashtagStats, trimmed.slice(1), 5);
  }, [hashtagStats, query]);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.searchHeader, { borderBottomColor: theme.border }]}>
          <SidebarTrigger />
          <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement }]}>
            <AppIcon name="search" size={18} color={theme.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('explore.placeholder')}
              placeholderTextColor={theme.textSecondary}
              style={[styles.searchInput, { color: theme.text }]}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {isSearching && (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('settings.clearSearch')}>
                <AppIcon name="close" size={16} color={theme.textSecondary} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {!isSearching ? (
            <>
              <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                <AppIcon name="trending" size={18} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.trends')}
                </Text>
              </View>

              {trends.map((trend, index) => (
                <Pressable
                  key={trend.id}
                  accessibilityRole="link"
                  accessibilityLabel={t('post.hashtagPage', { tag: trend.topic })}
                  onPress={() => openHashtag(trend.tag ?? trend.topic)}
                  style={({ pressed }) => [
                    styles.trendRow,
                    {
                      borderBottomColor: theme.border,
                      backgroundColor: pressed ? theme.backgroundElement : theme.background,
                    },
                  ]}>
                  <View style={styles.trendTextCol}>
                    <Text
                      style={[styles.trendCategory, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {index + 1} ·{' '}
                      {trend.category === 'trending'
                        ? t('explore.trending')
                        : trend.category === 'hashtagTrend'
                          ? t('explore.trendCategory')
                          : trend.category}
                    </Text>
                    <Text style={[styles.trendTopic, { color: theme.text }]} numberOfLines={1}>
                      {trend.topic}
                    </Text>
                    <Text
                      style={[styles.trendCount, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {postsCountLabel(trend.postCount)}
                    </Text>
                  </View>
                  <View style={[styles.velocityPill, { backgroundColor: theme.accentSoft }]}>
                    <Text style={[styles.velocityText, { color: theme.accent }]}>
                      +{trend.velocityScore}
                    </Text>
                  </View>
                </Pressable>
              ))}

              {publishedArticles.length > 0 && (
                <>
                  <View
                    style={[
                      styles.sectionHeader,
                      styles.spacedSection,
                      { borderBottomColor: theme.border, borderTopColor: theme.border },
                    ]}>
                    <AppIcon name="article" size={18} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.featuredArticles')}
                    </Text>
                  </View>
                  {publishedArticles.slice(0, 3).map((article) => (
                    <ArticleCard key={article.id} article={article} variant="list" />
                  ))}
                </>
              )}

              <View
                style={[
                  styles.sectionHeader,
                  styles.spacedSection,
                  { borderBottomColor: theme.border, borderTopColor: theme.border },
                ]}>
                <AppIcon name="personAdd" size={18} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.recommendedUsers')}
                </Text>
              </View>

              {suggestedUsers.map((user) => (
                <UserRow key={user.id} user={user} />
              ))}
            </>
          ) : (
            <>
              {hashtagSuggestions.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <AppIcon name="trending" size={18} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.hashtags')}
                    </Text>
                  </View>
                  {hashtagSuggestions.map((stat) => (
                    <Pressable
                      key={stat.key}
                      accessibilityRole="link"
                      accessibilityLabel={t('explore.hashtagPageOf', { tag: stat.name })}
                      onPress={() => openHashtag(stat.name)}
                      style={({ pressed }) => [
                        styles.trendRow,
                        {
                          borderBottomColor: theme.border,
                          backgroundColor: pressed ? theme.backgroundElement : theme.background,
                        },
                      ]}>
                      <View style={styles.trendTextCol}>
                        <Text
                          style={[styles.trendTopic, { color: theme.accent }]}
                          numberOfLines={1}>
                          #{stat.name}
                        </Text>
                        <Text
                          style={[styles.trendCount, { color: theme.textSecondary }]}
                          numberOfLines={1}>
                          {postsCountLabel(stat.count)}
                          {hashtagQuery?.key === stat.key ? t('explore.viewPage') : ''}
                        </Text>
                      </View>
                      <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
                    </Pressable>
                  ))}
                </>
              )}

              {matchedUsers.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.users')}
                    </Text>
                  </View>
                  {matchedUsers.map((user) => (
                    <UserRow key={user.id} user={user} />
                  ))}
                </>
              )}

              {matchedArticles.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.articlesCount', { count: matchedArticles.length })}
                    </Text>
                  </View>
                  {matchedArticles.map((article) => (
                    <ArticleCard key={article.id} article={article} variant="list" />
                  ))}
                </>
              )}

              <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.postsForQuery', { query, count: matchedPosts.length })}
                </Text>
              </View>

              {matchedPosts.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    {t('explore.noResults')}
                  </Text>
                </View>
              ) : (
                matchedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onLike={toggleLike}
                    onRepost={toggleRepost}
                    onBookmark={toggleBookmark}
                  />
                ))
              )}
            </>
          )}
        </ScrollView>

        <FloatingComposeButton />
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 999,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    paddingVertical: 0,
  },
  scrollContent: {
    paddingBottom: 140,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  spacedSection: {
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  trendTextCol: {
    gap: 2,
    flex: 1,
    minWidth: 0,
  },
  trendCategory: {
    fontSize: 12,
  },
  trendTopic: {
    fontSize: 16,
    fontWeight: '700',
  },
  trendCount: {
    fontSize: 12,
  },
  velocityPill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  velocityText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    padding: 36,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
