import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { TimelineMaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function ColumnShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width > TimelineMaxWidth + 2;

  return (
    <View style={[styles.outer, { backgroundColor: theme.background }]}>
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
