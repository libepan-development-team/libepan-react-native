import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { FollowButton } from '@/components/sns/FollowButton';
import { ProfileLink } from '@/components/sns/ProfileLink';
import { VideoCard } from '@/components/sns/VideoCard';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { formatCount, formatRelativeTime } from '@/utils/format';

export default function VideoDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { videos, getVideoById, toggleVideoLike, toggleVideoSave, currentUser } = useFeed();
  const [descExpanded, setDescExpanded] = useState(false);

  const video = id ? getVideoById(id) : null;

  const player = useVideoPlayer(video?.videoUrl ?? null, (instance) => {
    instance.loop = false;
    instance.play();
  });

  const related = useMemo(
    () =>
      videos
        .filter((v) => v.id !== video?.id)
        .sort((a, b) => {
          const sameCategory =
            Number(b.category === video?.category) - Number(a.category === video?.category);
          return sameCategory !== 0 ? sameCategory : b.stats.views - a.stats.views;
        })
        .slice(0, 6),
    [video, videos]
  );

  if (!video) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="戻る">
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: theme.text }]}>動画</Text>
          </View>
          <View style={styles.notFoundWrap}>
            <Text style={{ color: theme.textSecondary }}>動画が見つかりませんでした。</Text>
          </View>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  const isOwn = currentUser?.id === video.authorId;

  const actionButton = (
    icon: AppIconName,
    label: string,
    active: boolean,
    onPress: () => void
  ) => (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionPill,
        {
          backgroundColor: active ? theme.accentSoft : theme.backgroundElement,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <AppIcon name={icon} size={18} color={active ? theme.accent : theme.text} />
      <Text style={[styles.actionText, { color: active ? theme.accent : theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="戻る">
            <AppIcon name="back" size={22} color={theme.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.text }]}>動画</Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <VideoView
            style={styles.player}
            player={player}
            contentFit="contain"
            fullscreenOptions={{ enable: true }}
            allowsPictureInPicture
          />

          <View style={styles.body}>
            <Text style={[styles.title, { color: theme.text }]}>{video.title}</Text>
            <Text style={[styles.meta, { color: theme.textSecondary }]}>
              {formatCount(video.stats.views)} 回視聴 · {formatRelativeTime(video.createdAt)}前 ·{' '}
              {video.category}
            </Text>

            <View style={styles.channelRow}>
              <ProfileLink userId={video.authorId} name={video.author.displayName}>
                <Avatar
                  name={video.author.displayName}
                  color={video.author.avatarColor}
                  size={40}
                />
              </ProfileLink>
              <View style={styles.channelText}>
                <Text style={[styles.channelName, { color: theme.text }]} numberOfLines={1}>
                  {video.author.displayName}
                  {video.author.verified ? ' ✓' : ''}
                </Text>
                <Text style={[styles.channelSub, { color: theme.textSecondary }]}>
                  チャンネル登録者 {formatCount(video.author.followersCount)}人
                </Text>
              </View>
              {!isOwn && <FollowButton userId={video.authorId} />}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.actionRow}>
              {actionButton(
                video.viewerState.liked ? 'likeFilled' : 'like',
                formatCount(video.stats.likes),
                video.viewerState.liked,
                () => void toggleVideoLike(video.id)
              )}
              {actionButton('share', '共有', false, () => {
                void Share.share({ message: `${video.title} - Libepan` }).catch(() => undefined);
              })}
              {actionButton(
                video.viewerState.saved ? 'bookmarkFilled' : 'bookmark',
                video.viewerState.saved ? '保存済み' : '保存',
                video.viewerState.saved,
                () => void toggleVideoSave(video.id)
              )}
              {actionButton('reply', `${formatCount(video.stats.comments)} コメント`, false, () => {})}
            </ScrollView>

            <Pressable
              onPress={() => setDescExpanded((v) => !v)}
              style={[styles.descBox, { backgroundColor: theme.backgroundElement }]}>
              <Text
                style={[styles.descText, { color: theme.text }]}
                numberOfLines={descExpanded ? undefined : 2}>
                {video.description}
              </Text>
              <Text style={[styles.descToggle, { color: theme.textSecondary }]}>
                {descExpanded ? '閉じる' : '…もっと見る'}
              </Text>
            </Pressable>

            <View style={[styles.commentsBox, { borderColor: theme.border }]}>
              <Text style={[styles.commentsTitle, { color: theme.text }]}>
                コメント {formatCount(video.stats.comments)}件
              </Text>
              <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
                コメント機能は準備中です。
              </Text>
            </View>

            <Text style={[styles.relatedTitle, { color: theme.text }]}>関連動画</Text>
          </View>

          <View style={styles.relatedList}>
            {related.map((item) => (
              <VideoCard key={item.id} video={item} />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  notFoundWrap: { padding: 32, alignItems: 'center' },
  content: { paddingBottom: 60 },
  player: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000000',
  },
  body: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  title: { fontSize: 19, fontWeight: '800', lineHeight: 26 },
  meta: { fontSize: 13 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  channelText: { flex: 1, gap: 1 },
  channelName: { fontSize: 15, fontWeight: '700' },
  channelSub: { fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  actionText: { fontSize: 13, fontWeight: '600' },
  descBox: { borderRadius: 12, padding: 12, gap: 4 },
  descText: { fontSize: 14, lineHeight: 20 },
  descToggle: { fontSize: 13, fontWeight: '600' },
  commentsBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  commentsTitle: { fontSize: 15, fontWeight: '700' },
  relatedTitle: { fontSize: 16, fontWeight: '800', paddingTop: 8 },
  relatedList: { paddingHorizontal: 8, paddingTop: 4 },
});
