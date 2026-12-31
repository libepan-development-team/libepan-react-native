import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Elevation, Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { FanClubPost, FanClubPostComment } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

interface FanClubCommentsSheetProps {
  post: FanClubPost;
  visible: boolean;
  onClose: () => void;
}

/**
 * Bottom sheet with the comments on one members-only post. Every member
 * (owner included) can comment; own comments can be deleted.
 */
export function FanClubCommentsSheet({ post, visible, onClose }: FanClubCommentsSheetProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const {
    currentUser,
    getFanClubPostComments,
    createFanClubPostComment,
    deleteFanClubPostComment,
  } = useFeed();
  const [comments, setComments] = useState<FanClubPostComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getFanClubPostComments(post.id)
      .then((loaded) => {
        if (!cancelled) setComments(loaded);
      })
      .catch(() => {
        if (!cancelled) setComments([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [getFanClubPostComments, post.id, visible]);

  const canSend = draft.trim().length > 0 && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      const comment = await createFanClubPostComment(post.clubId, post.id, draft);
      if (comment) {
        setComments((prev) => [...prev, comment]);
        setDraft('');
      }
    } catch {
      // Keep the draft so the member can retry.
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (comment: FanClubPostComment) => {
    if (deletingId) return;
    setDeletingId(comment.id);
    try {
      const ok = await deleteFanClubPostComment(post.clubId, post.id, comment.id);
      if (ok) setComments((prev) => prev.filter((c) => c.id !== comment.id));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.sheetInner}>
            <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.text }]}>{t('fanClub.comments')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                hitSlop={8}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeButton,
                  { backgroundColor: theme.backgroundElement },
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <AppIcon name="close" size={IconSize.small} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled">
              {loading ? (
                <ActivityIndicator size="small" color={theme.accent} style={styles.loading} />
              ) : comments.length === 0 ? (
                <Text style={[styles.empty, { color: theme.textSecondary }]}>
                  {t('fanClub.noComments')}
                </Text>
              ) : (
                comments.map((comment) => {
                  const isOwn = currentUser?.id === comment.authorId;
                  return (
                    <View key={comment.id} style={styles.commentRow}>
                      <Avatar
                        name={comment.author.displayName}
                        color={comment.author.avatarColor}
                        uri={comment.author.avatarUrl}
                        size={34}
                      />
                      <View style={styles.commentBody}>
                        <View style={styles.commentMetaRow}>
                          <Text
                            style={[styles.commentAuthor, { color: theme.text }]}
                            numberOfLines={1}>
                            {comment.author.displayName}
                          </Text>
                          {comment.author.verified && (
                            <AppIcon name="verified" size={13} color={theme.accent} />
                          )}
                          <Text
                            style={[styles.commentMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            @{comment.author.handle} ·{' '}
                            {formatRelativeTime(comment.createdAt, undefined, locale)}
                          </Text>
                        </View>
                        <Text style={[styles.commentText, { color: theme.text }]}>
                          {comment.content}
                        </Text>
                      </View>
                      {isOwn && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('fanClub.deleteComment')}
                          accessibilityState={{ disabled: deletingId === comment.id }}
                          disabled={deletingId === comment.id}
                          hitSlop={8}
                          onPress={() => handleDelete(comment)}
                          style={({ pressed }) => [
                            styles.deleteButton,
                            pressed && { opacity: Motion.pressedOpacity },
                          ]}>
                          {deletingId === comment.id ? (
                            <ActivityIndicator size="small" color={theme.textSecondary} />
                          ) : (
                            <AppIcon name="trash" size={16} color={theme.textSecondary} />
                          )}
                        </Pressable>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            <View style={[styles.inputRow, { borderTopColor: theme.border }]}>
              {currentUser && (
                <Avatar
                  name={currentUser.displayName}
                  color={currentUser.avatarColor}
                  uri={currentUser.avatarUrl}
                  size={34}
                />
              )}
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={t('fanClub.commentPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                multiline
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderColor: inputFocused ? theme.accent : 'transparent',
                  },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('fanClub.sendComment')}
                accessibilityState={{ disabled: !canSend }}
                disabled={!canSend}
                onPress={handleSend}
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: canSend ? theme.accent : theme.backgroundSelected },
                  pressed &&
                    canSend && {
                      opacity: Motion.pressedOpacity,
                      transform: [{ scale: Motion.pressedScale }],
                    },
                ]}>
                {sending ? (
                  <ActivityIndicator size="small" color={theme.inverseText} />
                ) : (
                  <AppIcon
                    name="send"
                    size={17}
                    color={canSend ? theme.inverseText : theme.textSecondary}
                  />
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    ...Elevation.sheet,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    maxHeight: '82%',
  },
  sheetInner: {
    paddingTop: Spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.sm,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  title: {
    ...Typography.headline,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.lg,
  },
  loading: {
    paddingVertical: Spacing.xxxl,
  },
  empty: {
    ...Typography.subhead,
    textAlign: 'center',
    paddingVertical: Spacing.xxxl,
  },
  commentRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  commentBody: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  commentAuthor: {
    ...Typography.subheadStrong,
    flexShrink: 1,
  },
  commentMeta: {
    ...Typography.caption,
    flexShrink: 1,
  },
  commentText: {
    ...Typography.callout,
  },
  deleteButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    borderTopWidth: Hairline,
  },
  input: {
    flex: 1,
    ...Typography.callout,
    minHeight: TouchTarget,
    maxHeight: 110,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.large,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  sendButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
