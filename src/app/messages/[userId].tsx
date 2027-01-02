import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { openProfile } from '@/components/sns/ProfileLink';
import { RichPostText } from '@/components/sns/RichPostText';
import { MessageThreadSkeleton } from '@/components/sns/Skeleton';
import { showToast } from '@/components/sns/Toast';
import {
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type Locale } from '@/i18n';
import type { Conversation, DirectMessage } from '@/types/sns';

const MAX_MESSAGE_LENGTH = 1000;

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatClock(isoDate: string, locale: Locale): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  } catch {
    return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}

/**
 * 1:1 direct-message thread. Opening it marks the conversation read;
 * bubbles group by sender, days get separators, and the latest own
 * message shows a read receipt once the other side has seen it.
 */
export default function MessageThreadScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { currentUser, loadMessageThread, sendDirectMessage } = useFeed();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(
    userId ? 'loading' : 'missing'
  );
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const reducedMotion = useReducedMotion();
  const listRef = useRef<FlatList<DirectMessage>>(null);

  useEffect(() => {
    let active = true;
    if (!userId) return;
    loadMessageThread(userId).then((thread) => {
      if (!active) return;
      if (!thread) {
        setStatus('missing');
        return;
      }
      setConversation(thread.conversation);
      setMessages(thread.messages);
      setStatus('ready');
    });
    return () => {
      active = false;
    };
    // loadMessageThread is stable per profile; re-running on profile
    // switch reloads the thread as the new profile, which is intended.
  }, [loadMessageThread, userId]);

  const scrollToEnd = useCallback(() => {
    listRef.current?.scrollToEnd({ animated: !reducedMotion });
  }, [reducedMotion]);

  const canSend = draft.trim().length > 0 && !sending && status === 'ready';

  const send = useCallback(async () => {
    const content = draft.trim();
    if (!content || !userId || sending) return;
    setSending(true);
    const message = await sendDirectMessage(userId, content);
    setSending(false);
    if (!message) {
      showToast(t('messages.sendFailed'));
      return;
    }
    setDraft('');
    setMessages((previous) => [...previous, message]);
    requestAnimationFrame(scrollToEnd);
  }, [draft, scrollToEnd, sendDirectMessage, sending, t, userId]);

  const dayLabel = (isoDate: string): string => {
    const date = new Date(isoDate);
    const now = new Date();
    if (isSameDay(date, now)) return t('messages.today');
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (isSameDay(date, yesterday)) return t('messages.yesterday');
    try {
      return new Intl.DateTimeFormat(locale, {
        year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
        month: 'numeric',
        day: 'numeric',
        weekday: 'short',
      }).format(date);
    } catch {
      return `${date.getMonth() + 1}/${date.getDate()}`;
    }
  };

  const participant = conversation?.participant;
  const lastMessage = messages[messages.length - 1];
  const showReadReceipt =
    Boolean(lastMessage) &&
    lastMessage.senderId === currentUser?.id &&
    Boolean(conversation?.participantLastReadAt) &&
    Date.parse(conversation?.participantLastReadAt ?? '') >= Date.parse(lastMessage.createdAt);

  const renderMessage = ({ item, index }: { item: DirectMessage; index: number }) => {
    const own = item.senderId === currentUser?.id;
    const previous = messages[index - 1];
    const next = messages[index + 1];
    const date = new Date(item.createdAt);
    const newDay = !previous || !isSameDay(date, new Date(previous.createdAt));
    const groupedWithPrevious =
      !newDay &&
      previous.senderId === item.senderId &&
      date.getTime() - Date.parse(previous.createdAt) < 5 * 60_000;
    const groupEnd =
      !next ||
      next.senderId !== item.senderId ||
      !isSameDay(date, new Date(next.createdAt)) ||
      Date.parse(next.createdAt) - date.getTime() >= 5 * 60_000;

    return (
      <View>
        {newDay && (
          <View style={styles.daySeparator}>
            <Text style={[styles.dayLabel, { color: theme.textTertiary }]}>
              {dayLabel(item.createdAt)}
            </Text>
          </View>
        )}
        <Animated.View
          entering={
            reducedMotion ? undefined : FadeInDown.duration(Motion.duration.fast)
          }
          style={[
            styles.bubbleRow,
            own ? styles.bubbleRowOwn : styles.bubbleRowOther,
            { marginTop: groupedWithPrevious ? 2 : Spacing.md },
          ]}>
          {!own &&
            (groupEnd && participant ? (
              <Avatar
                name={participant.displayName}
                color={participant.avatarColor}
                uri={participant.avatarUrl}
                size={28}
              />
            ) : (
              <View style={styles.avatarSpacer} />
            ))}
          <View style={[styles.bubbleWrap, own ? styles.bubbleWrapOwn : styles.bubbleWrapOther]}>
            <View
              style={[
                styles.bubble,
                own
                  ? { backgroundColor: theme.accent, borderBottomRightRadius: groupEnd ? 4 : Radius.large }
                  : {
                      backgroundColor: theme.backgroundElement,
                      borderBottomLeftRadius: groupEnd ? 4 : Radius.large,
                    },
              ]}>
              <RichPostText
                content={item.content}
                selectable
                linkColor={own ? theme.inverseText : undefined}
                style={{ color: own ? theme.inverseText : theme.text }}
              />
            </View>
            {groupEnd && (
              <Text style={[styles.bubbleTime, { color: theme.textTertiary }]}>
                {formatClock(item.createdAt, locale)}
                {item.id === lastMessage?.id && showReadReceipt
                  ? ` · ${t('messages.read')}`
                  : ''}
              </Text>
            )}
          </View>
        </Animated.View>
      </View>
    );
  };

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
            {participant ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t('post.profileOf', { name: participant.displayName })}
                onPress={() => openProfile(participant.id)}
                style={({ pressed }) => [
                  styles.headerProfile,
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <Avatar
                  name={participant.displayName}
                  color={participant.avatarColor}
                  uri={participant.avatarUrl}
                  size={36}
                />
                <View style={styles.headerInfo}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.headerName, { color: theme.text }]} numberOfLines={1}>
                      {participant.displayName}
                    </Text>
                    {participant.verified && (
                      <AppIcon name="verified" size={14} color={theme.accent} />
                    )}
                  </View>
                  <Text
                    style={[styles.headerHandle, { color: theme.textSecondary }]}
                    numberOfLines={1}>
                    @{participant.handle}
                  </Text>
                </View>
              </Pressable>
            ) : (
              <Text style={[styles.headerName, { color: theme.text }]}>
                {t('messages.title')}
              </Text>
            )}
          </View>

          {status === 'loading' ? (
            <MessageThreadSkeleton label={t('common.loading')} />
          ) : status === 'missing' || !participant ? (
            <EmptyState icon="mail" message={t('messages.noResults')} />
          ) : (
            <>
              <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(item) => item.id}
                renderItem={renderMessage}
                contentContainerStyle={styles.listContent}
                onContentSizeChange={scrollToEnd}
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={
                  <View style={styles.profileCard}>
                    <Avatar
                      name={participant.displayName}
                      color={participant.avatarColor}
                      uri={participant.avatarUrl}
                      size={64}
                    />
                    <View style={styles.nameRow}>
                      <Text style={[styles.cardName, { color: theme.text }]}>
                        {participant.displayName}
                      </Text>
                      {participant.verified && (
                        <AppIcon name="verified" size={16} color={theme.accent} />
                      )}
                    </View>
                    <Text style={[styles.headerHandle, { color: theme.textSecondary }]}>
                      @{participant.handle}
                    </Text>
                    {participant.bio.length > 0 && (
                      <Text
                        style={[styles.cardBio, { color: theme.textSecondary }]}
                        numberOfLines={3}>
                        {participant.bio}
                      </Text>
                    )}
                    {messages.length === 0 && (
                      <Text style={[styles.cardHint, { color: theme.textTertiary }]}>
                        {t('messages.emptyThread', { name: participant.displayName })}
                      </Text>
                    )}
                  </View>
                }
              />
              <View style={[styles.composer, { borderTopColor: theme.border }]}>
                <View
                  style={[styles.inputBox, { backgroundColor: theme.backgroundElement }]}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={t('messages.placeholder')}
                    placeholderTextColor={theme.textTertiary}
                    accessibilityLabel={t('messages.placeholder')}
                    multiline
                    maxLength={MAX_MESSAGE_LENGTH}
                    blurOnSubmit={false}
                    onKeyPress={(event) => {
                      // Web: Enter sends, Shift+Enter inserts a newline.
                      // Native keeps Return as newline; the send button sends.
                      if (Platform.OS !== 'web') return;
                      const native = event.nativeEvent as { key?: string; shiftKey?: boolean };
                      if (native.key === 'Enter' && !native.shiftKey) {
                        event.preventDefault?.();
                        void send();
                      }
                    }}
                    style={[styles.input, { color: theme.text }]}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('messages.send')}
                  accessibilityState={{ disabled: !canSend }}
                  disabled={!canSend}
                  onPress={() => void send()}
                  style={({ pressed }) => [
                    styles.sendButton,
                    {
                      backgroundColor: canSend ? theme.accent : theme.backgroundSelected,
                      opacity: pressed ? Motion.pressedOpacity : 1,
                      transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                    },
                  ]}>
                  <AppIcon
                    name="send"
                    size={IconSize.small}
                    color={canSend ? theme.inverseText : theme.textTertiary}
                  />
                </Pressable>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: Hairline,
  },
  backButton: {
    width: TouchTarget,
    height: TouchTarget,
    marginLeft: -Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minWidth: 0,
  },
  headerInfo: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  headerName: { flexShrink: 1, ...Typography.subheadStrong },
  headerHandle: { ...Typography.footnote },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  profileCard: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.xxl,
  },
  cardName: { ...Typography.headline },
  cardBio: {
    ...Typography.subhead,
    textAlign: 'center',
    maxWidth: 320,
  },
  cardHint: {
    ...Typography.footnote,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  daySeparator: { alignItems: 'center', marginTop: Spacing.xl },
  dayLabel: { ...Typography.captionStrong },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  bubbleRowOwn: { justifyContent: 'flex-end' },
  bubbleRowOther: { justifyContent: 'flex-start' },
  avatarSpacer: { width: 28 },
  bubbleWrap: { maxWidth: '78%', gap: 2 },
  bubbleWrapOwn: { alignItems: 'flex-end' },
  bubbleWrapOther: { alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.large,
  },
  bubbleText: { ...Typography.callout },
  bubbleTime: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: Spacing.xs,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    borderTopWidth: Hairline,
  },
  inputBox: {
    flex: 1,
    borderRadius: Radius.large,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  input: {
    ...Typography.callout,
    paddingVertical: Spacing.sm,
    maxHeight: 120,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
