import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ElementRef } from 'react';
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

import { AnimatedCount, AnimatedEngagementIcon } from '@/components/sns/AnimatedEngagementIcon';
import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EditedLabel } from '@/components/sns/EditHistorySheet';
import { EmptyState } from '@/components/sns/EmptyState';
import { PostCard } from '@/components/sns/PostCard';
import { PostMoreMenu } from '@/components/sns/PostMoreMenu';
import { ProfileLink } from '@/components/sns/ProfileLink';
import { RichPostText } from '@/components/sns/RichPostText';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { formatCount, formatFullDate, formatRelativeTime } from '@/utils/format';

/** Deepest reply nesting rendered inline; deeper replies open via their own detail page. */
const MAX_REPLY_DEPTH = 3;
/** Cap on ancestor posts shown above the focused post (cycle/runaway guard). */
const MAX_ANCESTORS = 10;

type ReplyLookup = (postId: string) => Post[];

/** Total replies below a post, including nested ones (cycle-safe). */
function countDescendants(postId: string, getReplies: ReplyLookup, seen = new Set<string>()): number {
  if (seen.has(postId)) return 0;
  seen.add(postId);
  return getReplies(postId).reduce(
    (total, reply) => total + 1 + countDescendants(reply.id, getReplies, seen),
    0
  );
}

/**
 * One ancestor in the thread above the focused post, X-style: avatar column
 * with a connecting line running down to the next post in the chain.
 */
function AncestorPost({ post }: { post: Post }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('post.openDetail')}
      onPress={() => router.push(`/post/${post.id}`)}
      style={({ pressed }) => [
        styles.ancestorRow,
        pressed && { backgroundColor: theme.backgroundElement },
      ]}>
      <View style={styles.ancestorAvatarCol}>
        <Avatar name={post.author.displayName} color={post.author.avatarColor} uri={post.author.avatarUrl} size={42} />
        <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
      </View>
      <View style={styles.ancestorContent}>
        <View style={styles.ancestorHeader}>
          <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
            {post.author.displayName}
          </Text>
          {post.author.verified && <AppIcon name="verified" size={15} color={theme.accent} />}
          <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
            @{post.author.handle}
          </Text>
          <Text style={[styles.handle, { color: theme.textSecondary }]}>
            · {formatRelativeTime(post.createdAt, undefined, locale)}
          </Text>
        </View>
        <RichPostText content={post.content} style={styles.ancestorText} />
        {post.article && <ArticleCard article={post.article} variant="embedded" />}
      </View>
    </Pressable>
  );
}

interface ReplyThreadProps {
  post: Post;
  depth: number;
  getReplies: ReplyLookup;
  onLike: (postId: string) => void;
  onRepost: (postId: string) => void;
  onBookmark: (postId: string) => void;
}

/** A reply plus its own replies, nested with a guide line like Threads/Bluesky. */
function ReplyThread({ post, depth, getReplies, onLike, onRepost, onBookmark }: ReplyThreadProps) {
  const theme = useTheme();
  const children = depth < MAX_REPLY_DEPTH ? getReplies(post.id) : [];
  return (
    <View>
      <PostCard
        post={post}
        showThreadLine={children.length > 0}
        onLike={onLike}
        onRepost={onRepost}
        onBookmark={onBookmark}
      />
      {children.length > 0 && (
        <View style={[styles.replyChildren, { borderLeftColor: theme.borderStrong }]}>
          {children.map((child) => (
            <ReplyThread
              key={child.id}
              post={child}
              depth={depth + 1}
              getReplies={getReplies}
              onLike={onLike}
              onRepost={onRepost}
              onBookmark={onBookmark}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function PostDetailScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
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

  const replyInputRef = useRef<ElementRef<typeof TextInput>>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyFocused, setReplyFocused] = useState(false);

  const post = id ? getPostById(id) : null;
  const replies = id ? getRepliesForPost(id) : [];

  // Ancestor chain (root first) so a reply opened directly still shows the
  // conversation it belongs to, like X/Threads thread view.
  const ancestors: Post[] = [];
  if (post) {
    const seen = new Set<string>([post.id]);
    let cursor: Post | null = post;
    while (cursor?.replyToPostId && ancestors.length < MAX_ANCESTORS) {
      const parent = getPostById(cursor.replyToPostId);
      if (!parent || seen.has(parent.id)) break;
      seen.add(parent.id);
      ancestors.unshift(parent);
      cursor = parent;
    }
  }
  const totalReplyCount = post ? countDescendants(post.id, getRepliesForPost) : 0;
  // Views label with the compact number split out so it can render bold,
  // X-style ("13.8万 件の表示"). The plural key needs the numeric count;
  // swap the raw digits for the compact formatCount rendering first.
  const viewsCompact = post ? formatCount(post.stats.views, locale) : '';
  const viewsLabel = post
    ? t('common.viewsCount', { count: post.stats.views }).replace(
        String(post.stats.views),
        viewsCompact
      )
    : '';
  const viewsSplitAt = viewsCompact ? viewsLabel.indexOf(viewsCompact) : -1;
  const viewsBefore = viewsSplitAt >= 0 ? viewsLabel.slice(0, viewsSplitAt) : viewsLabel;
  const viewsAfter =
    viewsSplitAt >= 0 ? viewsLabel.slice(viewsSplitAt + viewsCompact.length) : '';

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
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              style={({ pressed }) => [
                styles.backButton,
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <AppIcon name="back" size={IconSize.medium} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              {t('post.title')}
            </Text>
          </View>
          <EmptyState icon="search" title={t('post.notFound')} style={styles.notFoundWrap} />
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
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              style={({ pressed }) => [
                styles.backButton,
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <AppIcon name="back" size={IconSize.medium} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              {t('post.title')}
            </Text>
            <View style={styles.headerMenu}>
              <PostMoreMenu post={post} onDeleted={() => router.back()} />
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {ancestors.map((ancestor) => (
              <AncestorPost key={ancestor.id} post={ancestor} />
            ))}
            <View style={[styles.mainPost, { borderBottomColor: theme.border }]}>
              <ProfileLink userId={post.authorId} name={post.author.displayName} style={styles.authorRow}>
                <Avatar name={post.author.displayName} color={post.author.avatarColor} uri={post.author.avatarUrl} size={46} />
                <View style={styles.authorInfo}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
                      {post.author.displayName}
                    </Text>
                    {post.author.verified && (
                      <AppIcon name="verified" size={16} color={theme.accent} />
                    )}
                  </View>
                  <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
                    @{post.author.handle}
                  </Text>
                </View>
              </ProfileLink>

              <RichPostText content={post.content} style={styles.contentText} />

              {post.article && <ArticleCard article={post.article} variant="embedded" />}

              <View style={styles.timestampRow}>
                <Text style={[styles.timestamp, { color: theme.textSecondary }]}>
                  {formatFullDate(post.createdAt, locale)} · {viewsBefore}
                  <Text style={[styles.viewsBold, { color: theme.text }]}>{viewsCompact}</Text>
                  {viewsAfter}
                  {post.pinned ? ` · ${t('post.pinned')}` : ''}
                </Text>
                <EditedLabel
                  post={post}
                  style={[styles.timestamp, { color: theme.textSecondary }]}
                />
              </View>

              {post.replyScope && post.replyScope !== 'everyone' && (
                <View style={styles.replyScopeRow}>
                  <AppIcon
                    name={post.replyScope === 'verified' ? 'verified' : 'person'}
                    size={15}
                    color={theme.accent}
                  />
                  <Text style={[styles.replyScopeText, { color: theme.accent }]}>
                    {t(
                      post.replyScope === 'verified'
                        ? 'compose.replyScopeVerified'
                        : 'compose.replyScopeFollowing'
                    )}
                  </Text>
                </View>
              )}

              {/* X-style single action row: icon + count, hairlines above/below. */}
              <View
                style={[
                  styles.actionsRow,
                  { borderTopColor: theme.border, borderBottomColor: theme.border },
                ]}>
                <Pressable
                  onPress={() => replyInputRef.current?.focus()}
                  accessibilityRole="button"
                  accessibilityLabel={t('post.reply')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AppIcon name="reply" size={IconSize.medium} color={theme.textSecondary} />
                  <Text style={[styles.actionCount, { color: theme.textSecondary }]}>
                    {formatCount(post.stats.replies, locale)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void toggleRepost(post.id)}
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    post.viewerState.reposted ? 'post.undoRepost' : 'post.repost'
                  )}
                  accessibilityState={{ selected: post.viewerState.reposted }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AnimatedEngagementIcon
                    kind="repost"
                    active={post.viewerState.reposted}
                    resetKey={post.id}
                    burstColor={theme.repost}>
                    <AppIcon
                      name="repost"
                      size={IconSize.medium}
                      color={post.viewerState.reposted ? theme.repost : theme.textSecondary}
                    />
                  </AnimatedEngagementIcon>
                  <AnimatedCount
                    value={post.stats.reposts}
                    label={formatCount(post.stats.reposts, locale)}
                    resetKey={post.id}
                    style={[
                      styles.actionCount,
                      {
                        color: post.viewerState.reposted
                          ? theme.repost
                          : theme.textSecondary,
                      },
                    ]}
                  />
                </Pressable>
                <Pressable
                  onPress={() => void toggleLike(post.id)}
                  accessibilityRole="button"
                  accessibilityLabel={t('post.like')}
                  accessibilityState={{ selected: post.viewerState.liked }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AnimatedEngagementIcon
                    kind="like"
                    active={post.viewerState.liked}
                    resetKey={post.id}
                    burstColor={theme.like}>
                    <AppIcon
                      name={post.viewerState.liked ? 'likeFilled' : 'like'}
                      size={IconSize.medium}
                      color={post.viewerState.liked ? theme.like : theme.textSecondary}
                    />
                  </AnimatedEngagementIcon>
                  <AnimatedCount
                    value={post.stats.likes}
                    label={formatCount(post.stats.likes, locale)}
                    resetKey={post.id}
                    style={[
                      styles.actionCount,
                      {
                        color: post.viewerState.liked ? theme.like : theme.textSecondary,
                      },
                    ]}
                  />
                </Pressable>
                <Pressable
                  onPress={() => void toggleBookmark(post.id)}
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    post.viewerState.bookmarked ? 'post.removeBookmark' : 'post.bookmark'
                  )}
                  accessibilityState={{ selected: post.viewerState.bookmarked }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AnimatedEngagementIcon
                    kind="bookmark"
                    active={post.viewerState.bookmarked}
                    resetKey={post.id}
                    burstColor={theme.accent}>
                    <AppIcon
                      name={post.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                      size={IconSize.medium}
                      color={post.viewerState.bookmarked ? theme.accent : theme.textSecondary}
                    />
                  </AnimatedEngagementIcon>
                  <AnimatedCount
                    value={post.stats.bookmarks}
                    label={formatCount(post.stats.bookmarks, locale)}
                    resetKey={post.id}
                    style={[
                      styles.actionCount,
                      {
                        color: post.viewerState.bookmarked
                          ? theme.accent
                          : theme.textSecondary,
                      },
                    ]}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.share')}
                  onPress={() => {
                    void Share.share({
                      message: `${post.author.displayName}: ${post.content}`,
                    });
                  }}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    styles.shareBtn,
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <AppIcon name="share" size={IconSize.medium} color={theme.textSecondary} />
                </Pressable>
              </View>

            </View>

            <View style={[styles.repliesHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.repliesTitle, { color: theme.text }]}>
                {t('post.repliesCount', { count: totalReplyCount })}
              </Text>
            </View>

            {replies.length === 0 ? (
              <EmptyState icon="reply" message={t('post.firstReply')} />
            ) : (
              replies.map((reply) => (
                <ReplyThread
                  key={reply.id}
                  post={reply}
                  depth={0}
                  getReplies={getRepliesForPost}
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
              color={currentUser?.avatarColor ?? theme.accent} uri={currentUser?.avatarUrl}
              size={36}
            />
            <TextInput
              ref={replyInputRef}
              value={replyText}
              onChangeText={setReplyText}
              placeholder={t('post.replyPlaceholder')}
              placeholderTextColor={theme.textSecondary}
              onFocus={() => setReplyFocused(true)}
              onBlur={() => setReplyFocused(false)}
              style={[
                styles.replyInput,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: replyFocused ? theme.accent : 'transparent',
                },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('post.reply')}
              accessibilityState={{ disabled: !replyText.trim() || sending, busy: sending }}
              onPress={() => void handleSendReply()}
              disabled={!replyText.trim() || sending}
              style={({ pressed }) => [
                styles.sendBtn,
                {
                  backgroundColor:
                    replyText.trim() && !sending ? theme.accent : theme.backgroundSelected,
                },
                pressed && {
                  opacity: Motion.pressedOpacity,
                  transform: [{ scale: Motion.pressedScale }],
                },
              ]}>
              <AppIcon
                name="send"
                size={IconSize.small}
                color={replyText.trim() && !sending ? theme.inverseText : theme.textSecondary}
              />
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
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderBottomWidth: Hairline,
  },
  backButton: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flexShrink: 1,
    ...Typography.headline,
  },
  headerMenu: {
    marginLeft: 'auto',
  },
  notFoundWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  ancestorRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  ancestorAvatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    marginTop: Spacing.sm,
    borderRadius: 1,
  },
  ancestorContent: {
    flex: 1,
    minWidth: 0,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
  },
  ancestorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  ancestorText: {
    ...Typography.callout,
  },
  replyChildren: {
    marginLeft: Spacing.xxxl,
    borderLeftWidth: 2,
  },
  mainPost: {
    padding: Spacing.lg,
    paddingBottom: 0,
    gap: Spacing.md,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  authorInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    flexShrink: 1,
    ...Typography.bodyStrong,
  },
  handle: {
    ...Typography.subhead,
  },
  contentText: {
    ...Typography.headline,
    fontWeight: '400',
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  timestamp: {
    ...Typography.footnote,
  },
  replyScopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  replyScopeText: {
    ...Typography.footnote,
    fontWeight: '600',
  },
  viewsBold: {
    ...Typography.footnote,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    // Full-bleed hairlines: cancel the main post's horizontal padding.
    marginHorizontal: -Spacing.lg,
    paddingHorizontal: Spacing.lg,
    borderTopWidth: Hairline,
    borderBottomWidth: Hairline,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    minWidth: 0,
  },
  shareBtn: {
    justifyContent: 'flex-end',
  },
  actionCount: {
    ...Typography.subhead,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  repliesHeader: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  repliesTitle: {
    ...Typography.headline,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: Hairline,
  },
  replyInput: {
    flex: 1,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    ...Typography.callout,
  },
  sendBtn: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
