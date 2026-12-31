import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ElementRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { ComposeCompletionSuggestions } from '@/components/sns/compose/ComposeCompletionSuggestions';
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
  const { replyTo, quoteOf, text, editPost: editPostId } = useLocalSearchParams<{
    replyTo?: string;
    quoteOf?: string;
    text?: string;
    editPost?: string;
  }>();
  const { currentUser, isLoading, getPostById, createPost, editPost, hashtagStats, knownUsers } =
    useFeed();

  const [content, setContent] = useState(typeof text === 'string' ? text : '');
  const [pollOptions, setPollOptions] = useState<string[] | null>(null);
  const [pollDurationHours, setPollDurationHours] = useState(24);
  const [submitting, setSubmitting] = useState(false);
  const [selection, setSelection] = useState<ComposeSelection>({
    start: typeof text === 'string' ? text.length : 0,
    end: typeof text === 'string' ? text.length : 0,
  });
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);

  const editingPost = editPostId ? getPostById(editPostId) : null;
  const isEditing = Boolean(editPostId);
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

  const handleSubmit = async () => {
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
      }
      router.back();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchToArticle = () => {
    router.replace({
      pathname: '/article/new',
      params: content.trim().length > 0 ? { initialBody: content } : undefined,
    });
  };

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

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ComposeHeader
            showSwitchToArticle={!isEditing && !parentPost && !quotedPost}
            canSubmit={canSubmit}
            submitLabel={
              isEditing
                ? t('compose.submitSave')
                : parentPost
                  ? t('compose.submitReply')
                  : t('compose.submitPost')
            }
            onCancel={() => router.back()}
            onSwitchToArticle={handleSwitchToArticle}
            onSubmit={() => void handleSubmit()}
          />

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {parentPost && <ComposeReplyContext post={parentPost} />}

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
              <Avatar
                name={currentUser?.displayName ?? 'L'}
                color={currentUser?.avatarColor ?? theme.accent}
                size={42}
              />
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
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text }]}
                multiline
                autoFocus
                maxLength={MAX_LENGTH + 20}
              />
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

          {showSuggestions && (
            <ComposeCompletionSuggestions
              activeToken={activeToken}
              hashtagSuggestions={hashtagSuggestions}
              mentionSuggestions={mentionSuggestions}
              onApplyCompletion={applyCompletion}
            />
          )}

          <ComposeFooter
            remaining={remaining}
            onAppendTag={handleAppendTag}
            onAddPoll={
              !isEditing && !parentPost && !quotedPost && pollOptions === null
                ? () => setPollOptions(['', ''])
                : undefined
            }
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
  body: {
    padding: 16,
    gap: 12,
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
  input: {
    flex: 1,
    fontSize: 18,
    lineHeight: 25,
    minHeight: 140,
    textAlignVertical: 'top',
    paddingTop: 6,
  },
});
