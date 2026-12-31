import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { ComposeCloseSheet } from '@/components/sns/compose/ComposeCloseSheet';
import { ComposeCompletionSuggestions } from '@/components/sns/compose/ComposeCompletionSuggestions';
import {
  clearComposeDraft,
  loadComposeDraft,
  saveComposeDraft,
} from '@/components/sns/compose/composeDraft';
import { ComposeFooter } from '@/components/sns/compose/ComposeFooter';
import { ComposePollEditor } from '@/components/sns/compose/ComposePollEditor';
import { ComposeHeader } from '@/components/sns/compose/ComposeHeader';
import {
  ComposeQuotePreview,
  ComposeReplyContext,
} from '@/components/sns/compose/ComposePreview';
import {
  useComposeCompletion,
  type ComposeSelection,
} from '@/components/sns/compose/useComposeCompletion';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { isValidPollOptions, normalizePollOptions } from '@/utils/poll';

const MAX_LENGTH = 280;

export default function ComposeScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { replyTo, quoteOf, text, editPost: editPostId } = useLocalSearchParams<{
    replyTo?: string;
    quoteOf?: string;
    text?: string;
    editPost?: string;
  }>();
  const { currentUser, isLoading, getPostById, createPost, editPost, hashtagStats, knownUsers } =
    useFeed();

  const isEditing = Boolean(editPostId);
  const initialText = typeof text === 'string' ? text : '';

  // Restore a saved draft when reopening the same composer context
  // (same reply/quote target, no explicit initial text, not editing).
  const [restoredDraft] = useState(() => {
    if (isEditing || initialText) return null;
    const draft = loadComposeDraft();
    if (!draft) return null;
    if ((draft.replyToPostId ?? undefined) !== (replyTo ?? undefined)) return null;
    if ((draft.quoteOfPostId ?? undefined) !== (quoteOf ?? undefined)) return null;
    return draft;
  });
  const [draftRestored, setDraftRestored] = useState(Boolean(restoredDraft));

  const [content, setContent] = useState(restoredDraft?.content ?? initialText);
  const [pollOptions, setPollOptions] = useState<string[] | null>(
    restoredDraft?.pollOptions ?? null
  );
  const [pollDurationHours, setPollDurationHours] = useState(
    restoredDraft?.pollDurationHours ?? 24
  );
  const [submitting, setSubmitting] = useState(false);
  const [closeSheetVisible, setCloseSheetVisible] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [dismissedTokenKey, setDismissedTokenKey] = useState<string | null>(null);
  const [selection, setSelection] = useState<ComposeSelection>({
    start: (restoredDraft?.content ?? initialText).length,
    end: (restoredDraft?.content ?? initialText).length,
  });
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);
  /** Set when leaving intentionally so the beforeRemove guard lets us go. */
  const allowLeaveRef = useRef(false);

  const editingPost = editPostId ? getPostById(editPostId) : null;
  const canEdit =
    !isEditing || (editingPost !== null && editingPost.authorId === currentUser?.id);
  // Seed the editor once the target post is available (it may load after mount).
  const [seededEditId, setSeededEditId] = useState<string | null>(null);
  if (editingPost && seededEditId !== editingPost.id) {
    setSeededEditId(editingPost.id);
    setContent(editingPost.content);
    setSelection({ start: editingPost.content.length, end: editingPost.content.length });
  }

  const parentPost = replyTo
    ? getPostById(replyTo)
    : editingPost?.replyToPostId
      ? getPostById(editingPost.replyToPostId)
      : null;
  const quotedPost = quoteOf
    ? getPostById(quoteOf)
    : editingPost?.quote
      ? editingPost.quote
      : null;
  const remaining = MAX_LENGTH - content.length;
  const isUnchanged = isEditing && editingPost !== null && content.trim() === editingPost.content;
  const pollValid = pollOptions === null || isValidPollOptions(pollOptions);
  const canSubmit =
    canEdit &&
    pollValid &&
    !isUnchanged &&
    (content.trim().length > 0 || Boolean(quotedPost) || Boolean(editingPost?.articleId)) &&
    remaining >= 0 &&
    !submitting;
  const isDirty =
    !isUnchanged &&
    (content.trim().length > 0 || (pollOptions?.some((option) => option.trim()) ?? false));

  const leave = useCallback(() => {
    allowLeaveRef.current = true;
    router.back();
  }, []);

  const requestClose = useCallback(() => {
    if (submitting) return;
    if (isDirty) {
      setCloseSheetVisible(true);
    } else {
      leave();
    }
  }, [isDirty, leave, submitting]);

  // Intercept hardware back / swipe-back / browser back with unsaved content.
  useEffect(() => {
    // expo-router's useNavigation is untyped for stack events; narrow it here.
    const stackNavigation = navigation as unknown as {
      addListener: (
        event: 'beforeRemove',
        callback: (e: { preventDefault: () => void }) => void
      ) => () => void;
    };
    const unsubscribe = stackNavigation.addListener('beforeRemove', (event) => {
      if (allowLeaveRef.current || !isDirty) return;
      event.preventDefault();
      setCloseSheetVisible(true);
    });
    return unsubscribe;
  }, [isDirty, navigation]);

  const handleSaveDraftAndClose = () => {
    saveComposeDraft({
      content,
      pollOptions,
      pollDurationHours,
      replyToPostId: replyTo,
      quoteOfPostId: quoteOf,
      savedAt: Date.now(),
    });
    setCloseSheetVisible(false);
    leave();
  };

  const handleDiscardAndClose = () => {
    clearComposeDraft();
    setCloseSheetVisible(false);
    leave();
  };

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      if (isEditing && editingPost) {
        await editPost(editingPost.id, content);
      } else {
        await createPost({
          content,
          replyToPostId: parentPost?.id,
          quoteOfPostId: quotedPost?.id,
          poll:
            pollOptions !== null
              ? { options: normalizePollOptions(pollOptions), durationHours: pollDurationHours }
              : undefined,
        });
        clearComposeDraft();
      }
      allowLeaveRef.current = true;
      router.back();
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    content,
    createPost,
    editPost,
    editingPost,
    isEditing,
    parentPost,
    pollDurationHours,
    pollOptions,
    quotedPost,
  ]);

  const handleSwitchToArticle = () => {
    allowLeaveRef.current = true;
    router.replace({
      pathname: '/article/new',
      params: content.trim().length > 0 ? { initialBody: content } : undefined,
    });
  };

  const insertAtCursor = useCallback(
    (insert: string) => {
      const start = Math.min(selection.start, content.length);
      const end = Math.min(selection.end, content.length);
      const before = content.slice(0, start);
      const prefix = before.length === 0 || /[\s\n]$/.test(before) ? '' : ' ';
      const next = `${before}${prefix}${insert}${content.slice(end)}`;
      const cursor = before.length + prefix.length + insert.length;
      setContent(next);
      setSelection({ start: cursor, end: cursor });
      inputRef.current?.focus();
    },
    [content, selection]
  );

  const handleAppendTag = (tag: string) => {
    if (content.includes(tag)) return;
    const prefix = content.length === 0 || content.endsWith(' ') || content.endsWith('\n') ? '' : ' ';
    const next = `${content}${prefix}${tag} `;
    setContent(next);
    setSelection({ start: next.length, end: next.length });
    inputRef.current?.focus();
  };

  const { activeToken, hashtagSuggestions, mentionSuggestions, showSuggestions, applyCompletion } =
    useComposeCompletion({
      content,
      selection,
      hashtagStats,
      knownUsers,
      currentUserId: currentUser?.id,
      onApplyText: (next, cursor) => {
        setContent(next);
        setSelection({ start: cursor, end: cursor });
        inputRef.current?.focus();
      },
    });

  const tokenKey = activeToken
    ? `${activeToken.type}:${activeToken.start}:${activeToken.partial}`
    : null;
  const suggestionsVisible = showSuggestions && tokenKey !== dismissedTokenKey;
  const suggestionCount =
    activeToken?.type === 'hashtag' ? hashtagSuggestions.length : mentionSuggestions.length;

  // Reset the keyboard highlight whenever the completion token changes.
  const [highlightTokenKey, setHighlightTokenKey] = useState<string | null>(null);
  if (highlightTokenKey !== tokenKey) {
    setHighlightTokenKey(tokenKey);
    setHighlightedIndex(0);
  }

  const applyHighlighted = useCallback(() => {
    if (!suggestionsVisible) return false;
    if (activeToken?.type === 'hashtag') {
      const stat = hashtagSuggestions[highlightedIndex];
      if (!stat) return false;
      applyCompletion(`#${stat.name} `);
      return true;
    }
    const user = mentionSuggestions[highlightedIndex];
    if (!user) return false;
    applyCompletion(`@${user.handle} `);
    return true;
  }, [
    activeToken,
    applyCompletion,
    hashtagSuggestions,
    highlightedIndex,
    mentionSuggestions,
    suggestionsVisible,
  ]);

  // Web keyboard shortcuts: Cmd/Ctrl+Enter posts, Esc closes (or dismisses
  // completion first), arrows + Enter/Tab drive the completion list.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        void handleSubmit();
        return;
      }
      if (closeSheetVisible) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (suggestionsVisible) {
          setDismissedTokenKey(tokenKey);
        } else {
          requestClose();
        }
        return;
      }
      if (!suggestionsVisible || suggestionCount === 0) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlightedIndex((index) => {
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          return (index + delta + suggestionCount) % suggestionCount;
        });
      } else if (event.key === 'Enter' || event.key === 'Tab') {
        if (applyHighlighted()) event.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    applyHighlighted,
    closeSheetVisible,
    handleSubmit,
    requestClose,
    suggestionCount,
    suggestionsVisible,
    tokenKey,
  ]);

  const title = isEditing
    ? t('compose.titleEdit')
    : parentPost
      ? t('compose.titleReply')
      : quotedPost
        ? t('compose.titleQuote')
        : t('compose.titleNew');

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
          <ComposeHeader
            title={title}
            showSwitchToArticle={!isEditing && !parentPost && !quotedPost}
            canSubmit={canSubmit}
            submitting={submitting}
            submitLabel={
              isEditing
                ? t('compose.submitSave')
                : parentPost
                  ? t('compose.submitReply')
                  : t('compose.submitPost')
            }
            onCancel={requestClose}
            onSwitchToArticle={handleSwitchToArticle}
            onSubmit={() => void handleSubmit()}
          />

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive">
            {parentPost && <ComposeReplyContext post={parentPost} />}

            {draftRestored && (
              <View style={[styles.draftBanner, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="edit" size={14} color={theme.accent} />
                <Text style={[styles.draftBannerText, { color: theme.accent }]}>
                  {t('compose.draftRestored')}
                </Text>
                <Pressable
                  onPress={() => {
                    clearComposeDraft();
                    setContent('');
                    setPollOptions(null);
                    setSelection({ start: 0, end: 0 });
                    setDraftRestored(false);
                    inputRef.current?.focus();
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('compose.draftDiscard')}>
                  <Text style={[styles.draftDiscardText, { color: theme.accent }]}>
                    {t('compose.draftDiscard')}
                  </Text>
                </Pressable>
              </View>
            )}

            {isEditing && !isLoading && !canEdit && (
              <Text style={[styles.editNotice, { color: theme.like }]}>
                {t('compose.notEditable')}
              </Text>
            )}
            {isEditing && canEdit && (
              <Text style={[styles.editNotice, { color: theme.textSecondary }]}>
                {t('compose.editNotice')}
              </Text>
            )}

            <View style={styles.composerRow}>
              <View style={styles.avatarCol}>
                <Avatar
                  name={currentUser?.displayName ?? 'L'}
                  color={currentUser?.avatarColor ?? theme.accent}
                  size={42}
                />
                {(pollOptions !== null || quotedPost) && (
                  <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
                )}
              </View>
              <View style={styles.inputCol}>
                {currentUser && (
                  <View style={styles.authorRow}>
                    <Text style={[styles.authorName, { color: theme.text }]} numberOfLines={1}>
                      {currentUser.displayName}
                    </Text>
                    {currentUser.verified && (
                      <AppIcon name="verified" size={15} color={theme.accent} />
                    )}
                    <Text
                      style={[styles.authorHandle, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      @{currentUser.handle}
                    </Text>
                  </View>
                )}
                <TextInput
                  ref={inputRef}
                  value={content}
                  onChangeText={setContent}
                  selection={selection}
                  onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
                  placeholder={
                    isEditing
                      ? t('compose.placeholderEdit')
                      : parentPost
                        ? t('compose.placeholderReply')
                        : quotedPost
                          ? t('compose.placeholderQuote')
                          : t('compose.placeholderNew')
                  }
                  placeholderTextColor={theme.textTertiary}
                  selectionColor={theme.accent}
                  style={[
                    styles.input,
                    {
                      color: theme.text,
                      minHeight: pollOptions !== null || quotedPost ? 72 : 132,
                    },
                  ]}
                  multiline
                  autoFocus
                  maxLength={MAX_LENGTH + 20}
                  accessibilityLabel={title}
                />
                {remaining < 0 && (
                  <Text style={[styles.overLimit, { color: theme.like }]}>
                    {t('compose.overLimit', { count: -remaining })}
                  </Text>
                )}
              </View>
            </View>

            {pollOptions !== null && (
              <ComposePollEditor
                options={pollOptions}
                onChangeOptions={setPollOptions}
                durationHours={pollDurationHours}
                onChangeDurationHours={setPollDurationHours}
                onRemovePoll={() => setPollOptions(null)}
              />
            )}

            {quotedPost && <ComposeQuotePreview post={quotedPost} />}
          </ScrollView>

          {suggestionsVisible && (
            <ComposeCompletionSuggestions
              activeToken={activeToken}
              hashtagSuggestions={hashtagSuggestions}
              mentionSuggestions={mentionSuggestions}
              highlightedIndex={highlightedIndex}
              onHighlight={setHighlightedIndex}
              onApplyCompletion={applyCompletion}
            />
          )}

          <ComposeFooter
            length={content.length}
            maxLength={MAX_LENGTH}
            onAppendTag={handleAppendTag}
            onInsertToken={insertAtCursor}
            onAddPoll={
              !isEditing && !parentPost && !quotedPost && pollOptions === null
                ? () => setPollOptions(['', ''])
                : undefined
            }
          />
        </KeyboardAvoidingView>

        <ComposeCloseSheet
          visible={closeSheetVisible}
          canSaveDraft={!isEditing}
          onSaveDraft={handleSaveDraftAndClose}
          onDiscard={handleDiscardAndClose}
          onKeepEditing={() => {
            setCloseSheetVisible(false);
            inputRef.current?.focus();
          }}
        />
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
  body: {
    padding: 16,
    gap: 12,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
  },
  draftBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  draftDiscardText: {
    fontSize: 13,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  editNotice: {
    fontSize: 13,
    lineHeight: 19,
    paddingLeft: 54,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
    alignSelf: 'stretch',
  },
  threadLine: {
    width: 2,
    flex: 1,
    minHeight: 24,
    marginTop: 6,
    borderRadius: 1,
  },
  inputCol: {
    flex: 1,
    minWidth: 0,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 2,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  authorHandle: {
    fontSize: 14,
    flexShrink: 1,
  },
  input: {
    fontSize: 19,
    lineHeight: 27,
    textAlignVertical: 'top',
    paddingTop: 4,
    paddingBottom: 8,
  },
  overLimit: {
    fontSize: 13,
    fontWeight: '600',
  },
});
