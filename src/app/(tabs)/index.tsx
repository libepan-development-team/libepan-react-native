import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import {
  FEED_SHORTCUT_EVENT,
  type FeedShortcutAction,
} from '@/components/sns/KeyboardShortcuts';
import { PostCard } from '@/components/sns/PostCard';
import { FeedSkeleton } from '@/components/sns/Skeleton';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { VideoFeed } from '@/components/sns/VideoFeed';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { HomeTab, RankedPost } from '@/types/sns';

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50, minimumViewTime: 600 };

const HOME_TABS: { id: HomeTab; labelKey: TranslationKey; icon: AppIconName }[] = [
  { id: 'for_you', labelKey: 'home.forYou', icon: 'sparkles' },
  { id: 'following', labelKey: 'home.following', icon: 'person' },
  { id: 'videos', labelKey: 'home.videos', icon: 'video' },
  { id: 'articles', labelKey: 'home.articles', icon: 'article' },
];

export default function HomeTimelineScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    isLoading,
    isRefreshing,
    feedMode,
    setFeedMode,
    rankedFeed,
    publishedArticles,
    refresh,
    toggleLike,
    toggleRepost,
    toggleBookmark,
    markPostsSeen,
  } = useFeed();

  const [activeTab, setActiveTab] = useState<HomeTab>(feedMode);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [headerHidden, setHeaderHidden] = useState(false);
  const headerHeightValue = useSharedValue(0);
  const lastScrollY = useSharedValue(0);
  const concealedHeight = useSharedValue(0);
  const hiddenValue = useSharedValue(false);
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -concealedHeight.value }],
  }));

  const revealHeader = () => {
    concealedHeight.value = 0;
    hiddenValue.value = false;
    setHeaderHidden(false);
  };

  const handleSelectTab = (tab: HomeTab) => {
    if (tab === activeTab) return;

    lastScrollY.value = 0;
    revealHeader();
    setActiveTab(tab);
    if (tab === 'for_you' || tab === 'following') {
      setFeedMode(tab);
    }
  };

  const handleScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const maxScrollY = Math.max(0, event.contentSize.height - event.layoutMeasurement.height);
      const scrollY = Math.max(0, Math.min(event.contentOffset.y, maxScrollY));
      const delta = scrollY - lastScrollY.value;
      lastScrollY.value = scrollY;

      const height = headerHeightValue.value;
      const next = Math.min(height, scrollY, Math.max(0, concealedHeight.value + delta));
      concealedHeight.value = next;
      const hidden = height > 0 && next >= height;
      if (hidden !== hiddenValue.value) {
        hiddenValue.value = hidden;
        scheduleOnRN(setHeaderHidden, hidden);
      }
    },
  });

  // Impressions feed the per-profile seen history; shown posts are
  // demoted on the next ranking pass, not reshuffled immediately.
  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { item: RankedPost }[] }) => {
      markPostsSeen(viewableItems.map((token) => token.item.post));
    },
    [markPostsSeen]
  );

  // Web keyboard navigation (j/k + l/r/t/b, see KeyboardShortcuts):
  // selection is an index into the post feed, cleared when leaving the
  // post tabs so a stale highlight never acts on an unseen post.
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const postListRef = useRef<FlatList<RankedPost>>(null);
  const isPostTab = activeTab === 'for_you' || activeTab === 'following';


  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onShortcut = (event: Event) => {
      if (!isPostTab || rankedFeed.length === 0) return;
      const action = (event as CustomEvent<FeedShortcutAction>).detail;
      if (action === 'next' || action === 'prev') {
        const next =
          selectedIndex < 0
            ? 0
            : Math.min(
                rankedFeed.length - 1,
                Math.max(0, selectedIndex + (action === 'next' ? 1 : -1))
              );
        setSelectedIndex(next);
        postListRef.current?.scrollToIndex({ index: next, animated: true, viewPosition: 0.2 });
        return;
      }
      const selected = rankedFeed[selectedIndex]?.post;
      if (!selected) return;
      if (action === 'open') router.push(`/post/${selected.id}`);
      else if (action === 'like') toggleLike(selected.id);
      else if (action === 'repost') toggleRepost(selected.id);
      else if (action === 'bookmark') toggleBookmark(selected.id);
      else if (action === 'reply')
        router.push({ pathname: '/compose', params: { replyTo: selected.id } });
    };
    window.addEventListener(FEED_SHORTCUT_EVENT, onShortcut);
    return () => window.removeEventListener(FEED_SHORTCUT_EVENT, onShortcut);
  }, [isPostTab, rankedFeed, selectedIndex, toggleLike, toggleRepost, toggleBookmark]);

  const renderPostItem = ({ item, index }: { item: RankedPost; index: number }) => (
    <PostCard
      post={item.post}
      keyboardFocused={isPostTab && index === selectedIndex}
      onLike={toggleLike}
      onRepost={toggleRepost}
      onBookmark={toggleBookmark}
    />
  );

  const topHeader = (
    <View style={[styles.topHeader, { borderBottomColor: theme.border }]}>
      <View style={styles.brandRow}>
        <SidebarTrigger />

        <View style={styles.logoWrap}>
          <Text style={[styles.logoText, { color: theme.text }]}>Libepan</Text>
          <View style={[styles.logoDot, { backgroundColor: theme.accent }]} />
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={() => router.push('/article/new')}
            hitSlop={8}
            accessibilityLabel={t('nav.writeArticle')}
            style={({ pressed }) => [
              styles.iconCircle,
              {
                backgroundColor: theme.backgroundElement,
                opacity: pressed ? Motion.pressedOpacity : 1,
              },
            ]}>
            <AppIcon name="editNote" size={IconSize.small} color={theme.text} />
          </Pressable>

        </View>
      </View>

      <View accessibilityRole="tablist" style={styles.tabRow}>
        {HOME_TABS.map(({ id, labelKey, icon }) => {
          const selected = id === activeTab;
          const label = t(labelKey);
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              aria-selected={selected}
              onPress={() => handleSelectTab(id)}
              style={({ pressed }) => [
                styles.tabBtn,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <AppIcon
                name={icon}
                size={IconSize.medium}
                color={selected ? theme.accent : theme.textSecondary}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: selected ? theme.text : theme.textSecondary,
                    fontWeight: selected ? '600' : '500',
                  },
                ]}>
                {label}
              </Text>
              {selected && (
                <View style={[styles.tabIndicator, { backgroundColor: theme.accent }]} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const writeBanner = (
    <Pressable
      onPress={() => router.push('/article/new')}
      style={({ pressed }) => [
        styles.writeBanner,
        {
          backgroundColor: theme.backgroundElement,
          borderBottomColor: theme.border,
          opacity: pressed ? Motion.pressedOpacity : 1,
        },
      ]}>
      <View style={[styles.writeBannerIcon, { backgroundColor: theme.accentSoft }]}>
        <AppIcon name="article" size={IconSize.medium} color={theme.accent} />
      </View>
      <View style={styles.writeBannerText}>
        <Text style={[styles.writeBannerTitle, { color: theme.text }]} numberOfLines={1}>
          {t('home.writeBannerTitle')}
        </Text>
        <Text style={[styles.writeBannerSub, { color: theme.textSecondary }]}>
          {t('home.writeBannerBody')}
        </Text>
      </View>
      <Text style={[styles.writeBannerCta, { color: theme.accent }]} numberOfLines={1}>
        {t('home.writeBannerCta')}
      </Text>
    </Pressable>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.feed}>
          <Animated.View
            aria-hidden={headerHidden}
            importantForAccessibility={headerHidden ? 'no-hide-descendants' : 'auto'}
            onFocus={headerHidden ? revealHeader : undefined}
            onLayout={(event) => {
              const height = event.nativeEvent.layout.height;
              headerHeightValue.value = height;
              setHeaderHeight(height);
            }}
            style={[
              styles.floatingHeader,
              { backgroundColor: theme.background },
              headerStyle,
            ]}>
            {topHeader}
          </Animated.View>
          {isLoading ? (
            <View style={[styles.loadingWrap, { marginTop: headerHeight }]}>
              <FeedSkeleton
                variant={
                  activeTab === 'articles'
                    ? 'articles'
                    : activeTab === 'videos'
                      ? 'videos'
                      : 'posts'
                }
                label={t('common.loading')}
              />
            </View>
          ) : activeTab === 'videos' ? (
            <VideoFeed
              headerHeight={headerHeight}
              isRefreshing={isRefreshing}
              onRefresh={() => void refresh()}
              onScroll={handleScroll}
            />
          ) : activeTab === 'articles' ? (
            <Animated.FlatList
              key={activeTab}
              data={publishedArticles}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <ArticleCard article={item} variant="list" />}
              contentContainerStyle={[styles.listContent, { paddingTop: headerHeight }]}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={() => void refresh()}
                  tintColor={theme.accent}
                  progressViewOffset={headerHeight}
                />
              }
              ListHeaderComponent={writeBanner}
              ListEmptyComponent={<EmptyState icon="book" title={t('home.noArticles')} />}
            />
          ) : (
            <Animated.FlatList
              ref={postListRef}
              key={activeTab}
              data={rankedFeed}
              onScrollToIndexFailed={(info) =>
                postListRef.current?.scrollToOffset({
                  offset: info.averageItemLength * info.index,
                  animated: true,
                })
              }
              keyExtractor={(item) => item.post.id}
              renderItem={renderPostItem}
              viewabilityConfig={VIEWABILITY_CONFIG}
              onViewableItemsChanged={handleViewableItemsChanged}
              contentContainerStyle={[styles.listContent, { paddingTop: headerHeight }]}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={() => void refresh()}
                  tintColor={theme.accent}
                  progressViewOffset={headerHeight}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  icon="sparkles"
                  title={t('home.noPosts')}
                  message={t('home.noPostsHint')}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/explore')}
                    style={({ pressed }) => [
                      styles.emptyCta,
                      { backgroundColor: theme.accent },
                      pressed && {
                        opacity: Motion.pressedOpacity,
                        transform: [{ scale: Motion.pressedScale }],
                      },
                    ]}>
                    <Text
                      style={[styles.emptyCtaText, { color: theme.inverseText }]}
                      numberOfLines={1}>
                      {t('home.findUsers')}
                    </Text>
                  </Pressable>
                </EmptyState>
              }
            />
          )}
        </View>

        <FloatingComposeButton />
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  feed: {
    flex: 1,
    overflow: 'hidden',
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  topHeader: {
    borderBottomWidth: Hairline,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  logoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginLeft: Spacing.xxxl,
  },
  logoText: {
    ...Typography.title,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: Spacing.sm,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
  },
  tabBtn: {
    flex: 1,
    paddingHorizontal: Spacing.xxs,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    gap: Spacing.xxs,
    paddingBottom: Spacing.xs,
  },
  tabLabel: {
    ...Typography.caption,
    maxWidth: '100%',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: 44,
    borderRadius: Radius.pill,
  },
  writeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderBottomWidth: Hairline,
  },
  writeBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  writeBannerText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  writeBannerTitle: {
    ...Typography.callout,
    fontWeight: '600',
  },
  writeBannerSub: {
    ...Typography.footnote,
  },
  writeBannerCta: {
    flexShrink: 0,
    ...Typography.subheadStrong,
  },
  loadingWrap: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 140,
  },
  emptyCta: {
    maxWidth: '100%',
    minHeight: TouchTarget,
    justifyContent: 'center',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  emptyCtaText: {
    ...Typography.subheadStrong,
  },
});
