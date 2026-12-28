import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlgorithmSheet } from '@/components/sns/AlgorithmSheet';
import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { PostCard } from '@/components/sns/PostCard';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { RANKING_PRESETS } from '@/services/algorithm';
import type { FeedMode, RankedPost } from '@/types/sns';

const FEED_TABS: { id: FeedMode; label: string }[] = [
  { id: 'for_you', label: 'おすすめ' },
  { id: 'following', label: 'フォロー中' },
];

export default function HomeTimelineScreen() {
  const theme = useTheme();
  const {
    isLoading,
    isRefreshing,
    currentUser,
    feedMode,
    setFeedMode,
    presetId,
    showAlgorithmDebug,
    setShowAlgorithmDebug,
    rankedFeed,
    refresh,
    toggleLike,
    toggleRepost,
    toggleBookmark,
  } = useFeed();

  const [tunerVisible, setTunerVisible] = useState(false);
  const activePreset = RANKING_PRESETS[presetId];

  const renderItem = ({ item }: { item: RankedPost }) => (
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

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.topHeader, { borderBottomColor: theme.border }]}>
          <View style={styles.brandRow}>
            <Pressable
              onPress={() => router.push('/profile')}
              hitSlop={8}
              accessibilityLabel="プロフィールを開く">
              <Avatar
                name={currentUser?.displayName ?? 'L'}
                color={currentUser?.avatarColor ?? theme.accent}
                size={32}
              />
            </Pressable>

            <View style={styles.logoWrap}>
              <Text style={[styles.logoText, { color: theme.text }]}>Libepan</Text>
              <View style={[styles.logoDot, { backgroundColor: theme.accent }]} />
            </View>

            <Pressable
              onPress={() => setTunerVisible(true)}
              hitSlop={8}
              accessibilityLabel="タイムラインアルゴリズムを調整"
              style={({ pressed }) => [
                styles.tunerBtn,
                {
                  backgroundColor: showAlgorithmDebug ? theme.accentSoft : theme.backgroundElement,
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

          <View style={styles.tabRow}>
            {FEED_TABS.map((tab) => {
              const active = feedMode === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setFeedMode(tab.id)}
                  style={({ pressed }) => [
                    styles.tabBtn,
                    pressed && { backgroundColor: theme.backgroundElement },
                  ]}>
                  <View style={styles.tabLabelWrap}>
                    <Text
                      style={[
                        styles.tabLabel,
                        {
                          color: active ? theme.text : theme.textSecondary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}>
                      {tab.label}
                    </Text>
                    {active && (
                      <View style={[styles.tabIndicator, { backgroundColor: theme.accent }]} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.algoBar,
            { backgroundColor: theme.backgroundElement, borderBottomColor: theme.border },
          ]}>
          <Pressable onPress={() => setTunerVisible(true)} style={styles.algoPillLeft}>
            <AppIcon name="sparkles" size={14} color={theme.accent} />
            <Text style={[styles.algoBarText, { color: theme.textSecondary }]}>
              アルゴリズム:{' '}
              <Text style={{ color: theme.text, fontWeight: '700' }}>{activePreset.label}</Text>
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

        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={theme.accent} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              タイムラインを計算中...
            </Text>
          </View>
        ) : (
          <FlatList
            data={rankedFeed}
            keyExtractor={(item) => item.post.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => void refresh()}
                tintColor={theme.accent}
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

        <FloatingComposeButton />
        <AlgorithmSheet visible={tunerVisible} onClose={() => setTunerVisible(false)} />
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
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
  tunerBtn: {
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
    paddingTop: 10,
  },
  tabLabelWrap: {
    alignItems: 'center',
    paddingBottom: 12,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 15,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: '100%',
    minWidth: 56,
    borderRadius: 2,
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
    paddingBottom: 96,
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
