import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { libepediaErrorMessage } from '@/components/libepedia/errors';
import { LibepediaHeader } from '@/components/libepedia/LibepediaHeader';
import { useWikiLinks } from '@/components/libepedia/useWikiLinks';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import {
  Hairline,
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
import type { LibepediaPage, LibepediaRevision } from '@/types/sns';
import { formatFullDate } from '@/utils/format';
import { canEditLibepedia } from '@/utils/libepedia';

/**
 * One old revision, read-only, with a revert action. Reverting copies
 * this version into a new revision; the history itself never changes.
 */
export default function LibepediaRevisionScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const params = useLocalSearchParams<{ title: string; rev: string }>();
  const title = typeof params.title === 'string' ? params.title : '';
  const revisionNumber = Number.parseInt(
    typeof params.rev === 'string' ? params.rev : '',
    10
  );
  const { currentUser } = useFeed();
  const [page, setPage] = useState<LibepediaPage | null | undefined>(undefined);
  const [revision, setRevision] = useState<LibepediaRevision | null>(null);
  const [reverting, setReverting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const wikiLinks = useWikiLinks(revision?.body ?? '');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await getRepositories().libepedia.getPageByTitle(title);
        if (cancelled) return;
        setPage(loaded);
        if (loaded && Number.isFinite(revisionNumber)) {
          const revisions = await getRepositories().libepedia.getRevisions(
            loaded.id
          );
          if (!cancelled) {
            setRevision(
              revisions.find((r) => r.revisionNumber === revisionNumber) ?? null
            );
          }
        }
      } catch {
        if (!cancelled) setPage(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [title, revisionNumber]);

  const canEdit = canEditLibepedia(currentUser);
  const isCurrent =
    page !== null &&
    page !== undefined &&
    revision !== null &&
    revision.revisionNumber === page.currentRevisionNumber;
  const canRevert =
    canEdit && page?.protectionLevel !== 'full' && revision !== null && !isCurrent;

  const executeRevert = async () => {
    if (!currentUser || !page || !revision || reverting) return;
    setReverting(true);
    setErrorMessage(null);
    try {
      const saved = await getRepositories().libepedia.revertToRevision(
        currentUser.id,
        page.id,
        revision.revisionNumber,
        page.currentRevisionNumber,
        t('libepedia.revertedSummary', { count: revision.revisionNumber })
      );
      router.replace({
        pathname: '/libepedia/[title]',
        params: { title: saved.title },
      });
    } catch (error) {
      setErrorMessage(libepediaErrorMessage(t, error));
      // Refresh the current-revision pointer so a retry after a
      // conflict uses the newest expected revision.
      try {
        const latest = await getRepositories().libepedia.getPageById(page.id);
        if (latest) setPage(latest);
      } catch {
        // Keep the stale page; the error message already explains.
      }
    } finally {
      setReverting(false);
    }
  };

  const confirmRevert = () => {
    const message = t('libepedia.revertConfirm', { count: revisionNumber });
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) {
        void executeRevert();
      }
      return;
    }
    Alert.alert(t('libepedia.revertToRevision'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('libepedia.revertToRevision'), onPress: () => void executeRevert() },
    ]);
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <LibepediaHeader
          title={t('libepedia.revisionNumber', { count: revisionNumber || 0 })}
        />
        {page === undefined ? (
          <ActivityIndicator style={styles.loading} color={theme.accent} />
        ) : page === null || revision === null ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.notFoundTitle')}
            message={t('libepedia.notFoundBody', { title })}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
                {isCurrent
                  ? t('libepedia.currentRevision')
                  : t('libepedia.oldRevisionNotice', {
                      count: revision.revisionNumber,
                    })}
                {'\n'}
                {revision.editor
                  ? `${revision.editor.displayName} @${revision.editor.handle}`
                  : t('libepedia.deletedEditor')}
                {' · '}
                {formatFullDate(revision.createdAt, locale)}
                {revision.editSummary ? `\n${revision.editSummary}` : ''}
              </Text>
              <View style={styles.noticeActions}>
                {!isCurrent && (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={t('libepedia.viewLatest')}
                    onPress={() =>
                      router.replace({
                        pathname: '/libepedia/[title]',
                        params: { title: page.title },
                      })
                    }
                    style={[styles.actionButton, { borderColor: theme.borderStrong }]}>
                    <Text style={[styles.actionButtonText, { color: theme.text }]}>
                      {t('libepedia.viewLatest')}
                    </Text>
                  </Pressable>
                )}
                {canRevert && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('libepedia.revertToRevision')}
                    disabled={reverting}
                    onPress={confirmRevert}
                    style={({ pressed }) => [
                      styles.actionButton,
                      {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent,
                        opacity: reverting
                          ? 0.4
                          : pressed
                            ? Motion.pressedOpacity
                            : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.actionButtonText,
                        { color: theme.inverseText },
                      ]}>
                      {t('libepedia.revertToRevision')}
                    </Text>
                  </Pressable>
                )}
              </View>
              {errorMessage && (
                <Text style={[styles.error, { color: theme.like }]}>
                  {errorMessage}
                </Text>
              )}
            </View>

            <Text style={[styles.pageTitle, { color: theme.text }]}>
              {page.title}
            </Text>
            {revision.summary.length > 0 && (
              <Text style={[styles.summary, { color: theme.text }]}>
                {revision.summary}
              </Text>
            )}
            <View style={styles.bodyWrap}>
              <ArticleBody body={revision.body} wikiLinks={wikiLinks} />
            </View>
            <View style={[styles.footer, { borderTopColor: theme.border }]}>
              <Text style={[styles.license, { color: theme.textSecondary }]}>
                {t('libepedia.license')}
              </Text>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { paddingVertical: Spacing.xxxl },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  noticeBox: {
    padding: Spacing.lg,
    borderRadius: Radius.medium,
    borderWidth: Hairline,
    gap: Spacing.md,
  },
  noticeText: {
    ...Typography.subhead,
  },
  noticeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  actionButtonText: {
    ...Typography.subheadStrong,
  },
  error: {
    ...Typography.subhead,
  },
  pageTitle: {
    ...Typography.largeTitle,
    marginTop: Spacing.lg,
  },
  summary: {
    ...Typography.body,
    lineHeight: 26,
    marginTop: Spacing.md,
  },
  bodyWrap: {
    marginTop: Spacing.lg,
  },
  footer: {
    marginTop: Spacing.xxxl,
    paddingTop: Spacing.lg,
    borderTopWidth: Hairline,
  },
  license: {
    ...Typography.footnote,
  },
});
