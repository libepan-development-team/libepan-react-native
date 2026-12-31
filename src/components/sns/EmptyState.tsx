import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { IconSize, Radius, Spacing, Typography } from '@/constants/theme';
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
      {icon ? (
        <View style={[styles.iconCircle, { backgroundColor: theme.accentSoft }]}>
          <AppIcon name={icon} size={IconSize.xlarge} color={theme.accent} />
        </View>
      ) : null}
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
    gap: Spacing.md,
    paddingHorizontal: Spacing.xxxl,
    paddingVertical: Spacing.xxxl,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    ...Typography.headline,
    textAlign: 'center',
  },
  message: {
    ...Typography.subhead,
    textAlign: 'center',
    maxWidth: 320,
  },
});
