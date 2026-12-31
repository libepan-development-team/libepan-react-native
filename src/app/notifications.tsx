import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { openProfile } from '@/components/sns/ProfileLink';
import { EmptyState } from '@/components/sns/EmptyState';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { NotificationItem, NotificationType } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

type NotificationFilter = 'all' | 'mentions';

const NOTIFICATION_KEYS: Record<NotificationType, TranslationKey> = {
  like: 'notifications.like',
  repost: 'notifications.repost',
  reply: 'notifications.reply',
  follow: 'notifications.follow',
  mention: 'notifications.mention',
};

export default function NotificationsScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { notifications, unreadNotificationsCount, markAllNotificationsRead } = useFeed();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  // Captured once on mount so relative times stay stable across re-renders
  // (and render stays pure for the React Compiler lint rules).
  const [nowMs] = useState(() => Date.now());

  const filtered = useMemo(() => {
    if (filter === 'mentions') {
      return notifications.filter((n) => n.type === 'mention' || n.type === 'reply');
    }
    return notifications;
  }, [filter, notifications]);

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

  const renderItem = ({ item }: { item: NotificationItem }) => {
    const badge = iconForType(item.type);
    const message = t(NOTIFICATION_KEYS[item.type], { name: item.actor.displayName });
    return (
      <Pressable
        accessibilityRole={item.type === 'follow' || item.post ? 'link' : undefined}
        accessibilityLabel={
          item.type === 'follow'
            ? t('post.profileOf', { name: item.actor.displayName })
            : undefined
        }
        onPress={() => {
          if (item.type === 'follow') {
            openProfile(item.actor.id);
          } else if (item.post) {
            router.push(`/post/${item.post.id}`);
          }
        }}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed
              ? theme.backgroundSelected
              : item.read
                ? theme.background
                : theme.accentSoft,
          },
        ]}>
        <View style={[styles.iconCol, { backgroundColor: badge.soft }]}>
          <AppIcon name={badge.name} size={IconSize.small} color={badge.color} />
        </View>
        <View style={styles.bodyCol}>
          <View style={styles.actorHeader}>
            <Avatar name={item.actor.displayName} color={item.actor.avatarColor} uri={item.actor.avatarUrl} size={36} />
            <Text style={[styles.time, { color: theme.textSecondary }]}>
              {formatRelativeTime(item.createdAt, nowMs, locale)}
            </Text>
          </View>
          <Text style={[styles.message, { color: theme.text }]}>
            {message.startsWith(item.actor.displayName) ? (
              <>
                <Text style={styles.actorName}>{item.actor.displayName}</Text>
                {message.slice(item.actor.displayName.length)}
              </>
            ) : (
              message
            )}
          </Text>
          {item.post && (
            <Text style={[styles.snippet, { color: theme.textSecondary }]} numberOfLines={2}>
              {item.post.content}
            </Text>
          )}
        </View>
        {!item.read && <View style={[styles.unreadDot, { backgroundColor: theme.accent }]} />}
        {/* Separator indented past the type badge, aligned with the body. */}
        <View style={[styles.separator, { backgroundColor: theme.border }]} />
      </Pressable>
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

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListEmptyComponent={
            <EmptyState icon="notifications" message={t('notifications.empty')} />
          }
        />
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'flex-start',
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
  },
  actorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    marginTop: Spacing.md,
  },
});
