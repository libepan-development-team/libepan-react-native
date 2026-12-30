import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import type { VideoPost } from '@/types/sns';
import { formatCount, formatDuration, formatRelativeTime } from '@/utils/format';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { ProfileLink } from './ProfileLink';

/** Gradient placeholder thumbnail with title text and duration badge. */
export function VideoThumbnail({ video, showPlay = false }: { video: VideoPost; showPlay?: boolean }) {
  return (
    <View style={[styles.thumb, { backgroundColor: video.accentColors[0] }]}>
      <View style={[styles.thumbGlow, { backgroundColor: video.accentColors[1] }]} />
      <View style={styles.thumbGlowSmall} />
      <Text style={styles.thumbTitle} numberOfLines={3}>
        {video.title}
      </Text>
      {showPlay && (
        <View style={styles.playOverlay}>
          <View style={styles.playCircle}>
            <AppIcon name="play" size={26} color="#FFFFFF" />
          </View>
        </View>
      )}
      <View style={styles.durationBadge}>
        <Text style={styles.durationText}>{formatDuration(video.durationSec)}</Text>
      </View>
    </View>
  );
}

export function VideoCard({ video }: { video: VideoPost }) {
  const theme = useTheme();
  const { toggleVideoSave } = useFeed();
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const open = () => router.push(`/video/${video.id}`);

  const handleShare = async () => {
    setMenuOpen(false);
    try {
      await Share.share({ message: `${video.title} - Libepan` });
    } catch {
      // Ignore user cancellation
    }
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${video.title} を再生`}
        onPress={open}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <VideoThumbnail video={video} showPlay={hovered} />
      </Pressable>

      <View style={styles.metaRow}>
        <ProfileLink userId={video.authorId} name={video.author.displayName}>
          <Avatar name={video.author.displayName} color={video.author.avatarColor} size={36} />
        </ProfileLink>
        <Pressable style={styles.metaText} onPress={open}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {video.title}
          </Text>
          <Text style={[styles.sub, { color: theme.textSecondary }]} numberOfLines={1}>
            {video.author.displayName}
            {video.author.verified ? ' ✓' : ''} · {formatCount(video.stats.views)} 回視聴 ·{' '}
            {formatRelativeTime(video.createdAt)}前
          </Text>
        </Pressable>
        <View>
          <Pressable
            hitSlop={8}
            accessibilityLabel="動画メニュー"
            onPress={() => setMenuOpen((v) => !v)}
            style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.6 }]}>
            <AppIcon name="more" size={18} color={theme.textSecondary} />
          </Pressable>
          {menuOpen && (
            <View
              style={[
                styles.menu,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  void toggleVideoSave(video.id);
                }}>
                <AppIcon
                  name={video.viewerState.saved ? 'bookmarkFilled' : 'bookmark'}
                  size={16}
                  color={theme.text}
                />
                <Text style={[styles.menuText, { color: theme.text }]}>
                  {video.viewerState.saved ? '保存を解除' : '後で見るに保存'}
                </Text>
              </Pressable>
              <Pressable style={styles.menuItem} onPress={() => void handleShare()}>
                <AppIcon name="share" size={16} color={theme.text} />
                <Text style={[styles.menuText, { color: theme.text }]}>共有</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    paddingHorizontal: 8,
    paddingBottom: 22,
  },
  thumb: {
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 12,
  },
  thumbGlow: {
    position: 'absolute',
    right: -50,
    top: -60,
    width: 190,
    height: 190,
    borderRadius: 95,
    opacity: 0.55,
  },
  thumbGlowSmall: {
    position: 'absolute',
    left: -30,
    bottom: -50,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  thumbTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
    maxWidth: '92%',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  playCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  durationBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    paddingHorizontal: 2,
  },
  metaText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  sub: {
    fontSize: 13,
    lineHeight: 18,
  },
  moreBtn: {
    padding: 2,
  },
  menu: {
    position: 'absolute',
    right: 0,
    top: 26,
    zIndex: 10,
    minWidth: 180,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingVertical: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuText: {
    fontSize: 14,
  },
});
