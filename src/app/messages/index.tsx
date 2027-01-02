import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { AppRefreshControl } from '@/components/sns/AppRefreshControl';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { UserListSkeleton } from '@/components/sns/Skeleton';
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
import { useTranslation } from '@/i18n';
import type { Conversation, UserProfile } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';
import { isModerated } from '@/utils/moderation';
import { resolveProfileMode } from '@/utils/profileMode';

/**
 * Direct-message inbox: conversation rows newest first with unread
 * badges, a search field over names/handles/message text, and a
 * recipient picker for starting a new conversation.
 */
export default function MessagesScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const {
    conversations,
    currentUser,
    knownUsers,
    ownProfiles,
    blockedUserIds,
    isLoading,
    isRefreshing,
    refresh,
  } = useFeed();
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const reducedMotion = useReducedMotion();
  const [nowMs] = useState(() => Date.now());

  const normalizedQuery = query.trim().toLowerCase();

  const visibleConversations = useMemo(() => {
    if (!normalizedQuery) return conversations;
    return conversations.filter((conversation) =>
      `${conversation.participant.displayName} ${conversation.participant.handle} ${
        conversation.lastMessage?.content ?? ''
      }`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [conversations, normalizedQuery]);

  const candidates = useMemo(() => {
    const ownIds = new Set(ownProfiles.map((profile) => profile.id));
    const seen = new Set<string>();
    return knownUsers.filter((user) => {
      if (seen.has(user.id)) return false;
      seen.add(user.id);
      if (user.id === currentUser?.id || ownIds.has(user.id)) return false;
      if (blockedUserIds.has(user.id) || isModerated(user)) return false;
      if (!normalizedQuery) return true;
      return `${user.displayName} ${user.handle}`.toLowerCase().includes(normalizedQuery);
    });
  }, [blockedUserIds, currentUser?.id, knownUsers, normalizedQuery, ownProfiles]);

  const openThread = (userId: string) => router.push(`/messages/${userId}`);

  const renderConversation = ({ item, index }: { item: Conversation; index: number }) => {
    const { participant, lastMessage, unreadCount } = item;
    const unread = unreadCount > 0;
    const preview = lastMessage
      ? `${lastMessage.senderId === currentUser?.id ? t('messages.youPrefix') : ''}${
          lastMessage.content
        }`
      : '';
    return (
      <Animated.View
        entering={
          reducedMotion
            ? undefined
            : FadeInDown.duration(Motion.duration.standard).delay(Math.min(index, 8) * 30)
        }>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${participant.displayName}${
            unread ? `, ${t('messages.unread', { count: unreadCount })}` : ''
          }`}
          onPress={() => openThread(participant.id)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: unread ? theme.accentSoft : theme.background },
            pressed && styles.pressed,
          ]}>
          <Avatar
            name={participant.displayName}
            color={participant.avatarColor}
            uri={participant.avatarUrl}
            size={48}
          />
          <View style={styles.rowBody}>
            <View style={styles.rowHeader}>
              <View style={styles.nameRow}>
                <Text
                  style={[styles.name, { color: theme.text }]}
                  numberOfLines={1}>
                  {participant.displayName}
                </Text>
                {participant.verified && (
                  <AppIcon name="verified" size={14} color={theme.accent} />
                )}
                {resolveProfileMode(participant) === 'private' && (
                  <AppIcon name="lock" size={14} color={theme.textSecondary} />
                )}
              </View>
              <Text style={[styles.time, { color: theme.textTertiary }]}>
                {formatRelativeTime(item.updatedAt, nowMs, locale)}
              </Text>
            </View>
            <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
              @{participant.handle}
            </Text>
            <View style={styles.previewRow}>
              <Text
                style={[
                  styles.preview,
                  unread ? styles.previewUnread : null,
                  { color: unread ? theme.text : theme.textSecondary },
                ]}
                numberOfLines={1}>
                {preview}
              </Text>
              {unread && (
                <View style={[styles.unreadBadge, { backgroundColor: theme.accent }]}>
                  <Text style={[styles.unreadBadgeText, { color: theme.inverseText }]}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View style={[styles.separator, { backgroundColor: theme.border }]} />
        </Pressable>
      </Animated.View>
    );
  };

  const renderCandidate = ({ item: user }: { item: UserProfile }) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('messages.messageUser', { name: user.displayName })}
      onPress={() => openThread(user.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar name={user.displayName} color={user.avatarColor} uri={user.avatarUrl} size={48} />
      <View style={styles.rowBody}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {user.displayName}
          </Text>
          {user.verified && <AppIcon name="verified" size={14} color={theme.accent} />}
        </View>
        <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
          @{user.handle}
        </Text>
        {user.bio.length > 0 && (
          <Text style={[styles.preview, { color: theme.textSecondary }]} numberOfLines={1}>
            {user.bio}
          </Text>
        )}
      </View>
      <View style={[styles.separator, { backgroundColor: theme.border }]} />
    </Pressable>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>
              <Pressable
                onPress={() => (picking ? setPicking(false) : router.back())}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && { opacity: Motion.pressedOpacity },
                ]}>
                <AppIcon name="back" size={IconSize.medium} color={theme.text} />
              </Pressable>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {picking ? t('messages.chooseRecipient') : t('messages.title')}
              </Text>
            </View>
            {!picking && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('messages.newMessage')}
                onPress={() => {
                  setQuery('');
                  setPicking(true);
                }}
                style={({ pressed }) => [
                  styles.newButton,
                  { backgroundColor: theme.accentSoft },
                  pressed && {
                    opacity: Motion.pressedOpacity,
                    transform: [{ scale: Motion.pressedScale }],
                  },
                ]}>
                <AppIcon name="editNote" size={IconSize.small} color={theme.accent} />
              </Pressable>
            )}
          </View>
          <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement }]}>
            <AppIcon name="search" size={IconSize.small} color={theme.textTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={picking ? t('messages.searchPeople') : t('messages.searchPlaceholder')}
              placeholderTextColor={theme.textTertiary}
              accessibilityLabel={
                picking ? t('messages.searchPeople') : t('messages.searchPlaceholder')
              }
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                hitSlop={8}
                onPress={() => setQuery('')}>
                <AppIcon name="close" size={IconSize.small} color={theme.textTertiary} />
              </Pressable>
            )}
          </View>
        </View>

        {picking ? (
          <FlatList
            data={candidates}
            keyExtractor={(item) => item.id}
            renderItem={renderCandidate}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <EmptyState icon="person" message={t('messages.noResults')} />
            }
          />
        ) : isLoading && !normalizedQuery && visibleConversations.length === 0 ? (
          <UserListSkeleton label={t('common.loading')} />
        ) : (
          <FlatList
            data={visibleConversations}
            keyExtractor={(item) => item.id}
            renderItem={renderConversation}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <AppRefreshControl refreshing={isRefreshing} onRefresh={refresh} />
            }
            ListEmptyComponent={
              normalizedQuery ? (
                <EmptyState icon="search" message={t('messages.noResults')} />
              ) : (
                <EmptyState
                  icon="mail"
                  title={t('messages.empty')}
                  message={t('messages.emptyBody')}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPicking(true)}
                    style={({ pressed }) => [
                      styles.emptyCta,
                      { backgroundColor: theme.accent },
                      pressed && { opacity: Motion.pressedOpacity },
                    ]}>
                    <Text style={[styles.emptyCtaText, { color: theme.inverseText }]}>
                      {t('messages.newMessage')}
                    </Text>
                  </Pressable>
                </EmptyState>
              )
            }
          />
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { borderBottomWidth: Hairline, paddingBottom: Spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flexShrink: 1,
    minWidth: 0,
  },
  title: { flexShrink: 1, ...Typography.headline },
  backButton: {
    width: TouchTarget,
    height: TouchTarget,
    marginLeft: -Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    paddingHorizontal: Spacing.md,
    minHeight: 40,
    borderRadius: Radius.pill,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.sm,
    ...Typography.callout,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  pressed: { opacity: Motion.pressedOpacity },
  rowBody: { flex: 1, minWidth: 0, gap: 1 },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 1,
    minWidth: 0,
  },
  name: { flexShrink: 1, ...Typography.subheadStrong },
  handle: { ...Typography.footnote },
  time: { ...Typography.caption, fontVariant: ['tabular-nums'] },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
  },
  preview: { flex: 1, minWidth: 0, ...Typography.subhead },
  previewUnread: { fontWeight: '600' },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: { ...Typography.captionStrong, fontVariant: ['tabular-nums'] },
  separator: {
    position: 'absolute',
    left: Spacing.lg + 48 + Spacing.md,
    right: 0,
    bottom: 0,
    height: Hairline,
  },
  emptyCta: {
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: { ...Typography.subheadStrong },
});
