import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ElementRef } from 'react';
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
import { QuoteCard } from '@/components/sns/QuoteCard';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { findActiveToken, suggestHashtags } from '@/utils/hashtag';

const MAX_LENGTH = 280;
const QUICK_TAGS = ['#ReactNative', '#Expo', '#algorithm', '#Supabase', '#design'];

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
  const [submitting, setSubmitting] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number }>({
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
  const canSubmit =
    canEdit &&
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

  // --- Hashtag / mention completion -------------------------------------
  const activeToken = useMemo(
    () =>
      selection.start === selection.end ? findActiveToken(content, selection.start) : null,
    [content, selection]
  );

  const hashtagSuggestions = useMemo(() => {
    if (activeToken?.type !== 'hashtag') return [];
    return suggestHashtags(hashtagStats, activeToken.partial).filter(
      (stat) => stat.name !== activeToken.partial
    );
  }, [activeToken, hashtagStats]);

  const mentionSuggestions = useMemo(() => {
    if (activeToken?.type !== 'mention') return [];
    const partial = activeToken.partial.toLowerCase();
    return knownUsers
      .filter((user) => user.id !== currentUser?.id)
      .filter(
        (user) =>
          !partial ||
          user.handle.toLowerCase().includes(partial) ||
          user.displayName.toLowerCase().includes(partial)
      )
      .slice(0, 6);
  }, [activeToken, currentUser?.id, knownUsers]);

  const applyCompletion = (insert: string) => {
    if (!activeToken) return;
    const next =
      content.slice(0, activeToken.start) + insert + content.slice(activeToken.end);
    const cursor = activeToken.start + insert.length;
    setContent(next);
    setSelection({ start: cursor, end: cursor });
    inputRef.current?.focus();
  };

  const showSuggestions =
    (activeToken?.type === 'hashtag' && hashtagSuggestions.length > 0) ||
    (activeToken?.type === 'mention' && mentionSuggestions.length > 0);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.cancelText, { color: theme.text }]} numberOfLines={1}>
                {t('common.cancel')}
              </Text>
            </Pressable>

            {!isEditing && !parentPost && !quotedPost && (
              <Pressable
                onPress={handleSwitchToArticle}
                style={({ pressed }) => [
                  styles.switchArticleBtn,
                  {
                    backgroundColor: theme.accentSoft,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}>
                <AppIcon name="article" size={14} color={theme.accent} />
                <Text
                  style={[styles.switchArticleText, { color: theme.accent }]}
                  numberOfLines={1}>
                  {t('nav.writeArticle')}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => void handleSubmit()}
              disabled={!canSubmit}
              style={({ pressed }) => [
                styles.postBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: !canSubmit ? 0.45 : pressed ? 0.8 : 1,
                },
              ]}>
              <Text style={styles.postBtnText} numberOfLines={1}>
                {isEditing
                  ? t('compose.submitSave')
                  : parentPost
                    ? t('compose.submitReply')
                    : t('compose.submitPost')}
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {parentPost && (
              <View style={styles.replyContext}>
                <View style={styles.avatarCol}>
                  <Avatar
                    name={parentPost.author.displayName}
                    color={parentPost.author.avatarColor}
                    size={38}
                  />
                  <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
                </View>
                <View style={styles.parentTextCol}>
                  <Text style={[styles.parentName, { color: theme.text }]}>
                    {parentPost.author.displayName}{' '}
                    <Text style={{ color: theme.textSecondary, fontWeight: '400' }}>
                      @{parentPost.author.handle}
                    </Text>
                  </Text>
                  <Text style={[styles.parentContent, { color: theme.textSecondary }]}>
                    {parentPost.content}
                  </Text>
                  <Text style={[styles.replyingTo, { color: theme.textSecondary }]}>
                    {t('compose.replyingTo')}{' '}
                    <Text style={{ color: theme.accent }}>@{parentPost.author.handle}</Text>
                  </Text>
                </View>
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

            {quotedPost && (
              <View style={styles.quotePreview}>
                <QuoteCard post={quotedPost} />
              </View>
            )}
          </ScrollView>

          {showSuggestions && (
            <View
              style={[
                styles.suggestions,
                { borderTopColor: theme.border, backgroundColor: theme.background },
              ]}>
              {activeToken?.type === 'hashtag'
                ? hashtagSuggestions.map((stat) => (
                    <Pressable
                      key={stat.key}
                      accessibilityRole="button"
                      accessibilityLabel={t('compose.completeHashtag', { tag: stat.name })}
                      onPress={() => applyCompletion(`#${stat.name} `)}
                      style={({ pressed }) => [
                        styles.suggestionRow,
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}>
                      <Text style={[styles.suggestionTag, { color: theme.accent }]}>
                        #{stat.name}
                      </Text>
                      <Text style={[styles.suggestionCount, { color: theme.textSecondary }]}>
                        {t('common.postsCount', { count: stat.count })}
                      </Text>
                    </Pressable>
                  ))
                : mentionSuggestions.map((user) => (
                    <Pressable
                      key={user.id}
                      accessibilityRole="button"
                      accessibilityLabel={t('compose.mentionUser', { name: user.displayName })}
                      onPress={() => applyCompletion(`@${user.handle} `)}
                      style={({ pressed }) => [
                        styles.suggestionRow,
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}>
                      <Avatar name={user.displayName} color={user.avatarColor} size={32} />
                      <View style={styles.suggestionUserCol}>
                        <Text
                          style={[styles.suggestionName, { color: theme.text }]}
                          numberOfLines={1}>
                          {user.displayName}
                        </Text>
                        <Text
                          style={[styles.suggestionCount, { color: theme.textSecondary }]}
                          numberOfLines={1}>
                          @{user.handle}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
            </View>
          )}

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tagsRow}>
              {QUICK_TAGS.map((tag) => (
                <Pressable
                  key={tag}
                  onPress={() => handleAppendTag(tag)}
                  style={[styles.tagChip, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.tagChipText, { color: theme.accent }]}>{tag}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text
              style={[
                styles.counter,
                {
                  color:
                    remaining < 0
                      ? theme.like
                      : remaining <= 20
                        ? theme.warning
                        : theme.textSecondary,
                },
              ]}>
              {remaining}
            </Text>
          </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
  },
  switchArticleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  switchArticleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  postBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  postBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 12,
  },
  replyContext: {
    flexDirection: 'row',
    gap: 12,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    minHeight: 28,
    marginTop: 6,
    borderRadius: 1,
  },
  parentTextCol: {
    flex: 1,
    gap: 4,
    paddingBottom: 8,
  },
  parentName: {
    fontSize: 14,
    fontWeight: '700',
  },
  parentContent: {
    fontSize: 14,
    lineHeight: 20,
  },
  replyingTo: {
    fontSize: 12,
    marginTop: 4,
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
  quotePreview: {
    paddingLeft: 54,
  },
  suggestions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
    maxHeight: 264,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  suggestionTag: {
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionCount: {
    fontSize: 12,
  },
  suggestionUserCol: {
    flex: 1,
    minWidth: 0,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  tagsRow: {
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  counter: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
