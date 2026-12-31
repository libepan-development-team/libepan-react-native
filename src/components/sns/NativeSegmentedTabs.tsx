import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  Elevation,
  Hairline,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useResolvedColorScheme } from '@/context/AppSettingsContext';
import { useTheme } from '@/hooks/use-theme';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
}

export interface NativeSegmentedTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  selectedId: T;
  onSelect: (id: T) => void;
  /** Compact pill style for headers on web. */
  variant?: 'underline' | 'pill';
}

const INDICATOR_TIMING = {
  duration: Motion.duration.standard,
  easing: Easing.bezier(...Motion.easing.inOut),
};

/**
 * Uses true native segmented controls on mobile:
 * - iOS: SwiftUI Picker (.segmented)
 * - Android: Jetpack Compose SingleChoiceSegmentedButtonRow
 * Web gets the same quiet treatment: a monochrome underline / pill thumb that
 * slides between segments on the shared Motion timing instead of jumping.
 */
export function NativeSegmentedTabs<T extends string>({
  items,
  selectedId,
  onSelect,
  variant = 'underline',
}: NativeSegmentedTabsProps<T>) {
  const theme = useTheme();
  const colorScheme = useResolvedColorScheme();
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId)
  );

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeWrap}>
        <SegmentedControl
          values={items.map((item) => item.label)}
          selectedIndex={selectedIndex}
          appearance={colorScheme === 'dark' ? 'dark' : 'light'}
          tintColor={Platform.OS === 'android' ? theme.accentSoft : undefined}
          onChange={(event) => {
            const next = items[event.nativeEvent.selectedSegmentIndex];
            if (next) {
              onSelect(next.id);
            }
          }}
        />
      </View>
    );
  }

  if (variant === 'pill') {
    return (
      <PillTabs items={items} selectedIndex={selectedIndex} onSelect={onSelect} />
    );
  }

  return (
    <UnderlineTabs items={items} selectedIndex={selectedIndex} onSelect={onSelect} />
  );
}

interface WebTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  selectedIndex: number;
  onSelect: (id: T) => void;
}

function UnderlineTabs<T extends string>({ items, selectedIndex, onSelect }: WebTabsProps<T>) {
  const theme = useTheme();
  const [rowWidth, setRowWidth] = useState(0);
  const indicatorX = useSharedValue(0);
  const placed = useRef(false);

  const segmentWidth = items.length > 0 ? rowWidth / items.length : 0;
  const indicatorWidth = Math.max(0, Math.min(56, segmentWidth - Spacing.lg));
  const targetX = segmentWidth * selectedIndex + (segmentWidth - indicatorWidth) / 2;

  useEffect(() => {
    if (rowWidth === 0) return;
    if (!placed.current) {
      placed.current = true;
      indicatorX.set(targetX);
    } else {
      indicatorX.set(withTiming(targetX, INDICATOR_TIMING));
    }
  }, [indicatorX, rowWidth, targetX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={styles.tabRow}
      onLayout={(event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width)}>
      {items.map((item, index) => {
        const active = index === selectedIndex;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            aria-selected={active}
            onPress={() => onSelect(item.id)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.tabBtn,
              (pressed || hovered) && { backgroundColor: theme.backgroundElement },
              pressed && { opacity: Motion.pressedOpacity },
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: active ? theme.text : theme.textSecondary,
                  fontWeight: active ? '700' : '500',
                },
              ]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
      {rowWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.tabIndicator,
            { width: indicatorWidth, backgroundColor: theme.accent },
            indicatorStyle,
          ]}
        />
      )}
    </View>
  );
}

function PillTabs<T extends string>({ items, selectedIndex, onSelect }: WebTabsProps<T>) {
  const theme = useTheme();
  const [layouts, setLayouts] = useState<Record<number, { x: number; width: number }>>({});
  const thumbX = useSharedValue(0);
  const thumbWidth = useSharedValue(0);
  const placed = useRef(false);

  const selectedLayout = layouts[selectedIndex];

  useEffect(() => {
    if (!selectedLayout) return;
    if (!placed.current) {
      placed.current = true;
      thumbX.set(selectedLayout.x);
      thumbWidth.set(selectedLayout.width);
    } else {
      thumbX.set(withTiming(selectedLayout.x, INDICATOR_TIMING));
      thumbWidth.set(withTiming(selectedLayout.width, INDICATOR_TIMING));
    }
  }, [selectedLayout, thumbWidth, thumbX]);

  const thumbStyle = useAnimatedStyle(() => ({
    width: thumbWidth.value,
    transform: [{ translateX: thumbX.value }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.pillContainer,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      {selectedLayout && (
        <Animated.View
          pointerEvents="none"
          style={[styles.pillThumb, { backgroundColor: theme.background }, thumbStyle]}
        />
      )}
      {items.map((item, index) => {
        const active = index === selectedIndex;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            aria-selected={active}
            hitSlop={{ top: Spacing.sm, bottom: Spacing.sm }}
            onPress={() => onSelect(item.id)}
            onLayout={(event: LayoutChangeEvent) => {
              const { x, width } = event.nativeEvent.layout;
              setLayouts((prev) =>
                prev[index]?.x === x && prev[index]?.width === width
                  ? prev
                  : { ...prev, [index]: { x, width } }
              );
            }}
            style={({ pressed }) => [
              styles.pillItem,
              pressed && { opacity: Motion.pressedOpacity },
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.pillLabel,
                { color: active ? theme.text : theme.textSecondary },
              ]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nativeWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs + 2,
    paddingBottom: Spacing.sm + 2,
  },
  tabRow: {
    flexDirection: 'row',
    position: 'relative',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TouchTarget,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  tabLabel: {
    ...Typography.subhead,
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 3,
    borderRadius: Radius.pill,
  },
  pillContainer: {
    flexDirection: 'row',
    position: 'relative',
    padding: Spacing.xxs,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
  },
  pillThumb: {
    position: 'absolute',
    top: Spacing.xxs,
    bottom: Spacing.xxs,
    left: 0,
    borderRadius: Radius.pill,
    ...Elevation.card,
  },
  pillItem: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
    zIndex: 1,
  },
  pillLabel: {
    ...Typography.captionStrong,
  },
});
