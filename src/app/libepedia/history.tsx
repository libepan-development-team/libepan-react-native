import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LibepediaHeader } from '@/components/libepedia/LibepediaHeader';
import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import {
  Hairline,
  IconSize,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { getRepositories } from '@/services/repositories';
import type { LibepediaPage, LibepediaRevision } from '@/types/sns';
import { formatFullDate } from '@/utils/format';

/**
 * Revision history: every version with its editor, edit summary and
 * time. History is public and immutable — this transparency is what
 * makes collaborative editing trustworthy.
 */
export default function LibepediaHistoryScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { title: titleParam } = useLocalSearchParams<{ title: string }>();
  const title = typeof titleParam === 'string' ? titleParam : '';
  const [page, setPage] = useState<LibepediaPage | null | undefined>(undefined);
  const [revisions, setRevisions] = useState<LibepediaRevision[]>([]);

  const load = useCallback(async () => {
    try {
      const loaded = await getRepositories().libepedia.getPageByTitle(title);
      setPage(loaded);
      if (loaded) {
        setRevisions(
          await getRepositories().libepedia.getRevisions(loaded.id)
        );
      }
    } catch {
      setPage(null);
    }
  }, [title]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <LibepediaHeader title={t('libepedia.history')} />
        {page === undefined ? (
          <ActivityIndicator style={styles.loading} color={theme.accent} />
        ) : page === null ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.notFoundTitle')}
            message={t('libepedia.notFoundBody', { title })}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>
              {page.title}
            </Text>
            {revisions.map((revision) => {
              const isCurrent =
                revision.revisionNumber === page.currentRevisionNumber;
              return (
                <Pressable
                  key={revision.id}
                  accessibilityRole="link"
                  accessibilityLabel={t('libepedia.revisionNumber', {
                    count: revision.revisionNumber,
                  })}
                  onPress={() =>
                    router.push({
                      pathname: '/libepedia/revision',
                      params: {
                        title: page.title,
                        rev: String(revision.revisionNumber),
                      },
                    })
                  }
                  style={({ pressed }) => [
                    styles.row,
                    {
                      borderBottomColor: theme.border,
                      backgroundColor: pressed
                        ? theme.backgroundElement
                        : theme.background,
                    },
                  ]}>
                  {revision.editor ? (
                    <Avatar
                      name={revision.editor.displayName}
                      color={revision.editor.avatarColor}
                      uri={revision.editor.avatarUrl}
                      size={40}
                    />
                  ) : (
                    <View
                      style={[
                        styles.deletedAvatar,
                        { backgroundColor: theme.backgroundElement },
                      ]}>
                      <AppIcon
                        name="person"
                        size={IconSize.small}
                        color={theme.textTertiary}
                      />
                    </View>
                  )}
                  <View style={styles.textCol}>
                    <View style={styles.titleRow}>
                      <Text
                        style={[styles.revisionTitle, { color: theme.text }]}
                        numberOfLines={1}>
                        {t('libepedia.revisionNumber', {
                          count: revision.revisionNumber,
                        })}
                      </Text>
                      {isCurrent && (
                        <View
                          style={[
                            styles.currentBadge,
                            { backgroundColor: theme.accentSoft },
                          ]}>
                          <Text
                            style={[styles.currentBadgeText, { color: theme.accent }]}>
                            {t('libepedia.currentRevision')}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[styles.editSummary, { color: theme.textSecondary }]}
                      numberOfLines={2}>
                      {revision.editSummary || t('libepedia.editSummaryEmpty')}
                    </Text>
                    <Text
                      style={[styles.meta, { color: theme.textTertiary }]}
                      numberOfLines={1}>
                      {revision.editor
                        ? `${revision.editor.displayName} @${revision.editor.handle}`
                        : t('libepedia.deletedEditor')}
                      {' · '}
                      {formatFullDate(revision.createdAt, locale)}
                    </Text>
                  </View>
                  <AppIcon
                    name="chevronRight"
                    size={IconSize.small}
                    color={theme.textTertiary}
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { paddingVertical: Spacing.xxxl },
  scrollContent: { paddingBottom: Spacing.xxxl },
  pageTitle: {
    ...Typography.title,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  deletedAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  revisionTitle: {
    ...Typography.bodyStrong,
  },
  currentBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  currentBadgeText: {
    ...Typography.captionStrong,
  },
  editSummary: {
    ...Typography.subhead,
  },
  meta: {
    ...Typography.caption,
  },
});
