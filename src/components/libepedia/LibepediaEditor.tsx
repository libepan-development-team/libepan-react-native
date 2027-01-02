import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  Hairline,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import {
  LIBEPEDIA_BODY_MAX,
  LIBEPEDIA_EDIT_SUMMARY_MAX,
  LIBEPEDIA_SUMMARY_MAX,
  LIBEPEDIA_TITLE_MAX,
} from '@/utils/libepedia';

export interface LibepediaEditorValues {
  title: string;
  summary: string;
  body: string;
  editSummary: string;
}

interface LibepediaEditorProps {
  /** Remount (via key) to reset the form, e.g. after loading the latest revision. */
  initialValues: LibepediaEditorValues;
  /** Title is fixed once a page exists (renaming is not supported in v1). */
  titleEditable: boolean;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: LibepediaEditorValues) => void;
}

/**
 * LibePedia create/edit form: title, lead summary, Markdown body with
 * [[wiki links]], and an edit summary. Plain stacked fields, no frames
 * beyond hairlines — same subtraction-first style as the article editor.
 */
export function LibepediaEditor({
  initialValues,
  titleEditable,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: LibepediaEditorProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [title, setTitle] = useState(initialValues.title);
  const [summary, setSummary] = useState(initialValues.summary);
  const [body, setBody] = useState(initialValues.body);
  const [editSummary, setEditSummary] = useState(initialValues.editSummary);

  const canSubmit = title.trim().length > 0 && !submitting;

  const fieldLabel = (label: string, count?: string) => (
    <View style={styles.labelRow}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
      {count ? (
        <Text style={[styles.count, { color: theme.textTertiary }]}>{count}</Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      {fieldLabel(t('libepedia.pageTitle'))}
      <TextInput
        value={title}
        onChangeText={setTitle}
        editable={titleEditable}
        placeholder={t('libepedia.pageTitlePlaceholder')}
        placeholderTextColor={theme.textTertiary}
        maxLength={LIBEPEDIA_TITLE_MAX}
        style={[
          styles.titleInput,
          {
            color: titleEditable ? theme.text : theme.textSecondary,
            borderBottomColor: theme.border,
          },
        ]}
        accessibilityLabel={t('libepedia.pageTitle')}
      />

      {fieldLabel(
        t('libepedia.summary'),
        `${summary.length} / ${LIBEPEDIA_SUMMARY_MAX}`
      )}
      <TextInput
        value={summary}
        onChangeText={setSummary}
        placeholder={t('libepedia.summaryPlaceholder')}
        placeholderTextColor={theme.textTertiary}
        maxLength={LIBEPEDIA_SUMMARY_MAX}
        multiline
        style={[
          styles.summaryInput,
          { color: theme.text, borderBottomColor: theme.border },
        ]}
        accessibilityLabel={t('libepedia.summary')}
      />

      {fieldLabel(t('libepedia.body'), `${body.length} / ${LIBEPEDIA_BODY_MAX}`)}
      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder={t('libepedia.bodyPlaceholder')}
        placeholderTextColor={theme.textTertiary}
        maxLength={LIBEPEDIA_BODY_MAX}
        multiline
        textAlignVertical="top"
        style={[styles.bodyInput, { color: theme.text }]}
        accessibilityLabel={t('libepedia.body')}
      />

      {fieldLabel(
        t('libepedia.editSummary'),
        `${editSummary.length} / ${LIBEPEDIA_EDIT_SUMMARY_MAX}`
      )}
      <TextInput
        value={editSummary}
        onChangeText={setEditSummary}
        placeholder={t('libepedia.editSummaryPlaceholder')}
        placeholderTextColor={theme.textTertiary}
        maxLength={LIBEPEDIA_EDIT_SUMMARY_MAX}
        style={[
          styles.summaryInput,
          { color: theme.text, borderBottomColor: theme.border },
        ]}
        accessibilityLabel={t('libepedia.editSummary')}
      />

      <Text style={[styles.license, { color: theme.textSecondary }]}>
        {t('libepedia.license')}
      </Text>

      {errorMessage ? (
        <Text style={[styles.error, { color: theme.like }]}>{errorMessage}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={submitLabel}
        disabled={!canSubmit}
        onPress={() => onSubmit({ title, summary, body, editSummary })}
        style={({ pressed }) => [
          styles.submitButton,
          {
            backgroundColor: theme.accent,
            opacity: !canSubmit ? 0.4 : pressed ? Motion.pressedOpacity : 1,
          },
        ]}>
        <Text style={[styles.submitText, { color: theme.inverseText }]}>
          {submitLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: Spacing.md,
  },
  label: {
    ...Typography.captionStrong,
  },
  count: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  titleInput: {
    ...Typography.title,
    paddingVertical: Spacing.sm,
    borderBottomWidth: Hairline,
  },
  summaryInput: {
    ...Typography.body,
    paddingVertical: Spacing.sm,
    borderBottomWidth: Hairline,
    minHeight: TouchTarget,
  },
  bodyInput: {
    ...Typography.body,
    lineHeight: 26,
    paddingVertical: Spacing.sm,
    minHeight: 320,
  },
  license: {
    ...Typography.footnote,
    marginTop: Spacing.lg,
  },
  error: {
    ...Typography.subhead,
    marginTop: Spacing.sm,
  },
  submitButton: {
    alignSelf: 'flex-start',
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    marginTop: Spacing.md,
  },
  submitText: {
    ...Typography.bodyStrong,
  },
});
