import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArticleCoverPicker } from '@/components/article/ArticleCoverPicker';
import { ArticleEditorHeader } from '@/components/article/ArticleEditorHeader';
import { ArticleEditorToolbar } from '@/components/article/ArticleEditorToolbar';
import { ArticlePreview } from '@/components/article/ArticlePreview';
import { ArticlePublishSettings } from '@/components/article/ArticlePublishSettings';
import { useArticleDraft } from '@/components/article/useArticleDraft';
import { useMarkdownEditor } from '@/components/article/useMarkdownEditor';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { useFeed } from '@/context/FeedContext';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { estimateReadingMinutes } from '@/utils/format';

export default function ArticleEditorScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { draftId, initialBody } = useLocalSearchParams<{
    draftId?: string;
    initialBody?: string;
  }>();
  const { currentUser, getArticleById } = useFeed();

  const existing = draftId ? getArticleById(draftId) : null;
  const isPublished = existing?.status === 'published';

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [body, setBody] = useState(existing?.body ?? initialBody ?? '');
  const [coverColors, setCoverColors] = useState<[string, string]>(
    existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(existing?.tags ?? ['reactnative']);
  const [tagInput, setTagInput] = useState('');
  const [shareToTimeline, setShareToTimeline] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const {
    dirty,
    hasContent,
    publishing,
    saveState,
    savedAt,
    saveDraft,
    publish,
    isCurrentSaved,
  } = useArticleDraft({
    initialArticleId: existing?.id,
    initialSavedFields: {
      title: existing?.title ?? '',
      subtitle: existing?.subtitle ?? '',
      body: existing?.body ?? '',
      coverColors: existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors,
      tags: existing?.tags ?? ['reactnative'],
    },
    fields: { title, subtitle, body, coverColors, tags: selectedTags },
    isPublished,
  });

  const canPublish =
    title.trim().length > 0 && body.trim().length > 0 && !publishing && saveState !== 'saving';

  const charCount = useMemo(
    () => `${title}${subtitle}${body}`.replace(/\s+/g, '').length,
    [title, subtitle, body]
  );
  const readingMinutes = estimateReadingMinutes(`${title} ${subtitle} ${body}`);
  const headingCount = useMemo(
    () => body.split('\n').filter((line) => /^#{1,6}\s/.test(line.trim())).length,
    [body]
  );

  const {
    tools,
    bodyInputRef,
    forcedSelection,
    applyEdit,
    handleSelectionChange,
    onBodyFocus,
    onBodyBlur,
  } = useMarkdownEditor({ body, setBody, mode, onSaveShortcut: saveDraft });

  const handlePublish = async () => {
    if (!canPublish) return;
    const saved = await publish(shareToTimeline);
    if (saved) {
      router.replace(`/article/${saved.id}`);
    }
  };

  const confirmDiscardAndClose = useCallback(() => {
    const message = t('editor.discardConfirm');
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) router.back();
      return;
    }
    Alert.alert(t('editor.discardTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.discardAndClose'), style: 'destructive', onPress: () => router.back() },
    ]);
  }, [t]);

  const handleClose = async () => {
    if (!dirty) {
      router.back();
      return;
    }
    // Drafts: flush the autosave first so closing never loses text.
    if (!isPublished && hasContent) {
      const ok = await saveDraft();
      if (ok || isCurrentSaved()) {
        router.back();
        return;
      }
    }
    confirmDiscardAndClose();
  };

  const saveStatusText = (() => {
    if (isPublished) return dirty ? t('editor.unsavedChanges') : '';
    if (saveState === 'saving') return t('editor.saving');
    if (saveState === 'error') return t('editor.saveFailed');
    if (dirty) return t('editor.unsavedChanges');
    switch (saveState) {
      case 'saved':
      case 'dirty':
        return savedAt
          ? t('editor.savedAt', {
              time: `${savedAt.getHours().toString().padStart(2, '0')}:${savedAt
                .getMinutes()
                .toString()
                .padStart(2, '0')}`,
            })
          : t('common.saved');
      default:
        return existing ? t('article.draft') : '';
    }
  })();

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ArticleEditorHeader
            mode={mode}
            onModeChange={setMode}
            onClose={() => void handleClose()}
            onPublish={() => void handlePublish()}
            canPublish={canPublish}
            publishing={publishing}
            isPublished={isPublished}
            saveStatusText={saveStatusText}
            isSaveError={saveState === 'error'}
            charCount={charCount}
            readingMinutes={readingMinutes}
            headingCount={headingCount}
          />

          {mode === 'write' ? (
            <ScrollView
              contentContainerStyle={styles.editorBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <ArticleCoverPicker coverColors={coverColors} onChange={setCoverColors} />

              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t('editor.titlePlaceholder')}
                placeholderTextColor={theme.textTertiary}
                style={[styles.titleInput, { color: theme.text }]}
                multiline
                maxLength={120}
              />

              <TextInput
                value={subtitle}
                onChangeText={setSubtitle}
                placeholder={t('editor.subtitlePlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.subtitleInput, { color: theme.textSecondary }]}
                multiline
                maxLength={200}
              />

              <View style={[styles.rule, { backgroundColor: theme.border }]} />

              <TextInput
                ref={bodyInputRef}
                value={body}
                onChangeText={setBody}
                onSelectionChange={handleSelectionChange}
                onFocus={onBodyFocus}
                onBlur={onBodyBlur}
                selection={forcedSelection ?? undefined}
                placeholder={t('editor.bodyPlaceholder')}
                placeholderTextColor={theme.textTertiary}
                style={[styles.bodyInput, { color: theme.text }]}
                multiline
                textAlignVertical="top"
              />

              <ArticlePublishSettings
                selectedTags={selectedTags}
                onSelectedTagsChange={setSelectedTags}
                isPublished={isPublished}
                shareToTimeline={shareToTimeline}
                onShareToTimelineChange={setShareToTimeline}
                settingsOpen={settingsOpen}
                onToggleSettings={() => setSettingsOpen((prev) => !prev)}
                tagInput={tagInput}
                onTagInputChange={setTagInput}
              />
            </ScrollView>
          ) : (
            <ArticlePreview
              coverColors={coverColors}
              title={title}
              subtitle={subtitle}
              readingMinutes={readingMinutes}
              currentUser={currentUser}
              selectedTags={selectedTags}
              body={body}
            />
          )}

          {mode === 'write' && <ArticleEditorToolbar tools={tools} onApply={applyEdit} />}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  editorBody: {
    paddingBottom: 32,
  },
  titleInput: {
    paddingHorizontal: 18,
    marginTop: 18,
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 35,
  },
  subtitleInput: {
    paddingHorizontal: 18,
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 18,
    marginVertical: 14,
  },
  bodyInput: {
    paddingHorizontal: 18,
    minHeight: 320,
    fontSize: 16,
    lineHeight: 28,
  },
});
