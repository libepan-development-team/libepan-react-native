import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { libepediaErrorMessage } from '@/components/libepedia/errors';
import { LibepediaEditor } from '@/components/libepedia/LibepediaEditor';
import { LibepediaHeader } from '@/components/libepedia/LibepediaHeader';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { getRepositories } from '@/services/repositories';
import { canEditLibepedia, LIBEPEDIA_ERROR, libepediaErrorCode } from '@/utils/libepedia';

/** Create a LibePedia page (also the red-link landing screen). */
export default function LibepediaNewScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { title: titleParam } = useLocalSearchParams<{ title?: string }>();
  const { currentUser } = useFeed();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [takenTitle, setTakenTitle] = useState<string | null>(null);

  const canEdit = canEditLibepedia(currentUser);

  const submit = async (values: {
    title: string;
    summary: string;
    body: string;
    editSummary: string;
  }) => {
    if (!currentUser || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    setTakenTitle(null);
    try {
      const page = await getRepositories().libepedia.createPage(currentUser.id, {
        title: values.title,
        summary: values.summary,
        body: values.body,
        editSummary: values.editSummary || t('libepedia.initialRevisionSummary'),
      });
      router.replace({
        pathname: '/libepedia/[title]',
        params: { title: page.title },
      });
    } catch (error) {
      if (libepediaErrorCode(error) === LIBEPEDIA_ERROR.titleTaken) {
        setTakenTitle(values.title.trim());
      }
      setErrorMessage(libepediaErrorMessage(t, error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <LibepediaHeader title={t('libepedia.newPage')} />
        {!canEdit ? (
          <EmptyState
            icon="libepedia"
            title={t('libepedia.newPage')}
            message={t('libepedia.privateProfileNotice')}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {takenTitle && (
              <View style={styles.takenWrap}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={takenTitle}
                  onPress={() =>
                    router.replace({
                      pathname: '/libepedia/[title]',
                      params: { title: takenTitle },
                    })
                  }
                  style={[styles.takenButton, { backgroundColor: theme.accent }]}>
                  <Text
                    style={[styles.takenButtonText, { color: theme.inverseText }]}>
                    {t('libepedia.viewExistingPage')}
                  </Text>
                </Pressable>
              </View>
            )}
            <LibepediaEditor
              initialValues={{
                title: typeof titleParam === 'string' ? titleParam : '',
                summary: '',
                body: '',
                editSummary: '',
              }}
              titleEditable
              submitLabel={t('libepedia.createAction')}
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
  scrollContent: { paddingBottom: Spacing.xxxl },
  takenWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  takenButton: {
    alignSelf: 'flex-start',
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  takenButtonText: {
    ...Typography.bodyStrong,
  },
});
