import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  DesktopColumnGap,
  DesktopRightRailBreakpoint,
  DesktopRightRailWidth,
  TimelineMaxWidth,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isDesktopModalRoute } from '@/utils/desktopLayout';

export function ColumnShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const isWide = width > TimelineMaxWidth + 2;
  const hasDesktopRightRail =
    Platform.OS === 'web' &&
    width >= DesktopRightRailBreakpoint &&
    !isDesktopModalRoute(pathname);

  return (
    <View
      style={[
        styles.outer,
        hasDesktopRightRail && { paddingRight: DesktopRightRailWidth + DesktopColumnGap },
        { backgroundColor: theme.background },
      ]}>
      <View
        style={[
          styles.inner,
          {
            backgroundColor: theme.background,
            borderLeftColor: theme.border,
            borderRightColor: theme.border,
            borderLeftWidth: isWide ? StyleSheet.hairlineWidth : 0,
            borderRightWidth: isWide ? StyleSheet.hairlineWidth : 0,
          },
        ]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    alignItems: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: TimelineMaxWidth,
  },
});
