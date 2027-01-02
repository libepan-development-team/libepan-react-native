import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import {
  Platform,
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
import { LibepediaPageRow } from '@/components/libepedia/LibepediaPageRow';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { FOCUS_SEARCH_EVENT } from '@/components/sns/KeyboardShortcuts';
import { PostCard } from '@/components/sns/PostCard';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { EmptyState } from '@/components/sns/EmptyState';
import { UserRow } from '@/components/sns/UserRow';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatCount } from '@/utils/format';
import { parseHashtagQuery, suggestHashtags } from '@/utils/hashtag';
import { openHashtag } from '@/utils/openHashtag';
import { getRepositories } from '@/services/repositories';
import type { LibepediaPageSummary } from '@/types/sns';
import { parseSearchQuery, SEARCH_OPERATOR_TEMPLATES } from '@/utils/searchQuery';
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from '@/utils/searchHistory';

type SearchFilter = 'all' | 'latest' | 'users' | 'media' | 'articles' | 'fanClubs' | 'libepedia';

export default function ExploreScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  // Plural form needs the numeric count; swap the raw digits for the
  // compact formatCount rendering afterwards to keep e.g. "1.2万 件の投稿".
  const postsCountLabel = (count: number) =>
    t('common.postsCount', { count }).replace(String(count), formatCount(count, locale));
  const params = useLocalSearchParams<{ q?: string; focus?: string }>();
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
    mutedUserIds,
    toggleLike,
    toggleRepost,
    toggleBookmark,
    currentUser,
  } = useFeed();

  // "/" keyboard shortcut: focus the search box on arrival, and again
  // when pressed while already on this screen.
  const searchInputRef = useRef<ElementRef<typeof TextInput>>(null);
  const focusParam = typeof params.focus === 'string' ? params.focus : '';
  useEffect(() => {
    if (focusParam) searchInputRef.current?.focus();
  }, [focusParam]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onFocusSearch = () => searchInputRef.current?.focus();
    window.addEventListener(FOCUS_SEARCH_EVENT, onFocusSearch);
    return () => window.removeEventListener(FOCUS_SEARCH_EVENT, onFocusSearch);
  }, []);

  const paramQuery = typeof params.q === 'string' ? params.q : '';
  useEffect(() => {
    if (paramQuery) setQuery(paramQuery);
  }, [paramQuery, setQuery]);

  // Recent searches (X-style): recorded on submit, shown while the box is
  // empty. Reload on focus so a search submitted from the desktop right
  // rail shows up here too.
  const profileId = currentUser?.id ?? null;
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadSearchHistory(profileId)
  );
  useFocusEffect(
    useCallback(() => {
      setRecentSearches(loadSearchHistory(profileId));
    }, [profileId])
  );
  // Search history is per profile; swap it during render when the
  // profile changes so the previous profile's searches never flash.
  const [recentSearchesProfileId, setRecentSearchesProfileId] = useState(profileId);
  if (recentSearchesProfileId !== profileId) {
    setRecentSearchesProfileId(profileId);
    setRecentSearches(loadSearchHistory(profileId));
  }
  const submitSearch = (value: string) => {
    if (value.trim()) setRecentSearches(addSearchHistory(profileId, value));
  };
  const runRecentSearch = (value: string) => {
    setQuery(value);
    submitSearch(value);
  };

  const isSearching = query.trim().length > 0;
  const [searchFocused, setSearchFocused] = useState(false);

  const matchedUsers = useMemo(() => {
    if (!isSearching) return suggestedUsers;
    const parsed = parseSearchQuery(query);
    // Operator-only queries (filter:media, since:...) have no people intent.
    if (parsed.hasOperators && parsed.terms.length === 0 && parsed.fromHandles.length === 0) {
      return [];
    }
    return suggestedUsers.filter((u) => {
      if (
        parsed.fromHandles.length > 0 &&
        !parsed.fromHandles.includes(u.handle.toLowerCase())
      ) {
        return false;
      }
      const text = `${u.displayName} ${u.handle} ${u.bio}`.toLowerCase();
      return (
        parsed.terms.every((term) => text.includes(term)) &&
        !parsed.excludedTerms.some((term) => text.includes(term))
      );
    });
  }, [isSearching, query, suggestedUsers]);

  const insertOperator = (template: string) => {
    const trimmed = query.trimEnd();
    setQuery(trimmed ? `${trimmed} ${template}` : template);
  };

  const matchedArticles = useMemo(() => searchArticles(query), [query, searchArticles]);
  // LibePedia pages live outside the feed snapshot, so they are fetched
  // from the repository (debounced) instead of filtered locally.
  const [libepediaSearch, setLibepediaSearch] = useState<{ term: string; pages: LibepediaPageSummary[] }>({ term: '', pages: [] });
  useEffect(() => {
    const parsed = parseSearchQuery(query);
    const term = parsed.terms.join(' ').trim();
    if (!term) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getRepositories()
        .libepedia.searchPages(term)
        .then((pages) => {
          if (!cancelled) setLibepediaSearch({ term, pages });
        })
        .catch(() => {
          if (!cancelled) setLibepediaSearch({ term, pages: [] });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);
  const libepediaTerm = parseSearchQuery(query).terms.join(' ').trim();
  const matchedLibepedia =
    libepediaSearch.term === libepediaTerm ? libepediaSearch.pages : [];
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
    { id: 'libepedia', label: t('nav.libepedia'), count: matchedLibepedia.length },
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
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: searchFocused ? theme.accent : 'transparent',
              },
            ]}>
            <AppIcon name="search" size={IconSize.small} color={theme.textSecondary} />
            <TextInput
              ref={searchInputRef}
              value={query}
              onChangeText={setQuery}
              placeholder={t('explore.placeholder')}
              placeholderTextColor={theme.textSecondary}
              style={[styles.searchInput, { color: theme.text }]}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={(event) => submitSearch(event.nativeEvent.text)}
            />
            {isSearching && (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('settings.clearSearch')}
                style={({ pressed }) => [
                  styles.clearButton,
                  { backgroundColor: theme.backgroundSelected },
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <AppIcon name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            )}
          </View>
        </View>

        {searchFocused && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={[styles.operatorBar, { borderBottomColor: theme.border }]}
            contentContainerStyle={styles.operatorBarContent}>
            {SEARCH_OPERATOR_TEMPLATES.map((template) => (
              <Pressable
                key={template}
                accessibilityRole="button"
                accessibilityLabel={template}
                onPress={() => insertOperator(template)}
                style={({ pressed }) => [
                  styles.operatorChip,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <Text style={[styles.operatorChipText, { color: theme.textSecondary }]}>
                  {template}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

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
                        fontWeight: selected ? '600' : '500',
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
                    <AppIcon name="clock" size={IconSize.small} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.recentSearches')}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('explore.clearRecentSearches')}
                      hitSlop={8}
                      onPress={() => setRecentSearches(clearSearchHistory(profileId))}
                      style={({ pressed }) => pressed && { opacity: Motion.pressedOpacity }}>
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
                        <AppIcon name="clock" size={IconSize.small} color={theme.textSecondary} />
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
                        onPress={() => setRecentSearches(removeSearchHistory(profileId, entry))}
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
                <AppIcon name="trending" size={IconSize.small} color={theme.accent} />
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
                    <AppIcon name="article" size={IconSize.small} color={theme.accent} />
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
                <AppIcon name="fanClub" size={IconSize.small} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.fanClubs')}
                </Text>
                <AppIcon name="chevronRight" size={IconSize.small} color={theme.textSecondary} />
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
                <AppIcon name="personAdd" size={IconSize.small} color={theme.accent} />
                <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                  {t('explore.recommendedUsers')}
                </Text>
              </View>

              {suggestedUsers
                .filter((user) => !mutedUserIds.has(user.id))
                .map((user) => (
                  <UserRow key={user.id} user={user} />
                ))}
            </>
          ) : (
            <>
              {filter === 'all' && hashtagSuggestions.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <AppIcon name="trending" size={IconSize.small} color={theme.accent} />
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
                      <AppIcon name="chevronRight" size={IconSize.small} color={theme.textSecondary} />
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
                    <AppIcon name="fanClub" size={IconSize.small} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('explore.fanClubs')}
                    </Text>
                  </View>
                  {matchedFanClubs.map((club) => (
                    <FanClubCard key={club.id} club={club} />
                  ))}
                </>
              )}

              {(filter === 'all' || filter === 'libepedia') && matchedLibepedia.length > 0 && (
                <>
                  <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
                    <AppIcon name="libepedia" size={IconSize.small} color={theme.accent} />
                    <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={1}>
                      {t('nav.libepedia')}
                    </Text>
                  </View>
                  {matchedLibepedia.map((page) => (
                    <LibepediaPageRow key={page.id} page={page} />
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
                      icon="search"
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
                <EmptyState icon="person" message={t('explore.noUserResults')} style={styles.emptyWrap} />
              )}
              {filter === 'articles' && matchedArticles.length === 0 && (
                <EmptyState icon="book" message={t('home.noArticles')} style={styles.emptyWrap} />
              )}
              {filter === 'fanClubs' && matchedFanClubs.length === 0 && (
                <EmptyState icon="fanClub" message={t('fanClub.emptySearch')} style={styles.emptyWrap} />
              )}
              {filter === 'libepedia' && matchedLibepedia.length === 0 && (
                <EmptyState icon="libepedia" message={t('libepedia.noSearchResults')} style={styles.emptyWrap} />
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
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
    paddingVertical: 0,
  },
  operatorBar: {
    flexGrow: 0,
    borderBottomWidth: Hairline,
  },
  operatorBarContent: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  operatorChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
  },
  operatorChipText: {
    ...Typography.footnote,
    fontWeight: '600',
  },
  filterBar: {
    flexDirection: 'row',
    borderBottomWidth: Hairline,
  },
  filterTab: {
    flex: 1,
    alignItems: 'center',
    paddingTop: Spacing.md,
    minHeight: TouchTarget,
  },
  filterTabText: {
    ...Typography.subhead,
    paddingHorizontal: Spacing.xs,
  },
  filterIndicator: {
    marginTop: Spacing.md,
    height: 3,
    width: 44,
    maxWidth: '80%',
    borderRadius: Radius.pill,
  },
  scrollContent: {
    paddingBottom: 140,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  spacedSection: {
    marginTop: Spacing.sm,
    borderTopWidth: Hairline,
  },
  sectionTitle: {
    flex: 1,
    ...Typography.headline,
  },
  clearAllText: {
    ...Typography.subheadStrong,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: Hairline,
  },
  recentMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  recentText: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
    fontWeight: '500',
  },
  recentRemove: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  trendTextCol: {
    gap: Spacing.xxs,
    flex: 1,
    minWidth: 0,
  },
  trendCategory: {
    ...Typography.caption,
  },
  trendTopic: {
    ...Typography.bodyStrong,
  },
  trendCount: {
    ...Typography.footnote,
  },
  velocityPill: {
    flexShrink: 0,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  velocityText: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    padding: Spacing.xxxl,
  },
});
