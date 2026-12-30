import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { TimelineMaxWidth } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import type { VideoCategory } from '@/types/sns';

import { AppIcon } from './AppIcon';
import { VideoCard } from './VideoCard';

const CATEGORIES: ('すべて' | VideoCategory)[] = [
  'すべて',
  'テクノロジー',
  'デザイン',
  '音楽',
  'ゲーム',
  '日常',
];

interface VideoFeedProps {
  headerHeight: number;
  isRefreshing: boolean;
  onRefresh: () => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/** YouTube-style video feed: category chips + thumbnail card grid. */
export function VideoFeed({ headerHeight, isRefreshing, onRefresh, onScroll }: VideoFeedProps) {
  const theme = useTheme();
  const { videos } = useFeed();
  const { width } = useWindowDimensions();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('すべて');

  const columnWidth = Math.min(width, TimelineMaxWidth);
  const numColumns = columnWidth >= 560 ? 2 : 1;

  const filtered = useMemo(
    () =>
      (category === 'すべて' ? videos : videos.filter((v) => v.category === category))
        .slice()
        .sort((a, b) => b.stats.views - a.stats.views),
    [category, videos]
  );

  const chips = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}>
      {CATEGORIES.map((item) => {
        const selected = item === category;
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            aria-selected={selected}
            onPress={() => setCategory(item)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: selected ? theme.inverseBg : theme.backgroundElement,
                opacity: pressed ? 0.75 : 1,
              },
            ]}>
            <Text
              style={[
                styles.chipText,
                { color: selected ? theme.inverseText : theme.text },
              ]}>
              {item}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <Animated.FlatList
      key={`videos-${numColumns}`}
      data={filtered}
      numColumns={numColumns}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <VideoCard video={item} />}
      contentContainerStyle={[styles.listContent, { paddingTop: headerHeight }]}
      columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          tintColor={theme.accent}
          progressViewOffset={headerHeight}
        />
      }
      ListHeaderComponent={chips}
      ListEmptyComponent={
        <View style={styles.emptyWrap}>
          <AppIcon name="video" size={32} color={theme.textSecondary} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            このカテゴリの動画はまだありません
          </Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 140,
    paddingHorizontal: 8,
  },
  columnWrapper: {
    alignItems: 'flex-start',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyWrap: {
    padding: 40,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
});
