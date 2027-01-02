import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { AppRefreshControl } from '@/components/sns/AppRefreshControl';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { FollowButton } from '@/components/sns/FollowButton';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { openProfile } from '@/components/sns/ProfileLink';
import { NotificationSkeleton } from '@/components/sns/Skeleton';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { NotificationType } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';
import { groupNotifications, type NotificationGroup } from '@/utils/notifications';

type NotificationFilter = 'all' | 'mentions';

const NOTIFICATION_KEYS: Record<NotificationType, TranslationKey> = {
  like: 'notifications.like',
  repost: 'notifications.repost',
  reply: 'notifications.reply',
  follow: 'notifications.follow',
  mention: 'notifications.mention',
};

/** Pair/group wording for the types that collapse into one row. */
const GROUP_KEYS: Partial<
  Record<NotificationType, { pair: TranslationKey; group: TranslationKey }>
> = {
  like: { pair: 'notifications.likePair', group: 'notifications.likeGroup' },
  repost: { pair: 'notifications.repostPair', group: 'notifications.repostGroup' },
  follow: { pair: 'notifications.followPair', group: 'notifications.followGroup' },
};

/** Overlapping avatars shown for a group before the "+N" chip. */
const MAX_STACK_AVATARS = 4;

export default function NotificationsScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const {
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    isLoading,
    isRefreshing,
    refresh,
  } = useFeed();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());
  const reducedMotion = useReducedMotion();
  // Captured once on mount so relative times stay stable across re-renders
  // (and render stays pure for the React Compiler lint rules).
  const [nowMs] = useState(() => Date.now());

  const groups = useMemo(() => {
    const filtered =
      filter === 'mentions'
        ? notifications.filter((n) => n.type === 'mention' || n.type === 'reply')
        : notifications;
    return groupNotifications(filtered);
  }, [filter, notifications]);

  const toggleExpanded = (id: string) =>
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  const iconForType = (
    type: NotificationType
  ): { name: AppIconName; color: string; soft: string } => {
    switch (type) {
      case 'like':
        return { name: 'likeFilled', color: theme.like, soft: theme.likeSoft };
      case 'repost':
        return { name: 'repost', color: theme.repost, soft: theme.repostSoft };
      case 'follow':
        return { name: 'personFilled', color: theme.accent, soft: theme.accentSoft };
      case 'mention':
        return { name: 'mention', color: theme.accent, soft: theme.accentSoft };
      case 'reply':
        return { name: 'reply', color: theme.accent, soft: theme.accentSoft };
    }
  };

  const messageFor = (group: NotificationGroup): string => {
    const [first, second] = group.actors;
    const keys = GROUP_KEYS[group.type];
    if (keys && second) {
      const others = group.actors.length - 2;
      return others > 0
        ? t(keys.group, { name: first.displayName, name2: second.displayName, count: others })
        : t(keys.pair, { name: first.displayName, name2: second.displayName });
    }
    return t(NOTIFICATION_KEYS[group.type], { name: first.displayName });
  };

  const renderItem = ({ item: group }: { item: NotificationGroup }) => {
    const badge = iconForType(group.type);
    const message = messageFor(group);
    const isGroup = group.actors.length > 1;
    const expanded = expandedIds.has(group.id);
    const rowBackground = group.read ? theme.background : theme.accentSoft;
    // A follow group has no single destination, so tapping it expands
    // the actor list; everything else opens its post or profile.
    const opensList = group.type === 'follow' && isGroup;

    return (
      <View style={{ backgroundColor: rowBackground }}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole={opensList ? 'button' : 'link'}
            accessibilityLabel={opensList ? t('notifications.showPeople') : message}
            accessibilityState={opensList ? { expanded } : undefined}
            onPress={() => {
              if (opensList) {
                toggleExpanded(group.id);
              } else if (group.type === 'follow') {
                openProfile(group.actors[0].id);
              } else if (group.post) {
                router.push(`/post/${group.post.id}`);
              }
            }}
            style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}>
            <View style={[styles.iconCol, { backgroundColor: badge.soft }]}>
              <AppIcon name={badge.name} size={IconSize.small} color={badge.color} />
            </View>
            <View style={styles.bodyCol}>
              <View style={styles.actorHeader}>
                {isGroup ? (
                  <View style={styles.avatarStack}>
                    {group.actors.slice(0, MAX_STACK_AVATARS).map((actor, index) => (
                      <View
                        key={actor.id}
                        style={[
                          index > 0 && styles.stackedAvatar,
                          { zIndex: MAX_STACK_AVATARS - index },
                        ]}>
                        <Avatar
                          name={actor.displayName}
                          color={actor.avatarColor}
                          uri={actor.avatarUrl}
                          size={32}
                          borderColor={rowBackground}
                          borderWidth={2}
                        />
                      </View>
                    ))}
                    {group.actors.length > MAX_STACK_AVATARS && (
                      <View
                        style={[
                          styles.moreChip,
                          styles.stackedAvatar,
                          { backgroundColor: theme.backgroundElement, borderColor: rowBackground },
                        ]}>
                        <Text style={[styles.moreChipText, { color: theme.textSecondary }]}>
                          +{group.actors.length - MAX_STACK_AVATARS}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <Avatar
                    name={group.actors[0].displayName}
                    color={group.actors[0].avatarColor}
                    uri={group.actors[0].avatarUrl}
                    size={36}
                  />
                )}
                <Text style={[styles.time, { color: theme.textSecondary }]}>
                  {formatRelativeTime(group.createdAt, nowMs, locale)}
                </Text>
              </View>
              <Text style={[styles.message, { color: theme.text }]}>
                {message.startsWith(group.actors[0].displayName) ? (
                  <>
                    <Text style={styles.actorName}>{group.actors[0].displayName}</Text>
                    {message.slice(group.actors[0].displayName.length)}
                  </>
                ) : (
                  message
                )}
              </Text>
              {group.post && (
                <Text style={[styles.snippet, { color: theme.textSecondary }]} numberOfLines={2}>
                  {group.post.content}
                </Text>
              )}
            </View>
          </Pressable>
          {!group.read && <View style={[styles.unreadDot, { backgroundColor: theme.accent }]} />}
          {isGroup && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('notifications.showPeople')}
              accessibilityState={{ expanded }}
              hitSlop={4}
              onPress={() => toggleExpanded(group.id)}
              style={({ pressed }) => [styles.expandButton, pressed && styles.pressed]}>
              <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
                <AppIcon name="chevronRight" size={IconSize.small} color={theme.textSecondary} />
              </View>
            </Pressable>
          )}
        </View>

        {isGroup && expanded && (
          <Animated.View
            entering={reducedMotion ? undefined : FadeIn.duration(Motion.duration.standard)}
            style={styles.actorList}>
            {group.actors.map((actor) => (
              <View key={actor.id} style={styles.actorRow}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={t('post.profileOf', { name: actor.displayName })}
                  onPress={() => openProfile(actor.id)}
                  style={({ pressed }) => [styles.actorLink, pressed && styles.pressed]}>
                  <Avatar
                    name={actor.displayName}
                    color={actor.avatarColor}
                    uri={actor.avatarUrl}
                    size={32}
                  />
                  <View style={styles.actorInfo}>
                    <Text
                      style={[styles.actorRowName, { color: theme.text }]}
                      numberOfLines={1}>
                      {actor.displayName}
                    </Text>
                    <Text
                      style={[styles.actorHandle, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      @{actor.handle}
                    </Text>
                  </View>
                </Pressable>
                <FollowButton userId={actor.id} />
              </View>
            ))}
          </Animated.View>
        )}

        {/* Separator indented past the type badge, aligned with the body. */}
        <View style={[styles.separator, { backgroundColor: theme.border }]} />
      </View>
    );
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.titleRow}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: Spacing.md,
                flexShrink: 1,
                minWidth: 0,
              }}>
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
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {t('notifications.title')}
              </Text>
            </View>
            {unreadNotificationsCount > 0 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => void markAllNotificationsRead()}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.markAllButton,
                  { backgroundColor: theme.accentSoft },
                  pressed && {
                    opacity: Motion.pressedOpacity,
                    transform: [{ scale: Motion.pressedScale }],
                  },
                ]}>
                <Text style={[styles.markAllText, { color: theme.accent }]} numberOfLines={1}>
                  {t('notifications.markAllRead')}
                </Text>
              </Pressable>
            )}
          </View>
          <NativeSegmentedTabs
            items={[
              { id: 'all', label: t('common.all') },
              { id: 'mentions', label: t('notifications.mentionsReplies') },
            ]}
            selectedId={filter}
            onSelect={setFilter}
          />
        </View>

        {isLoading && groups.length === 0 ? (
          <NotificationSkeleton label={t('common.loading')} />
        ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          refreshControl={
            <AppRefreshControl refreshing={isRefreshing} onRefresh={refresh} />
          }
          ListEmptyComponent={
            <EmptyState icon="notifications" message={t('notifications.empty')} />
          }
        />
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    borderBottomWidth: Hairline,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  title: {
    flexShrink: 1,
    ...Typography.headline,
  },
  backButton: {
    width: TouchTarget,
    height: TouchTarget,
    marginLeft: -Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markAllButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  markAllText: {
    ...Typography.subheadStrong,
  },
  row: {
    flexDirection: 'row',
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    alignItems: 'flex-start',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'flex-start',
    minWidth: 0,
  },
  pressed: {
    opacity: Motion.pressedOpacity,
  },
  separator: {
    position: 'absolute',
    left: Spacing.lg + 36 + Spacing.md,
    right: 0,
    bottom: 0,
    height: Hairline,
  },
  iconCol: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyCol: {
    flex: 1,
    gap: Spacing.sm,
    minWidth: 0,
  },
  actorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackedAvatar: {
    marginLeft: -10,
  },
  moreChip: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreChipText: {
    ...Typography.captionStrong,
  },
  time: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  message: {
    ...Typography.callout,
  },
  actorName: {
    fontWeight: '600',
  },
  snippet: {
    ...Typography.footnote,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
    marginTop: Spacing.lg + Spacing.md,
  },
  expandButton: {
    width: TouchTarget,
    height: TouchTarget,
    marginTop: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actorList: {
    paddingLeft: Spacing.lg + 36 + Spacing.md,
    paddingRight: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
  },
  actorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  actorLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minWidth: 0,
    paddingVertical: Spacing.xs,
  },
  actorInfo: {
    flex: 1,
    minWidth: 0,
  },
  actorRowName: {
    ...Typography.subheadStrong,
  },
  actorHandle: {
    ...Typography.footnote,
  },
});
