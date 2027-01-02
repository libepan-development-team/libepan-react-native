import * as ImagePicker from 'expo-image-picker';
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
  createComposeDraftId,
  loadComposeDrafts,
  removeComposeDraft,
  upsertComposeDraft,
  type ComposeDraft,
} from '@/components/sns/compose/composeDraft';
import { ComposeDraftSheet } from '@/components/sns/compose/ComposeDraftSheet';
import { ComposeFooter } from '@/components/sns/compose/ComposeFooter';
import {
  COMPOSE_MAX_PHOTOS,
  ComposeMediaPreview,
} from '@/components/sns/compose/ComposeMediaPreview';
import { ComposeReplyScope } from '@/components/sns/compose/ComposeReplyScope';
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
import type { PostMedia, ReplyScope } from '@/types/sns';
import { isValidPollOptions, normalizePollOptions } from '@/utils/poll';

const MAX_LENGTH = 280;

export default function ComposeScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const {
    replyTo,
    quoteOf,
    text,
    editPost: editPostId,
    draftId: draftIdParam,
  } = useLocalSearchParams<{
    replyTo?: string;
    quoteOf?: string;
    text?: string;
    editPost?: string;
    draftId?: string;
  }>();
  const { currentUser, isLoading, getPostById, createPost, editPost, hashtagStats, knownUsers } =
    useFeed();
  // Drafts belong to the active profile; an unknown profile (still
  // loading) sees none rather than another profile's.
  const profileId = currentUser?.id ?? null;

  const isEditing = Boolean(editPostId);
  const initialText = typeof text === 'string' ? text : '';

  // Saved drafts drive the header "Drafts" link. One is restored
  // automatically when reopening the same composer context (same reply/quote
  // target, no explicit initial text, not editing) — the draft named by the
  // draftId param when present, otherwise the newest matching draft. The
  // link lets the user switch between or delete the rest manually.
  const [drafts, setDrafts] = useState<ComposeDraft[]>(() =>
    isEditing ? [] : loadComposeDrafts(profileId)
  );
  const [restoredDraft] = useState(() => {
    if (isEditing || initialText) return null;
    if (draftIdParam) return drafts.find((draft) => draft.id === draftIdParam) ?? null;
    return (
      drafts.find(
        (draft) =>
          (draft.replyToPostId ?? undefined) === (replyTo ?? undefined) &&
          (draft.quoteOfPostId ?? undefined) === (quoteOf ?? undefined)
      ) ?? null
    );
  });
  const [activeDraftId, setActiveDraftId] = useState<string | null>(restoredDraft?.id ?? null);
  const [draftRestored, setDraftRestored] = useState(Boolean(restoredDraft));
  const [draftSheetVisible, setDraftSheetVisible] = useState(false);

  const [content, setContent] = useState(restoredDraft?.content ?? initialText);
  const [pollOptions, setPollOptions] = useState<string[] | null>(
    restoredDraft?.pollOptions ?? null
  );
  const [pollDurationHours, setPollDurationHours] = useState(
    restoredDraft?.pollDurationHours ?? 24
  );
  const [replyScope, setReplyScope] = useState<ReplyScope>(
    restoredDraft?.replyScope ?? 'everyone'
  );
  const [media, setMedia] = useState<PostMedia[]>(restoredDraft?.media ?? []);
  const [photoError, setPhotoError] = useState<string | null>(null);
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
    (content.trim().length > 0 ||
      media.length > 0 ||
      Boolean(quotedPost) ||
      Boolean(editingPost?.articleId)) &&
    remaining >= 0 &&
    !submitting;
  const isDirty =
    !isUnchanged &&
    (content.trim().length > 0 ||
      media.length > 0 ||
      (pollOptions?.some((option) => option.trim()) ?? false));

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

  const buildCurrentDraft = useCallback(
    (id: string): ComposeDraft => ({
      id,
      content,
      pollOptions,
      pollDurationHours,
      replyToPostId: replyTo,
      quoteOfPostId: quoteOf,
      replyScope,
      media,
      savedAt: Date.now(),
    }),
    [content, media, pollDurationHours, pollOptions, quoteOf, replyScope, replyTo]
  );

  const clearEditor = useCallback(() => {
    setContent('');
    setPollOptions(null);
    setMedia([]);
    setReplyScope('everyone');
    setSelection({ start: 0, end: 0 });
    setActiveDraftId(null);
    setDraftRestored(false);
  }, []);

  const handleSaveDraftAndClose = () => {
    setDrafts(upsertComposeDraft(profileId, buildCurrentDraft(activeDraftId ?? createComposeDraftId())));
    setCloseSheetVisible(false);
    leave();
  };

  const handleDiscardAndClose = () => {
    // Discarding this composition removes only the draft it came from;
    // other saved drafts are not collateral damage.
    if (activeDraftId) setDrafts(removeComposeDraft(profileId, activeDraftId));
    setCloseSheetVisible(false);
    leave();
  };

  const applyDraft = useCallback((draft: ComposeDraft) => {
    setContent(draft.content);
    setPollOptions(draft.pollOptions);
    setPollDurationHours(draft.pollDurationHours);
    setReplyScope(draft.replyScope ?? 'everyone');
    setMedia(draft.media ?? []);
    setSelection({ start: draft.content.length, end: draft.content.length });
    setActiveDraftId(draft.id);
    setDraftRestored(true);
  }, []);

  // The active profile can arrive after mount (cold deep link while the
  // feed is still loading) or change under an open composer. Reload
  // that profile's drafts during render; restore one only into a
  // pristine editor so in-progress typing is never overwritten.
  const [draftsProfileId, setDraftsProfileId] = useState(profileId);
  if (!isEditing && draftsProfileId !== profileId) {
    const previousProfileId = draftsProfileId;
    setDraftsProfileId(profileId);
    const next = loadComposeDrafts(profileId);
    setDrafts(next);
    if (previousProfileId !== null) {
      // The composition no longer belongs to the draft it came from;
      // saving or discarding must not touch the new profile's drafts.
      setActiveDraftId(null);
      setDraftRestored(false);
    } else if (
      profileId &&
      !initialText &&
      !activeDraftId &&
      !content &&
      media.length === 0 &&
      !pollOptions
    ) {
      const match = draftIdParam
        ? (next.find((draft) => draft.id === draftIdParam) ?? null)
        : (next.find(
            (draft) =>
              (draft.replyToPostId ?? undefined) === (replyTo ?? undefined) &&
              (draft.quoteOfPostId ?? undefined) === (quoteOf ?? undefined)
          ) ?? null);
      if (match) applyDraft(match);
    }
  }

  const handleRestoreDraft = (draft: ComposeDraft) => {
    setDraftSheetVisible(false);
    if (draft.id === activeDraftId) {
      inputRef.current?.focus();
      return;
    }
    const sameContext =
      (draft.replyToPostId ?? undefined) === (replyTo ?? undefined) &&
      (draft.quoteOfPostId ?? undefined) === (quoteOf ?? undefined);
    if (!sameContext) {
      // A reply/quote draft must open against its own target post, so it
      // gets a fresh composer on the stack and this one stays underneath
      // with its content intact.
      router.push({
        pathname: '/compose',
        params: {
          ...(draft.replyToPostId ? { replyTo: draft.replyToPostId } : {}),
          ...(draft.quoteOfPostId ? { quoteOf: draft.quoteOfPostId } : {}),
          draftId: draft.id,
        },
      });
      return;
    }
    // Switching drafts never loses work: unsaved changes in the current
    // composition are saved back first (as its own draft when it did not
    // come from one).
    const activeDraft = drafts.find((item) => item.id === activeDraftId) ?? null;
    const unchangedFromActive =
      activeDraft !== null &&
      activeDraft.content === content &&
      JSON.stringify(activeDraft.pollOptions) === JSON.stringify(pollOptions) &&
      JSON.stringify(activeDraft.media ?? []) === JSON.stringify(media) &&
      (activeDraft.replyScope ?? 'everyone') === replyScope;
    if (isDirty && !unchangedFromActive) {
      setDrafts(upsertComposeDraft(profileId, buildCurrentDraft(activeDraftId ?? createComposeDraftId())));
    }
    applyDraft(draft);
    inputRef.current?.focus();
  };

  const handleDeleteDraft = (draft: ComposeDraft) => {
    const next = removeComposeDraft(profileId, draft.id);
    setDrafts(next);
    if (draft.id === activeDraftId) clearEditor();
    if (next.length === 0) setDraftSheetVisible(false);
  };

  const handleAddPhotos = useCallback(async () => {
    setPhotoError(null);
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setPhotoError(t('profileEdit.photoPermissionDenied'));
          return;
        }
      }
      const remainingSlots = COMPOSE_MAX_PHOTOS - media.length;
      if (remainingSlots <= 0) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        // Native caps the picker; web ignores this, so slice below too.
        selectionLimit: remainingSlots,
        orderedSelection: true,
        quality: 0.85,
      });
      if (result.canceled || result.assets.length === 0) return;
      const picked: PostMedia[] = result.assets.slice(0, remainingSlots).map((asset, index) => ({
        id: `media_local_${Date.now()}_${index}`,
        type: 'image',
        url: asset.uri,
        // Monochrome placeholder colors (only used if the image fails).
        accentColors: ['#2A2A2A', '#111111'],
        caption: '',
        aspectRatio:
          asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 16 / 10,
        altText: '',
      }));
      setMedia((previous) => [...previous, ...picked].slice(0, COMPOSE_MAX_PHOTOS));
      inputRef.current?.focus();
    } catch {
      setPhotoError(t('profileEdit.photoPickFailed'));
    }
  }, [media.length, t]);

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
          media: media.length > 0 ? media : undefined,
          // Reply scope applies to top-level posts (and quotes), not replies.
          replyScope: parentPost ? undefined : replyScope,
        });
        // Posting consumes only the draft this composition came from.
        if (activeDraftId) setDrafts(removeComposeDraft(profileId, activeDraftId));
      }
      allowLeaveRef.current = true;
      router.back();
    } finally {
      setSubmitting(false);
    }
  }, [
    activeDraftId,
    canSubmit,
    profileId,
    content,
    createPost,
    editPost,
    editingPost,
    isEditing,
    media,
    parentPost,
    pollDurationHours,
    pollOptions,
    quotedPost,
    replyScope,
  ]);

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
      if (closeSheetVisible || draftSheetVisible) return;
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
    draftSheetVisible,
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
            canSubmit={canSubmit}
            submitting={submitting}
            submitLabel={
              isEditing
                ? t('compose.submitSave')
                : parentPost
                  ? t('compose.submitReply')
                  : t('compose.postAction')
            }
            showDrafts={!isEditing && drafts.length > 0}
            draftsCount={drafts.length}
            onCancel={requestClose}
            onDrafts={() => setDraftSheetVisible(true)}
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
                    if (activeDraftId) setDrafts(removeComposeDraft(profileId, activeDraftId));
                    clearEditor();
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
                  color={currentUser?.avatarColor ?? theme.accent} uri={currentUser?.avatarUrl}
                  size={40}
                />
                {(pollOptions !== null || quotedPost || media.length > 0) && (
                  <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
                )}
              </View>
              <View style={styles.inputCol}>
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
                      minHeight: pollOptions !== null || quotedPost || media.length > 0 ? 72 : 132,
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

            {photoError && (
              <Text style={[styles.photoError, { color: theme.like }]}>{photoError}</Text>
            )}

            <ComposeMediaPreview media={media} onChangeMedia={setMedia} />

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

          {!isEditing && !parentPost && (
            <ComposeReplyScope value={replyScope} onChange={setReplyScope} />
          )}

          <ComposeFooter
            length={content.length}
            maxLength={MAX_LENGTH}
            onInsertToken={insertAtCursor}
            onAddPhotos={!isEditing ? () => void handleAddPhotos() : undefined}
            // X forbids poll + photos together; cap is four photos.
            photosDisabled={pollOptions !== null || media.length >= COMPOSE_MAX_PHOTOS}
            onAddPoll={
              !isEditing &&
              !parentPost &&
              !quotedPost &&
              pollOptions === null &&
              media.length === 0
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

        <ComposeDraftSheet
          visible={draftSheetVisible}
          drafts={drafts}
          activeDraftId={activeDraftId}
          onRestore={handleRestoreDraft}
          onDelete={handleDeleteDraft}
          onCancel={() => {
            setDraftSheetVisible(false);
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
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
    paddingLeft: 52,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarCol: {
    alignItems: 'center',
    width: 40,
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
  input: {
    fontSize: 19,
    lineHeight: 27,
    textAlignVertical: 'top',
    paddingTop: 7,
    paddingBottom: 8,
  },
  photoError: {
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 52,
  },
  overLimit: {
    fontSize: 13,
    fontWeight: '600',
  },
});
