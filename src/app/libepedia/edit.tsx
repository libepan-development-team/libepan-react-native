import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { libepediaErrorMessage } from '@/components/libepedia/errors';
import { LibepediaEditor } from '@/components/libepedia/LibepediaEditor';
import { LibepediaHeader } from '@/components/libepedia/LibepediaHeader';
import { useWikiLinks } from '@/components/libepedia/useWikiLinks';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import {
  Hairline,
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
import {
  canEditLibepedia,
  LIBEPEDIA_ERROR,
  libepediaErrorCode,
} from '@/utils/libepedia';

/**
 * Edit a LibePedia page with optimistic locking: the revision number
 * the editor started from is sent with the save. If someone else saved
 * in the meantime, the save is rejected (never overwritten), the latest
 * version can be inspected, and the editor can reload it and re-apply
 * their changes.
 */
export default function LibepediaEditScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { title: titleParam } = useLocalSearchParams<{ title: string }>();
  const title = typeof titleParam === 'string' ? titleParam : '';
  const { currentUser } = useFeed();
  const [page, setPage] = useState<LibepediaPage | null | undefined>(undefined);
  const [expectedRevision, setExpectedRevision] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictPage, setConflictPage] = useState<LibepediaPage | null>(null);
  const [showLatest, setShowLatest] = useState(false);
  const latestWikiLinks = useWikiLinks(conflictPage?.body ?? '');

  useEffect(() => {
    let cancelled = false;
    getRepositories()
      .libepedia.getPageByTitle(title)
      .then((loaded) => {
        if (cancelled) return;
        setPage(loaded);
        if (loaded) setExpectedRevision(loaded.currentRevisionNumber);
      })
      .catch(() => {
        if (!cancelled) setPage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [title]);

  const canEdit = canEditLibepedia(currentUser);

  const submit = async (values: {
    title: string;
    summary: string;
    body: string;
    editSummary: string;
  }) => {
    if (!currentUser || !page || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const saved = await getRepositories().libepedia.editPage(
        currentUser.id,
        page.id,
        {
          summary: values.summary,
          body: values.body,
          editSummary: values.editSummary,
          expectedRevisionNumber: expectedRevision,
        }
      );
      router.replace({
        pathname: '/libepedia/[title]',
        params: { title: saved.title },
      });
    } catch (error) {
      if (libepediaErrorCode(error) === LIBEPEDIA_ERROR.conflict) {
        // Keep the user's draft untouched; fetch the latest version so
        // they can compare before deciding to reload it.
        try {
          const latest = await getRepositories().libepedia.getPageById(page.id);
          setConflictPage(latest);
          setShowLatest(false);
        } catch {
          setConflictPage(null);
        }
      }
      setErrorMessage(libepediaErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  };

  const loadLatestAndEdit = () => {
    if (!conflictPage) return;
    setPage(conflictPage);
    setExpectedRevision(conflictPage.currentRevisionNumber);
    setConflictPage(null);
    setErrorMessage(null);
    setFormKey((key) => key + 1);
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <LibepediaHeader title={t('libepedia.editPage')} />
        {page === undefined ? (
          <ActivityIndicator style={styles.loading} color={theme.accent} />
        ) : page === null ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.notFoundTitle')}
            message={t('libepedia.notFoundBody', { title })}
          />
        ) : !canEdit ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.editPage')}
            message={t('libepedia.privateProfileNotice')}
          />
        ) : page.protectionLevel === 'full' ? (
          <EmptyState
            icon="lock"
            title={page.title}
            message={t('libepedia.protectedNotice')}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {conflictPage && (
              <View
                style={[
                  styles.conflictBox,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}>
                <Text style={[styles.conflictTitle, { color: theme.text }]}>
                  {t('libepedia.conflictTitle')}
                </Text>
                <Text style={[styles.conflictBody, { color: theme.textSecondary }]}>
                  {t('libepedia.conflictBody')}
                  {'\n'}
                  {t('libepedia.revisionNumber', {
                    count: conflictPage.currentRevisionNumber,
                  })}
                  {conflictPage.lastEditor
                    ? ` · @${conflictPage.lastEditor.handle}`
                    : ''}
                </Text>
                <View style={styles.conflictActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('libepedia.viewLatestVersion')}
                    onPress={() => setShowLatest((value) => !value)}
                    style={[styles.conflictButton, { borderColor: theme.borderStrong }]}>
                    <Text style={[styles.conflictButtonText, { color: theme.text }]}>
                      {t('libepedia.viewLatestVersion')}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('libepedia.loadLatestAndEdit')}
                    onPress={loadLatestAndEdit}
                    style={[
                      styles.conflictButton,
                      { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}>
                    <Text
                      style={[
                        styles.conflictButtonText,
                        { color: theme.inverseText },
                      ]}>
                      {t('libepedia.loadLatestAndEdit')}
                    </Text>
                  </Pressable>
                </View>
                {showLatest && (
                  <View style={[styles.latestWrap, { borderTopColor: theme.border }]}>
                    {conflictPage.summary.length > 0 && (
                      <Text style={[styles.latestSummary, { color: theme.text }]}>
                        {conflictPage.summary}
                      </Text>
                    )}
                    <ArticleBody
                      body={conflictPage.body}
                      wikiLinks={latestWikiLinks}
                    />
                  </View>
                )}
              </View>
            )}
            <LibepediaEditor
              key={formKey}
              initialValues={{
                title: page.title,
                summary: page.summary,
                body: page.body,
                editSummary: '',
              }}
              titleEditable={false}
              submitLabel={t('common.save')}
              submitting={submitting}
              errorMessage={errorMessage}
              onSubmit={(values) => void submit(values)}
            />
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
  conflictBox: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.medium,
    borderWidth: Hairline,
    gap: Spacing.sm,
  },
  conflictTitle: {
    ...Typography.headline,
  },
  conflictBody: {
    ...Typography.subhead,
  },
  conflictActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  conflictButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  conflictButtonText: {
    ...Typography.subheadStrong,
  },
  latestWrap: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: Hairline,
    gap: Spacing.md,
  },
  latestSummary: {
    ...Typography.body,
  },
});
