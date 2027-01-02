import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Hairline, IconSize, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { LibepediaPageSummary } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

/** One LibePedia page in a list (top page, search results). */
export function LibepediaPageRow({ page }: { page: LibepediaPageSummary }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={page.title}
      onPress={() =>
        router.push({ pathname: '/libepedia/[title]', params: { title: page.title } })
      }
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: theme.border,
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
        },
      ]}>
      <AppIcon name="libepedia" size={IconSize.medium} color={theme.accent} />
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          {page.title}
        </Text>
        {page.summary.length > 0 && (
          <Text
            style={[styles.summary, { color: theme.textSecondary }]}
            numberOfLines={2}>
            {page.summary}
          </Text>
        )}
        <Text style={[styles.meta, { color: theme.textTertiary }]} numberOfLines={1}>
          {t('libepedia.revisionNumber', { count: page.currentRevisionNumber })}
          {' · '}
          {formatRelativeTime(page.updatedAt, undefined, locale)}
          {page.lastEditor ? ` · @${page.lastEditor.handle}` : ''}
        </Text>
      </View>
      <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    ...Typography.headline,
  },
  summary: {
    ...Typography.subhead,
  },
  meta: {
    ...Typography.caption,
  },
});
