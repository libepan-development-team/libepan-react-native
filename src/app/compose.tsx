import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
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

const MAX_LENGTH = 280;
const QUICK_TAGS = ['#ReactNative', '#Expo', '#algorithm', '#Supabase', '#design'];

export default function ComposeScreen() {
  const theme = useTheme();
  const { replyTo, quoteOf } = useLocalSearchParams<{ replyTo?: string; quoteOf?: string }>();
  const { currentUser, getPostById, createPost } = useFeed();

  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const parentPost = replyTo ? getPostById(replyTo) : null;
  const quotedPost = quoteOf ? getPostById(quoteOf) : null;
  const remaining = MAX_LENGTH - content.length;
  const canSubmit =
    (content.trim().length > 0 || Boolean(quotedPost)) && remaining >= 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await createPost({
        content,
        replyToPostId: parentPost?.id,
        quoteOfPostId: quotedPost?.id,
      });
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
    setContent(`${content}${prefix}${tag}`);
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={[styles.cancelText, { color: theme.text }]}>キャンセル</Text>
            </Pressable>

            {!parentPost && !quotedPost && (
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
                <Text style={[styles.switchArticleText, { color: theme.accent }]}>
                  記事を書く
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
              <Text style={styles.postBtnText}>{parentPost ? '返信する' : '投稿する'}</Text>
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
                    返信先:{' '}
                    <Text style={{ color: theme.accent }}>@{parentPost.author.handle}</Text>
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.composerRow}>
              <Avatar
                name={currentUser?.displayName ?? 'L'}
                color={currentUser?.avatarColor ?? theme.accent}
                size={42}
              />
              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder={parentPost ? '返信をポスト...' : quotedPost ? 'コメントを追加...' : 'いまどうしてる？'}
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
