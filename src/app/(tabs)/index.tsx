import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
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
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { PostCard } from '@/components/sns/PostCard';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { useDrawer } from '@/context/DrawerContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { RANKING_PRESETS } from '@/services/algorithm';
import type { HomeTab, RankedPost } from '@/types/sns';

const HOME_TABS: { id: HomeTab; label: string; icon: AppIconName }[] = [
  { id: 'for_you', label: 'おすすめ', icon: 'sparkles' },
  { id: 'following', label: 'フォロー中', icon: 'person' },
  { id: 'articles', label: '記事', icon: 'article' },
];

export default function HomeTimelineScreen() {
  const theme = useTheme();
  const { openAlgorithmSheet } = useDrawer();
  const {
    isLoading,
    isRefreshing,
    feedMode,
    setFeedMode,
    presetId,
    showAlgorithmDebug,
    setShowAlgorithmDebug,
    rankedFeed,
    publishedArticles,
    refresh,
    toggleLike,
    toggleRepost,
    toggleBookmark,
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
  const activePreset = RANKING_PRESETS[presetId];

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

  const renderPostItem = ({ item }: { item: RankedPost }) => (
    <PostCard
      post={item.post}
      rankScore={item.score}
      breakdown={item.breakdown}
      reasons={item.reasons}
      showDebug={showAlgorithmDebug}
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
            accessibilityLabel="記事を書く"
            style={({ pressed }) => [
              styles.iconCircle,
              {
                backgroundColor: theme.backgroundElement,
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <AppIcon name="editNote" size={18} color={theme.text} />
          </Pressable>

          <Pressable
            onPress={openAlgorithmSheet}
            hitSlop={8}
            accessibilityLabel="タイムラインアルゴリズムを調整"
            style={({ pressed }) => [
              styles.iconCircle,
              {
                backgroundColor: showAlgorithmDebug
                  ? theme.accentSoft
                  : theme.backgroundElement,
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <AppIcon
              name="tune"
              size={18}
              color={showAlgorithmDebug ? theme.accent : theme.text}
            />
          </Pressable>
        </View>
      </View>

      <View accessibilityRole="tablist" style={styles.tabRow}>
        {HOME_TABS.map(({ id, label, icon }) => {
          const selected = id === activeTab;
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
                size={20}
                color={selected ? theme.accent : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: selected ? theme.text : theme.textSecondary,
                    fontWeight: selected ? '700' : '500',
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

  const algorithmBar = (
    <View
      style={[
        styles.algoBar,
        { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border },
      ]}>
      <Pressable onPress={openAlgorithmSheet} style={styles.algoPillLeft}>
        <AppIcon name="sparkles" size={14} color={theme.accent} />
        <Text style={[styles.algoBarText, { color: theme.textSecondary }]}>
          アルゴリズム:{' '}
          <Text style={{ color: theme.text, fontWeight: '700' }}>
            {activePreset.label}
          </Text>
        </Text>
      </Pressable>

      <Pressable
        onPress={() => setShowAlgorithmDebug(!showAlgorithmDebug)}
        hitSlop={6}
        style={[
          styles.debugTogglePill,
          {
            backgroundColor: showAlgorithmDebug ? theme.accent : theme.background,
            borderColor: showAlgorithmDebug ? theme.accent : theme.borderStrong,
          },
        ]}>
        <Text
          style={[
            styles.debugToggleText,
            { color: showAlgorithmDebug ? '#FFFFFF' : theme.textSecondary },
          ]}>
          {showAlgorithmDebug ? 'スコア表示中' : 'スコア表示'}
        </Text>
      </Pressable>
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
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <View style={[styles.writeBannerIcon, { backgroundColor: theme.accentSoft }]}>
        <AppIcon name="article" size={20} color={theme.accent} />
      </View>
      <View style={styles.writeBannerText}>
        <Text style={[styles.writeBannerTitle, { color: theme.text }]}>
          新しい記事を書く
        </Text>
        <Text style={[styles.writeBannerSub, { color: theme.textSecondary }]}>
          見出し・引用・コード付きの長文ブログをタイムラインに公開
        </Text>
      </View>
      <Text style={[styles.writeBannerCta, { color: theme.accent }]}>作成 →</Text>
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
            {activeTab !== 'articles' && algorithmBar}
          </Animated.View>
          {isLoading ? (
            <View style={[styles.loadingWrap, { marginTop: headerHeight }]}>
              <ActivityIndicator size="small" color={theme.accent} />
              {activeTab !== 'articles' && (
                <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
                  タイムラインを計算中...
                </Text>
              )}
            </View>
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
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <AppIcon name="book" size={32} color={theme.textSecondary} />
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    公開された記事はまだありません
                  </Text>
                </View>
              }
            />
          ) : (
            <Animated.FlatList
              key={activeTab}
              data={rankedFeed}
              keyExtractor={(item) => item.post.id}
              renderItem={renderPostItem}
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
                <View style={styles.emptyWrap}>
                  <AppIcon name="sparkles" size={32} color={theme.textSecondary} />
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    表示できる投稿がありません
                  </Text>
                  <Text style={[styles.emptyDesc, { color: theme.textSecondary }]}>
                    検索タブからユーザーをフォローすると、ここにタイムラインが表示されます。
                  </Text>
                  <Pressable
                    onPress={() => router.push('/explore')}
                    style={[styles.emptyCta, { backgroundColor: theme.accent }]}>
                    <Text style={styles.emptyCtaText}>おすすめユーザーを探す</Text>
                  </Pressable>
                </View>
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  logoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 28,
  },
  logoText: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    gap: 2,
    paddingBottom: 4,
  },
  tabLabel: {
    fontSize: 11,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: 44,
    borderRadius: 2,
  },
  writeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  writeBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  writeBannerText: {
    flex: 1,
    gap: 2,
  },
  writeBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  writeBannerSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  writeBannerCta: {
    fontSize: 13,
    fontWeight: '700',
  },
  algoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  algoPillLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  algoBarText: {
    fontSize: 12,
  },
  debugTogglePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  debugToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
  },
  listContent: {
    paddingBottom: 140,
  },
  emptyWrap: {
    padding: 40,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyCta: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
