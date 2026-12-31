import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { FanClubCard } from '@/components/sns/FanClubCard';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { PostCard } from '@/components/sns/PostCard';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { UserRow } from '@/components/sns/UserRow';
import { EmptyState } from '@/components/sns/EmptyState';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatCount } from '@/utils/format';
import { parseHashtagQuery, suggestHashtags } from '@/utils/hashtag';
import { openHashtag } from '@/utils/openHashtag';
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from '@/utils/searchHistory';

type SearchFilter = 'all' | 'latest' | 'users' | 'media' | 'articles' | 'fanClubs';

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
    searchFanClubs,
    fanClubs,
    toggleLike,
    toggleRepost,
    toggleBookmark,
  } = useFeed();

  const paramQuery = typeof params.q === 'string' ? params.q : '';
  useEffect(() => {
    if (paramQuery) setQuery(paramQuery);
  }, [paramQuery, setQuery]);

  // Recent searches (X-style): recorded on submit, shown while the box is
  // empty. Reload on focus so a search submitted from the desktop right
  // rail shows up here too.
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadSearchHistory());
  useFocusEffect(
    useCallback(() => {
      setRecentSearches(loadSearchHistory());
    }, [])
  );
  const submitSearch = (value: string) => {
    if (value.trim()) setRecentSearches(addSearchHistory(value));
  };
  const runRecentSearch = (value: string) => {
    setQuery(value);
    submitSearch(value);
  };

  const isSearching = query.trim().length > 0;

  const matchedUsers = useMemo(() => {
    if (!isSearching) return suggestedUsers;
    const normalized = query.trim().toLowerCase();
    return suggestedUsers.filter((u) =>
      `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase().includes(normalized)
    );
  }, [isSearching, query, suggestedUsers]);

  const matchedArticles = useMemo(() => searchArticles(query), [query, searchArticles]);
  const matchedFanClubs = useMemo(() => searchFanClubs(query), [query, searchFanClubs]);
  const joinedFanClubs = useMemo(() => fanClubs.filter((c) => c.isMember), [fanClubs]);
  const matchedPosts = useMemo(() => searchPosts(query), [query, searchPosts]);

  // X-style search filter tabs: relevance (all), chronological, people,
  // media-only posts, and articles. Reset to "all" for each new query.
  const [filterSelection, setFilterSelection] = useState<{
    query: string;
    filter: SearchFilter;
  }>({ query: '', filter: 'all' });
  const filter = filterSelection.query === query ? filterSelection.filter : 'all';
  const setFilter = (next: SearchFilter) => setFilterSelection({ query, filter: next });
  const latestPosts = useMemo(
    () => [...matchedPosts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [matchedPosts]
  );
  const mediaPosts = useMemo(
    () => matchedPosts.filter((post) => post.media.length > 0),
    [matchedPosts]
  );
  const filterTabs: { id: SearchFilter; label: string; count: number }[] = [
    { id: 'all', label: t('common.all'), count: matchedPosts.length },
    { id: 'latest', label: t('common.latest'), count: latestPosts.length },
    { id: 'users', label: t('explore.users'), count: matchedUsers.length },
    { id: 'media', label: t('explore.media'), count: mediaPosts.length },
    { id: 'articles', label: t('home.articles'), count: matchedArticles.length },
    { id: 'fanClubs', label: t('explore.fanClubs'), count: matchedFanClubs.length },
  ];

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
              onSubmitEditing={(event) => submitSearch(event.nativeEvent.text)}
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

        {isSearching && (
          <View
            accessibilityRole="tablist"
            style={[styles.filterBar, { borderBottomColor: theme.border }]}>
            {filterTabs.map((tab) => {
              const selected = filter === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${tab.label} (${tab.count})`}
                  onPress={() => setFilter(tab.id)}
                  style={({ pressed }) => [
                    styles.filterTab,
                    pressed && { backgroundColor: theme.backgroundElement },
                  ]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.filterTabText,
                      {
                        color: selected ? theme.text : theme.textSecondary,
                        fontWeight: selected ? '800' : '600',
                      },
                    ]}>
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.filterIndicator,
                      { backgroundColor: selected ? theme.accent : 'transparent' },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {!isSearching ? (
            <>
              {recentSearches.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <AppIcon name="clock" size={18} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.recentSearches')}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('explore.clearRecentSearches')}
                      hitSlop={8}
                      onPress={() => setRecentSearches(clearSearchHistory())}
                      style={({ pressed }) => pressed && { opacity: 0.6 }}>
                      <Text style={[styles.clearAllText, { color: theme.accent }]}>
                        {t('explore.clearRecentSearches')}
                      </Text>
                    </Pressable>
                  </View>
                  {recentSearches.map((entry) => (
                    <View
                      key={entry.toLowerCase()}
                      style={[styles.recentRow, { borderBottomColor: theme.border }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={entry}
                        onPress={() => runRecentSearch(entry)}
                        style={({ pressed }) => [
                          styles.recentMain,
                          pressed && { backgroundColor: theme.backgroundElement },
                        ]}>
                        <AppIcon name="clock" size={18} color={theme.textSecondary} />
                        <Text
                          style={[styles.recentText, { color: theme.text }]}
                          numberOfLines={1}>
                          {entry}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('explore.removeRecentSearch', { query: entry })}
                        hitSlop={8}
                        onPress={() => setRecentSearches(removeSearchHistory(entry))}
                        style={({ pressed }) => [
                          styles.recentRemove,
                          pressed && { backgroundColor: theme.backgroundElement },
                        ]}>
                        <AppIcon name="close" size={16} color={theme.textSecondary} />
                      </Pressable>
                    </View>
                  ))}
                </>
              )}

              <View
                style={[
                  styles.sectionHeader,
                  recentSearches.length > 0 && styles.spacedSection,
                  { borderBottomColor: theme.border },
                  recentSearches.length > 0 && { borderTopColor: theme.border },
                ]}>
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

              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t('fanClub.title')}
                onPress={() => router.push('/fan-clubs')}
                style={({ pressed }) => [
                  styles.sectionHeader,
                  styles.spacedSection,
                  { borderBottomColor: theme.border, borderTopColor: theme.border },
                  pressed && { backgroundColor: theme.backgroundElement },
                ]}>
                <AppIcon name="fanClub" size={18} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.fanClubs')}
                </Text>
                <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
              </Pressable>
              {joinedFanClubs.slice(0, 2).map((club) => (
                <FanClubCard key={club.id} club={club} />
              ))}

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
              {filter === 'all' && hashtagSuggestions.length > 0 && (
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

              {(filter === 'all' || filter === 'users') && matchedUsers.length > 0 && (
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

              {(filter === 'all' || filter === 'fanClubs') && matchedFanClubs.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <AppIcon name="fanClub" size={18} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.fanClubs')}
                    </Text>
                  </View>
                  {matchedFanClubs.map((club) => (
                    <FanClubCard key={club.id} club={club} />
                  ))}
                </>
              )}

              {(filter === 'all' || filter === 'articles') && matchedArticles.length > 0 && (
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

              {(filter === 'all' || filter === 'latest' || filter === 'media') && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.postsForQuery', {
                        query,
                        count:
                          filter === 'latest'
                            ? latestPosts.length
                            : filter === 'media'
                              ? mediaPosts.length
                              : matchedPosts.length,
                      })}
                    </Text>
                  </View>

                  {(filter === 'latest'
                    ? latestPosts
                    : filter === 'media'
                      ? mediaPosts
                      : matchedPosts
                  ).length === 0 ? (
                    <EmptyState
                      message={
                        filter === 'media' ? t('explore.noMediaResults') : t('explore.noResults')
                      }
                      style={styles.emptyWrap}
                    />
                  ) : (
                    (filter === 'latest'
                      ? latestPosts
                      : filter === 'media'
                        ? mediaPosts
                        : matchedPosts
                    ).map((post) => (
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

              {filter === 'users' && matchedUsers.length === 0 && (
                <EmptyState message={t('explore.noUserResults')} style={styles.emptyWrap} />
              )}
              {filter === 'articles' && matchedArticles.length === 0 && (
                <EmptyState message={t('home.noArticles')} style={styles.emptyWrap} />
              )}
              {filter === 'fanClubs' && matchedFanClubs.length === 0 && (
                <EmptyState message={t('fanClub.emptySearch')} style={styles.emptyWrap} />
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
  filterBar: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterTab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
    minHeight: 44,
  },
  filterTabText: {
    fontSize: 14,
    paddingHorizontal: 4,
  },
  filterIndicator: {
    marginTop: 10,
    height: 3,
    width: 44,
    maxWidth: '80%',
    borderRadius: 999,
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
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
  },
  clearAllText: {
    fontSize: 14,
    fontWeight: '700',
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  recentMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  recentText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '600',
  },
  recentRemove: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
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
  },
});
