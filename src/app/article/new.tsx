import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoverImagePicker } from '@/components/sns/CoverImagePicker';
import { ArticleEditorHeader } from '@/components/article/ArticleEditorHeader';
import { ArticleEditorToolbar } from '@/components/article/ArticleEditorToolbar';
import { ArticlePreview } from '@/components/article/ArticlePreview';
import { ArticlePublishSettings } from '@/components/article/ArticlePublishSettings';
import { useArticleDraft } from '@/components/article/useArticleDraft';
import { useMarkdownEditor } from '@/components/article/useMarkdownEditor';
import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { useFeed } from '@/context/FeedContext';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isCoverUploadError } from '@/utils/coverImage';
import { estimateReadingMinutes } from '@/utils/format';

/**
 * X-style article editor: cover band, big title, author row, then a
 * frameless body. Publish settings (tags, sharing) are asked in a sheet
 * after preview, right before publishing — never inside the editor.
 */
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
  // Cover colors are no longer chosen in the UI; they stay as the
  // fallback shown when no cover image is set (existing data intact).
  const [coverColors] = useState<[string, string]>(
    existing?.coverColors ?? ARTICLE_COVER_THEMES[0].colors
  );
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(
    existing?.coverImageUrl ?? null
  );
  const [publishError, setPublishError] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>(existing?.tags ?? ['reactnative']);
  const [shareToTimeline, setShareToTimeline] = useState(true);
  const [publishSheetOpen, setPublishSheetOpen] = useState(false);

  const {
    dirty,
    hasContent,
    publishing,
    saveState,
    saveError,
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
      coverImageUrl: existing?.coverImageUrl ?? null,
      tags: existing?.tags ?? ['reactnative'],
    },
    fields: { title, subtitle, body, coverColors, coverImageUrl, tags: selectedTags },
    isPublished,
  });

  const canPublish =
    title.trim().length > 0 && body.trim().length > 0 && !publishing && saveState !== 'saving';

  const charCount = useMemo(
    () => `${title}${subtitle}${body}`.replace(/\s+/g, '').length,
    [title, subtitle, body]
  );
  const readingMinutes = estimateReadingMinutes(`${title} ${subtitle} ${body}`);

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
    setPublishError(null);
    try {
      const saved = await publish(shareToTimeline);
      if (saved) {
        setPublishSheetOpen(false);
        router.replace(`/article/${saved.id}`);
      } else {
        setPublishError(t('editor.saveFailed'));
      }
    } catch (error) {
      // Keep the sheet open so the user can retry, or remove the cover
      // image and publish without it.
      setPublishError(
        isCoverUploadError(error) ? t('cover.uploadFailed') : t('editor.saveFailed')
      );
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
    if (saveState === 'error')
      return saveError === 'coverUpload' ? t('cover.uploadFailed') : t('editor.saveFailed');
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
        return t('article.draft');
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
            onBack={() => (mode === 'preview' ? setMode('write') : void handleClose())}
            onPrimaryAction={() =>
              mode === 'write' ? setMode('preview') : setPublishSheetOpen(true)
            }
            saveStatusText={saveStatusText}
            isSaveError={saveState === 'error'}
          />

          {mode === 'write' ? (
            <ScrollView
              contentContainerStyle={styles.editorBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <CoverImagePicker
                coverColors={coverColors}
                coverImageUrl={coverImageUrl}
                onChange={setCoverImageUrl}
              />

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
                placeholderTextColor={theme.textTertiary}
                style={[styles.subtitleInput, { color: theme.textSecondary }]}
                multiline
                maxLength={200}
              />

              {currentUser && (
                <View style={styles.authorRow}>
                  <Avatar
                    name={currentUser.displayName}
                    color={currentUser.avatarColor} uri={currentUser.avatarUrl}
                    size={44}
                  />
                  <View style={styles.authorMeta}>
                    <View style={styles.authorNameRow}>
                      <Text
                        style={[styles.authorName, { color: theme.text }]}
                        numberOfLines={1}>
                        {currentUser.displayName}
                      </Text>
                      {currentUser.verified && (
                        <AppIcon name="verified" size={16} color={theme.accent} />
                      )}
                    </View>
                    <Text
                      style={[styles.authorHandle, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      @{currentUser.handle}
                    </Text>
                  </View>
                </View>
              )}

              <Text style={[styles.charCount, { color: theme.textSecondary }]}>
                {t('editor.characters', { count: charCount })}
              </Text>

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
            </ScrollView>
          ) : (
            <>
              {!canPublish && (
                <View
                  style={[styles.needHintBar, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.needHintText, { color: theme.textSecondary }]}>
                    {t('editor.needTitleBody')}
                  </Text>
                </View>
              )}
              {publishError && (
                <View
                  style={[styles.needHintBar, { backgroundColor: theme.backgroundElement }]}>
                  <Text
                    accessibilityRole="alert"
                    style={[styles.needHintText, { color: theme.like }]}>
                    {publishError}
                  </Text>
                </View>
              )}
              <ArticlePreview
                coverColors={coverColors}
                coverImageUrl={coverImageUrl}
                title={title}
                subtitle={subtitle}
                readingMinutes={readingMinutes}
                currentUser={currentUser}
                selectedTags={selectedTags}
                body={body}
              />
            </>
          )}

          {mode === 'write' && <ArticleEditorToolbar tools={tools} onApply={applyEdit} />}

          <ArticlePublishSettings
            visible={publishSheetOpen}
            onClose={() => setPublishSheetOpen(false)}
            onPublish={() => void handlePublish()}
            canPublish={canPublish}
            publishing={publishing}
            isPublished={isPublished}
            selectedTags={selectedTags}
            onSelectedTagsChange={setSelectedTags}
            shareToTimeline={shareToTimeline}
            onShareToTimelineChange={setShareToTimeline}
          />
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
    paddingBottom: 48,
  },
  titleInput: {
    paddingHorizontal: 20,
    marginTop: 22,
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 42,
  },
  subtitleInput: {
    paddingHorizontal: 20,
    marginTop: 6,
    fontSize: 16,
    lineHeight: 24,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  authorMeta: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  authorHandle: {
    fontSize: 14,
  },
  charCount: {
    paddingHorizontal: 20,
    marginTop: 16,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  bodyInput: {
    paddingHorizontal: 20,
    marginTop: 10,
    minHeight: 360,
    fontSize: 17,
    lineHeight: 29,
  },
  needHintBar: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  needHintText: {
    fontSize: 13,
    textAlign: 'center',
  },
});
