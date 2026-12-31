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

import { Radius } from '@/constants/theme';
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
                style={({ pressed }) => pressed && { opacity: 0.6 }}>
                <AppIcon name="close" size={20} color={theme.textSecondary} />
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
                            pressed && { opacity: 0.6 },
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
                style={[
                  styles.input,
                  { color: theme.text, backgroundColor: theme.backgroundElement },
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
                  pressed && canSend && { opacity: 0.8 },
                ]}>
                {sending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <AppIcon
                    name="send"
                    size={17}
                    color={canSend ? '#FFFFFF' : theme.textSecondary}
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
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    maxHeight: '82%',
  },
  sheetInner: {
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 16,
  },
  loading: {
    paddingVertical: 28,
  },
  empty: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 28,
  },
  commentRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  commentBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  commentMeta: {
    fontSize: 12,
    flexShrink: 1,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  deleteButton: {
    padding: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 110,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.large,
    textAlignVertical: 'top',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
