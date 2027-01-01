import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTranslation } from '@/i18n';
import type { Post, PostMedia } from '@/types/sns';

import { AppIcon } from './AppIcon';

export interface ProfileMediaItem {
  /** Stable key: one cell per attached media item, like X/Instagram grids. */
  key: string;
  postId: string;
  media: PostMedia;
  /** True when the post carries more than one media item (layers badge). */
  isMulti: boolean;
}

/** Flatten a profile's posts (newest first) into one cell per media item. */
export function flattenProfileMedia(posts: readonly Post[]): ProfileMediaItem[] {
  const items: ProfileMediaItem[] = [];
  for (const post of posts) {
    for (const media of post.media) {
      items.push({
        key: `${post.id}:${media.id}`,
        postId: post.id,
        media,
        isMulti: post.media.length > 1,
      });
    }
  }
  return items;
}

/**
 * One square cell of the profile media grid. Tapping opens the post.
 * Media without a URL falls back to the same accent placeholder the
 * post card uses, so mock posts still read as a colorful grid.
 */
export function ProfileMediaCell({ item, index }: { item: ProfileMediaItem; index: number }) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const { media } = item;

  return (
    <Animated.View
      style={styles.cellWrap}
      entering={
        reducedMotion
          ? undefined
          : FadeIn.duration(Motion.duration.standard).delay(Math.min(index, 11) * 30)
      }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={media.altText || media.caption || t('post.openDetail')}
        onPress={() => router.push(`/post/${item.postId}`)}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.cell,
          { backgroundColor: media.accentColors[0] },
          (pressed || hovered) && { opacity: 0.85 },
        ]}>
        {media.url ? (
          <Image
            source={{ uri: media.url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessibilityLabel={media.altText}
          />
        ) : (
          <View style={styles.placeholder}>
            <View style={[styles.glow, { backgroundColor: media.accentColors[1] }]} />
            <Text style={styles.caption} numberOfLines={3}>
              {media.caption}
            </Text>
          </View>
        )}
        {item.isMulti && (
          <View style={styles.multiBadge}>
            <AppIcon name="layers" size={14} color="#FFFFFF" />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cellWrap: {
    flex: 1,
    // Keep last-row cells square instead of stretching across the row.
    maxWidth: '33.333%',
    aspectRatio: 1,
  },
  cell: {
    flex: 1,
    overflow: 'hidden',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: Spacing.md,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    right: -36,
    top: -36,
    width: 120,
    height: 120,
    borderRadius: 60,
    opacity: 0.35,
  },
  caption: {
    // White on the colored placeholder in both schemes, like PostCardMedia.
    color: '#FFFFFF',
    ...Typography.subheadStrong,
  },
  multiBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    padding: Spacing.xs,
    borderRadius: Radius.small,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
});
