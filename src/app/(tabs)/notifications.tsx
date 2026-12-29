import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import type { NotificationItem, NotificationType } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

type NotificationFilter = 'all' | 'mentions';

const NOTIFICATION_COPY: Record<NotificationType, string> = {
  like: 'さんがあなたの投稿にいいねしました',
  repost: 'さんがあなたの投稿をリポストしました',
  reply: 'さんがあなたの投稿に返信しました',
  follow: 'さんがあなたをフォローしました',
  mention: 'さんが投稿であなたをメンションしました',
};

export default function NotificationsScreen() {
  const theme = useTheme();
  const { notifications, unreadNotificationsCount, markAllNotificationsRead } = useFeed();
  const [filter, setFilter] = useState<NotificationFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'mentions') {
      return notifications.filter((n) => n.type === 'mention' || n.type === 'reply');
    }
    return notifications;
  }, [filter, notifications]);

  const iconForType = (type: NotificationType): { name: AppIconName; color: string } => {
    switch (type) {
      case 'like':
        return { name: 'likeFilled', color: theme.like };
      case 'repost':
        return { name: 'repost', color: theme.repost };
      case 'follow':
        return { name: 'personFilled', color: theme.accent };
      case 'mention':
        return { name: 'mention', color: theme.accent };
      case 'reply':
        return { name: 'reply', color: theme.accent };
    }
  };

  const renderItem = ({ item }: { item: NotificationItem }) => {
    const badge = iconForType(item.type);
    return (
      <Pressable
        onPress={() => {
          if (item.post) {
            router.push(`/post/${item.post.id}`);
          }
        }}
        style={({ pressed }) => [
          styles.row,
          {
            borderBottomColor: theme.border,
            backgroundColor: pressed
              ? theme.backgroundSelected
              : item.read
                ? theme.background
                : theme.accentSoft,
          },
        ]}>
        <View style={styles.iconCol}>
          <AppIcon name={badge.name} size={20} color={badge.color} />
        </View>
        <View style={styles.bodyCol}>
          <View style={styles.actorHeader}>
            <Avatar name={item.actor.displayName} color={item.actor.avatarColor} size={32} />
            <Text style={[styles.time, { color: theme.textSecondary }]}>
              {formatRelativeTime(item.createdAt)}
            </Text>
          </View>
          <Text style={[styles.message, { color: theme.text }]}>
            <Text style={styles.actorName}>{item.actor.displayName}</Text>
            {NOTIFICATION_COPY[item.type]}
          </Text>
          {item.post && (
            <Text style={[styles.snippet, { color: theme.textSecondary }]} numberOfLines={2}>
              {item.post.content}
            </Text>
          )}
        </View>
        {!item.read && <View style={[styles.unreadDot, { backgroundColor: theme.accent }]} />}
      </Pressable>
    );
  };

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.titleRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SidebarTrigger />
              <Text style={[styles.title, { color: theme.text }]}>通知</Text>
            </View>
            {unreadNotificationsCount > 0 && (
              <Pressable onPress={() => void markAllNotificationsRead()} hitSlop={8}>
                <Text style={[styles.markAllText, { color: theme.accent }]}>すべて既読</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.tabRow}>
            {(
              [
                { id: 'all', label: 'すべて' },
                { id: 'mentions', label: 'メンション・返信' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setFilter(tab.id)}
                  style={styles.tabBtn}>
                  <View style={styles.tabLabelWrap}>
                    <Text
                      style={[
                        styles.tabLabel,
                        {
                          color: active ? theme.text : theme.textSecondary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}>
                      {tab.label}
                    </Text>
                    {active && (
                      <View style={[styles.tabIndicator, { backgroundColor: theme.accent }]} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                まだ通知はありません。
              </Text>
            </View>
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  markAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 8,
  },
  tabLabelWrap: {
    alignItems: 'center',
    paddingBottom: 11,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 14,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: '100%',
    minWidth: 56,
    borderRadius: 2,
  },
  row: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  iconCol: {
    width: 32,
    alignItems: 'flex-end',
    paddingTop: 4,
  },
  bodyCol: {
    flex: 1,
    gap: 6,
  },
  actorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  time: {
    fontSize: 12,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  actorName: {
    fontWeight: '700',
  },
  snippet: {
    fontSize: 13,
    lineHeight: 19,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 10,
  },
  emptyWrap: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
