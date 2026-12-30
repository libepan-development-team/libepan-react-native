import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { PostCard } from '@/components/sns/PostCard';
import { PostMoreMenu } from '@/components/sns/PostMoreMenu';
import { ProfileLink } from '@/components/sns/ProfileLink';
import { RichPostText } from '@/components/sns/RichPostText';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { formatCount, formatFullDate } from '@/utils/format';

export default function PostDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    currentUser,
    getPostById,
    getRepliesForPost,
    createPost,
    toggleLike,
    toggleRepost,
    toggleBookmark,
  } = useFeed();

  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const post = id ? getPostById(id) : null;
  const replies = id ? getRepliesForPost(id) : [];

  const handleSendReply = async () => {
    if (!post || !replyText.trim() || sending) return;
    setSending(true);
    try {
      await createPost({ content: replyText, replyToPostId: post.id });
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  if (!post) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="戻る">
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>投稿</Text>
          </View>
          <View style={styles.notFoundWrap}>
            <Text style={[styles.notFoundText, { color: theme.textSecondary }]}>
              投稿が見つかりませんでした。
            </Text>
          </View>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="戻る">
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>投稿</Text>
            <View style={styles.headerMenu}>
              <PostMoreMenu post={post} onDeleted={() => router.back()} />
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={[styles.mainPost, { borderBottomColor: theme.border }]}>
              <ProfileLink userId={post.authorId} name={post.author.displayName} style={styles.authorRow}>
                <Avatar name={post.author.displayName} color={post.author.avatarColor} size={46} />
                <View style={styles.authorInfo}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.displayName, { color: theme.text }]}>
                      {post.author.displayName}
                    </Text>
                    {post.author.verified && (
                      <AppIcon name="verified" size={16} color={theme.accent} />
                    )}
                  </View>
                  <Text style={[styles.handle, { color: theme.textSecondary }]}>
                    @{post.author.handle}
                  </Text>
                </View>
              </ProfileLink>

              <RichPostText content={post.content} style={styles.contentText} />

              {post.article && <ArticleCard article={post.article} variant="embedded" />}

              <Text style={[styles.timestamp, { color: theme.textSecondary }]}>
                {formatFullDate(post.createdAt)} · {formatCount(post.stats.views)} 件の表示
                {post.editedAt ? ' · 編集済み' : ''}
                {post.pinned ? ' · 固定された投稿' : ''}
              </Text>

              <View
                style={[
                  styles.statsBar,
                  { borderTopColor: theme.border, borderBottomColor: theme.border },
                ]}>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  <Text style={[styles.statBold, { color: theme.text }]}>
                    {formatCount(post.stats.replies)}
                  </Text>{' '}
                  返信
                </Text>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  <Text style={[styles.statBold, { color: theme.text }]}>
                    {formatCount(post.stats.reposts)}
                  </Text>{' '}
                  リポスト
                </Text>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  <Text style={[styles.statBold, { color: theme.text }]}>
                    {formatCount(post.stats.likes)}
                  </Text>{' '}
                  いいね
                </Text>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  <Text style={[styles.statBold, { color: theme.text }]}>
                    {formatCount(post.stats.bookmarks)}
                  </Text>{' '}
                  保存
                </Text>
              </View>

              <View style={styles.actionsRow}>
                <Pressable onPress={() => void toggleRepost(post.id)} hitSlop={8}>
                  <AppIcon
                    name="repost"
                    size={22}
                    color={post.viewerState.reposted ? theme.repost : theme.textSecondary}
                  />
                </Pressable>
                <Pressable onPress={() => void toggleLike(post.id)} hitSlop={8}>
                  <AppIcon
                    name={post.viewerState.liked ? 'likeFilled' : 'like'}
                    size={22}
                    color={post.viewerState.liked ? theme.like : theme.textSecondary}
                  />
                </Pressable>
                <Pressable onPress={() => void toggleBookmark(post.id)} hitSlop={8}>
                  <AppIcon
                    name={post.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                    size={22}
                    color={post.viewerState.bookmarked ? theme.accent : theme.textSecondary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => {
                    void Share.share({
                      message: `${post.author.displayName}: ${post.content}`,
                    });
                  }}
                  hitSlop={8}>
                  <AppIcon name="share" size={20} color={theme.textSecondary} />
                </Pressable>
              </View>

            </View>

            <View style={[styles.repliesHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.repliesTitle, { color: theme.text }]}>
                返信（{replies.length}）
              </Text>
            </View>

            {replies.length === 0 ? (
              <View style={styles.noRepliesWrap}>
                <Text style={[styles.noRepliesText, { color: theme.textSecondary }]}>
                  最初の返信を送ってみましょう。
                </Text>
              </View>
            ) : (
              replies.map((reply) => (
                <PostCard
                  key={reply.id}
                  post={reply}
                  onLike={toggleLike}
                  onRepost={toggleRepost}
                  onBookmark={toggleBookmark}
                />
              ))
            )}
          </ScrollView>

          <View
            style={[
              styles.replyBar,
              { borderTopColor: theme.border, backgroundColor: theme.background },
            ]}>
            <Avatar
              name={currentUser?.displayName ?? 'L'}
              color={currentUser?.avatarColor ?? theme.accent}
              size={34}
            />
            <TextInput
              value={replyText}
              onChangeText={setReplyText}
              placeholder="返信をポスト"
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.replyInput,
                { color: theme.text, backgroundColor: theme.backgroundElement },
              ]}
            />
            <Pressable
              onPress={() => void handleSendReply()}
              disabled={!replyText.trim() || sending}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: !replyText.trim() || sending ? 0.4 : 1,
                },
              ]}>
              <AppIcon name="send" size={16} color="#FFFFFF" />
            </Pressable>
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
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  headerMenu: {
    marginLeft: 'auto',
  },
  notFoundWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    fontSize: 15,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  mainPost: {
    padding: 16,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '700',
  },
  handle: {
    fontSize: 14,
  },
  contentText: {
    fontSize: 17,
    lineHeight: 26,
  },
  timestamp: {
    fontSize: 13,
  },
  statsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statText: {
    fontSize: 13,
  },
  statBold: {
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  repliesHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  repliesTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  noRepliesWrap: {
    padding: 28,
    alignItems: 'center',
  },
  noRepliesText: {
    fontSize: 13,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  replyInput: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
