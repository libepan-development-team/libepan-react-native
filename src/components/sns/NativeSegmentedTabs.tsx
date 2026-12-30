import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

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

/**
 * Uses true native segmented controls on mobile:
 * - iOS: SwiftUI Picker (.segmented)
 * - Android: Jetpack Compose SingleChoiceSegmentedButtonRow
 * Keeps X-style crisp underline/pill tabs on web.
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
      <View
        style={[
          styles.pillContainer,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        {items.map((item) => {
          const active = item.id === selectedId;
          return (
            <Pressable
              key={item.id}
              onPress={() => onSelect(item.id)}
              style={[
                styles.pillItem,
                active && { backgroundColor: theme.background },
              ]}>
              <Text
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

  return (
    <View accessibilityRole="tablist" style={styles.tabRow}>
      {items.map((item) => {
        const active = item.id === selectedId;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            aria-selected={active}
            onPress={() => onSelect(item.id)}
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
                {item.label}
              </Text>
              {active && <View style={[styles.tabIndicator, { backgroundColor: theme.accent }]} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nativeWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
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
    fontSize: 14,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: '100%',
    minWidth: 44,
    borderRadius: 2,
  },
  pillContainer: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillItem: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
});
