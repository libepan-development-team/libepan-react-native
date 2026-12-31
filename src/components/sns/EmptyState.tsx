import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { useTheme } from '@/hooks/use-theme';

interface EmptyStateProps {
  icon?: AppIconName;
  title?: string;
  message?: string;
  /** Extra content under the message, e.g. a call-to-action button. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Centered empty-list placeholder shared by feed-like screens. */
export function EmptyState({ icon, title, message, children, style }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, style]}>
      {icon ? <AppIcon name={icon} size={32} color={theme.textSecondary} /> : null}
      {title ? <Text style={[styles.title, { color: theme.text }]}>{title}</Text> : null}
      {message ? (
        <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 8,
    padding: 40,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
  },
});
