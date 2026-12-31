import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { VideoPost } from '@/types/sns';
import { formatCount, formatDuration, formatRelativeTime } from '@/utils/format';

import { AnchoredMenuButton } from './AnchoredMenu';
import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { ProfileLink } from './ProfileLink';

/** Gradient placeholder thumbnail with title text and duration badge. */
export function VideoThumbnail({
  video,
  showPlay = false,
}: {
  video: VideoPost;
  showPlay?: boolean;
}) {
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
            <AppIcon name="play" size={IconSize.large} color="#FFFFFF" />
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
  const { locale, t } = useTranslation();
  const { toggleVideoSave } = useFeed();
  const [hovered, setHovered] = useState(false);

  const open = () => router.push(`/video/${video.id}`);

  const handleShare = async () => {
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
        accessibilityLabel={t('video.playVideo', { title: video.title })}
        onPress={open}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => pressed && styles.thumbPressed}>
        <VideoThumbnail video={video} showPlay={hovered} />
      </Pressable>

      <View style={styles.metaRow}>
        <ProfileLink userId={video.authorId} name={video.author.displayName}>
          <Avatar
            name={video.author.displayName}
            color={video.author.avatarColor}
            uri={video.author.avatarUrl}
            size={36}
          />
        </ProfileLink>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('video.playVideo', { title: video.title })}
          onPress={open}
          style={({ pressed }) => [styles.metaText, pressed && { opacity: Motion.pressedOpacity }]}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {video.title}
          </Text>
          <Text style={[styles.sub, { color: theme.textSecondary }]} numberOfLines={1}>
            {video.author.displayName}
            {video.author.verified ? ' ✓' : ''} ·{' '}
            {t('video.viewsAndAge', {
              views: formatCount(video.stats.views, locale),
              age: formatRelativeTime(video.createdAt, undefined, locale),
            })}
          </Text>
        </Pressable>
        <AnchoredMenuButton
          accessibilityLabel={t('video.menu')}
          align="right"
          placement="below"
          items={[
            {
              id: 'save',
              title: video.viewerState.saved ? t('video.removeFromSaved') : t('video.saveForLater'),
              icon: video.viewerState.saved ? 'bookmarkFilled' : 'bookmark',
              onPress: () => void toggleVideoSave(video.id),
            },
            {
              id: 'share',
              title: t('common.share'),
              icon: 'share',
              onPress: () => void handleShare(),
            },
          ]}>
          <View style={styles.moreBtn}>
            <AppIcon name="more" size={IconSize.small} color={theme.textSecondary} />
          </View>
        </AnchoredMenuButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xl,
  },
  thumb: {
    aspectRatio: 16 / 9,
    borderRadius: Radius.medium,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: Spacing.md,
  },
  thumbPressed: {
    // Large surface: subtle scale/opacity instead of the button fade.
    opacity: 0.94,
    transform: [{ scale: 0.995 }],
  },
  thumbGlow: {
    position: 'absolute',
    right: -50,
    top: -60,
    width: 190,
    height: 190,
    borderRadius: Radius.pill,
    opacity: 0.55,
  },
  thumbGlowSmall: {
    position: 'absolute',
    left: -30,
    bottom: -50,
    width: 120,
    height: 120,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  thumbTitle: {
    color: '#FFFFFF',
    ...Typography.headline,
    fontWeight: '700',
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
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    // Optical centering of the play triangle.
    paddingLeft: 3,
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: Radius.xsmall,
    paddingHorizontal: 6,
    paddingVertical: Spacing.xxs,
  },
  durationText: {
    color: '#FFFFFF',
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.xxs,
  },
  metaText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  title: {
    ...Typography.callout,
    fontWeight: '600',
  },
  sub: {
    ...Typography.footnote,
  },
  moreBtn: {
    // 44pt tap target; negative margins keep the meta row compact and
    // the icon optically aligned with the thumbnail's right edge.
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -Spacing.sm,
    marginRight: -Spacing.md,
  },
});
