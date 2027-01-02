import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LibepediaHeader } from '@/components/libepedia/LibepediaHeader';
import { useWikiLinks } from '@/components/libepedia/useWikiLinks';
import { AnchoredMenuButton } from '@/components/sns/AnchoredMenu';
import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { ReportSheet } from '@/components/sns/ReportSheet';
import {
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { getRepositories } from '@/services/repositories';
import type { LibepediaPage } from '@/types/sns';
import { formatFullDate } from '@/utils/format';
import { canEditLibepedia } from '@/utils/libepedia';

/**
 * LibePedia page: lead summary, Markdown body with [[wiki links]]
 * (red links lead to creation), last-editor attribution, edit/history
 * actions, and the CC BY-SA license note.
 */
export default function LibepediaPageScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { title: titleParam } = useLocalSearchParams<{ title: string }>();
  const title = typeof titleParam === 'string' ? titleParam : '';
  const { currentUser } = useFeed();
  const [page, setPage] = useState<LibepediaPage | null | undefined>(undefined);
  const [reportOpen, setReportOpen] = useState(false);
  const wikiLinks = useWikiLinks(page?.body ?? '');

  const load = useCallback(async () => {
    try {
      setPage(await getRepositories().libepedia.getPageByTitle(title));
    } catch {
      setPage(null);
    }
  }, [title]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const canEdit = canEditLibepedia(currentUser);
  const isProtected = page?.protectionLevel === 'full';

  const headerRight = page ? (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('libepedia.history')}
        hitSlop={8}
        onPress={() =>
          router.push({
            pathname: '/libepedia/history',
            params: { title: page.title },
          })
        }
        style={styles.headerAction}>
        <AppIcon name="clock" size={IconSize.medium} color={theme.text} />
      </Pressable>
      <AnchoredMenuButton
        accessibilityLabel={t('libepedia.menu')}
        items={[
          {
            id: 'share',
            title: t('common.share'),
            icon: 'share',
            onPress: () => {
              void Share.share({
                message: `${page.title}\n${page.summary}`,
              }).catch(() => undefined);
            },
          },
          {
            id: 'report',
            title: t('libepedia.reportPage'),
            icon: 'flag',
            destructive: true,
            onPress: () => setReportOpen(true),
          },
        ]}>
        <AppIcon name="more" size={IconSize.medium} color={theme.text} />
      </AnchoredMenuButton>
    </>
  ) : undefined;

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <LibepediaHeader title={page?.title ?? title} right={headerRight} />

        {page === undefined ? (
          <ActivityIndicator style={styles.loading} color={theme.accent} />
        ) : page === null ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.notFoundTitle')}
            message={t('libepedia.notFoundBody', { title })}>
            {canEdit ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('libepedia.createThisPage')}
                onPress={() =>
                  router.push({ pathname: '/libepedia/new', params: { title } })
                }
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: theme.accent,
                    opacity: pressed ? Motion.pressedOpacity : 1,
                  },
                ]}>
                <Text style={[styles.primaryButtonText, { color: theme.inverseText }]}>
                  {t('libepedia.createThisPage')}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.notice, { color: theme.textSecondary }]}>
                {t('libepedia.privateProfileNotice')}
              </Text>
            )}
          </EmptyState>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>{page.title}</Text>
            {page.summary.length > 0 && (
              <Text style={[styles.summary, { color: theme.text }]}>
                {page.summary}
              </Text>
            )}

            <View style={[styles.metaRow, { borderBottomColor: theme.border }]}>
              <Text
                style={[styles.meta, { color: theme.textSecondary }]}
                numberOfLines={2}>
                {t('libepedia.revisionNumber', {
                  count: page.currentRevisionNumber,
                })}
                {' · '}
                {t('libepedia.lastEditedBy', {
                  name: page.lastEditor
                    ? `@${page.lastEditor.handle}`
                    : t('libepedia.deletedEditor'),
                  date: formatFullDate(page.updatedAt, locale),
                })}
              </Text>
              {canEdit && !isProtected && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('libepedia.editPage')}
                  onPress={() =>
                    router.push({
                      pathname: '/libepedia/edit',
                      params: { title: page.title },
                    })
                  }
                  style={({ pressed }) => [
                    styles.editButton,
                    {
                      borderColor: theme.borderStrong,
                      opacity: pressed ? Motion.pressedOpacity : 1,
                    },
                  ]}>
                  <AppIcon name="edit" size={IconSize.small} color={theme.text} />
                  <Text style={[styles.editButtonText, { color: theme.text }]}>
                    {t('common.edit')}
                  </Text>
                </Pressable>
              )}
            </View>

            {isProtected && (
              <Text style={[styles.notice, { color: theme.textSecondary }]}>
                {t('libepedia.protectedNotice')}
              </Text>
            )}
            {!canEdit && (
              <Text style={[styles.notice, { color: theme.textSecondary }]}>
                {t('libepedia.privateProfileNotice')}
              </Text>
            )}

            <View style={styles.bodyWrap}>
              <ArticleBody body={page.body} wikiLinks={wikiLinks} />
            </View>

            <View style={[styles.footer, { borderTopColor: theme.border }]}>
              <Text style={[styles.license, { color: theme.textSecondary }]}>
                {t('libepedia.license')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('libepedia.history')}
                onPress={() =>
                  router.push({
                    pathname: '/libepedia/history',
                    params: { title: page.title },
                  })
                }
                style={styles.historyLink}>
                <AppIcon name="clock" size={IconSize.small} color={theme.accent} />
                <Text style={[styles.historyLinkText, { color: theme.accent }]}>
                  {t('libepedia.history')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        )}

        {page && (
          <ReportSheet
            visible={reportOpen}
            targetType="libepedia"
            targetId={page.id}
            onClose={() => setReportOpen(false)}
          />
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { paddingVertical: Spacing.xxxl },
  headerAction: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  pageTitle: {
    ...Typography.largeTitle,
  },
  summary: {
    ...Typography.body,
    lineHeight: 26,
    marginTop: Spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    borderBottomWidth: Hairline,
  },
  meta: {
    ...Typography.footnote,
    flex: 1,
    minWidth: 0,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  editButtonText: {
    ...Typography.subheadStrong,
  },
  notice: {
    ...Typography.footnote,
    marginTop: Spacing.md,
  },
  bodyWrap: {
    marginTop: Spacing.lg,
  },
  footer: {
    marginTop: Spacing.xxxl,
    paddingTop: Spacing.lg,
    borderTopWidth: Hairline,
    gap: Spacing.md,
  },
  license: {
    ...Typography.footnote,
  },
  historyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
  },
  historyLinkText: {
    ...Typography.subheadStrong,
  },
  primaryButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  primaryButtonText: {
    ...Typography.bodyStrong,
  },
});
