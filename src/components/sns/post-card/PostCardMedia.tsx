import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { PostMedia } from '@/types/sns';

import { AppIcon } from '../AppIcon';

interface PostCardMediaProps {
  media: PostMedia[];
  onPress: () => void;
  /**
   * Instagram-style double-tap on the media. The caller decides what it
   * means (like only when not already liked — double-tap never unlikes);
   * the heart burst plays either way.
   */
  onDoubleTapLike: () => void;
}

/** Window for the second tap; also how long a single tap waits to open. */
const DOUBLE_TAP_WINDOW_MS = 280;
const HEART_SIZE = 84;
const BURST_MS = 680;
const PARTICLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

/**
 * Attached media list; falls back to a styled preview card without a URL.
 * Single tap opens the post, double tap likes it with a heart burst at the
 * tap point (the like button below stays the accessible path to the same
 * action, and opening stays reachable via onAccessibilityTap).
 */
export function PostCardMedia({ media, onPress, onDoubleTapLike }: PostCardMediaProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();

  // 0 = burst just started, 1 = finished (and the idle state).
  const burst = useSharedValue(1);
  const burstX = useSharedValue(0);
  const burstY = useSharedValue(0);
  const pressed = useSharedValue(0);

  const handleDoubleTap = (x: number, y: number) => {
    onDoubleTapLike();
    if (reducedMotion) return;
    burstX.set(x);
    burstY.set(y);
    burst.set(0);
    burst.set(
      withTiming(1, {
        duration: BURST_MS,
        easing: Easing.bezier(...Motion.easing.out),
      }),
    );
  };

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(DOUBLE_TAP_WINDOW_MS)
    .onBegin(() => {
      pressed.set(1);
    })
    .onEnd((event) => {
      scheduleOnRN(handleDoubleTap, event.x, event.y);
    })
    .onFinalize(() => {
      pressed.set(0);
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .onBegin(() => {
      pressed.set(1);
    })
    .onEnd(() => {
      scheduleOnRN(onPress);
    })
    .onFinalize(() => {
      pressed.set(0);
    });

  // Exclusive: the double tap wins, so a single tap only opens the post
  // once the double-tap window has passed without a second tap.
  const tapGesture = Gesture.Exclusive(doubleTap, singleTap);

  const listStyle = useAnimatedStyle(() => ({
    // Large surface: a whisper of scale/opacity, not the full button fade.
    opacity: pressed.value ? 0.94 : 1,
    transform: [{ scale: pressed.value ? 0.995 : 1 }],
  }));

  const heartStyle = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.12, 0.68, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: burstX.value - HEART_SIZE / 2 },
      { translateY: burstY.value - HEART_SIZE / 2 - burst.value * 14 },
      { scale: interpolate(burst.value, [0, 0.22, 0.42, 1], [0.3, 1.18, 1, 1.06]) },
      { rotate: `${interpolate(burst.value, [0, 0.42], [-10, 0])}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={tapGesture}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={t('post.openDetail')}
        onAccessibilityTap={onPress}
        style={[styles.mediaList, listStyle]}>
        {renderGrid(media)}
        <Animated.View pointerEvents="none" style={[styles.heartBurst, heartStyle]}>
          {PARTICLE_ANGLES.map((angle) => (
            <BurstParticle key={angle} angle={angle} burst={burst} color={theme.like} />
          ))}
          {/* White heart reads on any media, like Instagram's; the shadow
              keeps it visible on bright placeholders too. */}
          <AppIcon name="likeFilled" size={HEART_SIZE} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}


/**
 * X-style media grid: 1 full-width at its own aspect, 2 side by side,
 * 3 = tall left + stacked pair, 4 = 2x2. Multi-photo grids share one
 * 16:10 frame so cards stay a predictable height in the feed.
 */
function renderGrid(media: PostMedia[]) {
  if (media.length === 1) {
    return (
      <View style={{ aspectRatio: clampAspect(media[0].aspectRatio), flexDirection: 'row' }}>
        <MediaCell item={media[0]} />
      </View>
    );
  }
  if (media.length === 2) {
    return (
      <View style={[styles.gridRow, styles.gridAspect]}>
        {media.map((item) => (
          <MediaCell key={item.id} item={item} />
        ))}
      </View>
    );
  }
  if (media.length === 3) {
    return (
      <View style={[styles.gridRow, styles.gridAspect]}>
        <MediaCell item={media[0]} />
        <View style={styles.gridColumn}>
          {media.slice(1).map((item) => (
            <MediaCell key={item.id} item={item} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.gridColumn, styles.gridAspect]}>
      <View style={styles.gridRow}>
        {media.slice(0, 2).map((item) => (
          <MediaCell key={item.id} item={item} />
        ))}
      </View>
      <View style={styles.gridRow}>
        {media.slice(2, 4).map((item) => (
          <MediaCell key={item.id} item={item} />
        ))}
      </View>
    </View>
  );
}

/** Keep very tall/wide photos from dominating the feed (X crops similarly). */
function clampAspect(aspectRatio: number): number {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) return 16 / 10;
  return Math.min(Math.max(aspectRatio, 4 / 5), 16 / 9);
}

function MediaCell({ item }: { item: PostMedia }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.mediaCard,
        { borderColor: theme.border, backgroundColor: item.accentColors[0] },
      ]}>
      {item.url ? (
        <Image
          source={{ uri: item.url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel={item.altText || undefined}
        />
      ) : (
        <View style={[styles.mediaPlaceholder, { backgroundColor: item.accentColors[0] }]}>
          <View style={[styles.mediaGlow, { backgroundColor: item.accentColors[1] }]} />
          <View style={styles.mediaOverlayContent}>
            <View style={styles.mediaBadge}>
              {/* White on the colored placeholder in both schemes;
                  theme.inverseText is dark in dark mode. */}
              <AppIcon name="layers" size={14} color="#FFFFFF" />
              <Text style={styles.mediaBadgeText}>PREVIEW</Text>
            </View>
            <Text style={styles.mediaCaption}>{item.caption}</Text>
          </View>
        </View>
      )}
      {item.altText.trim().length > 0 && (
        <View style={styles.altBadge}>
          <Text style={styles.altBadgeText}>ALT</Text>
        </View>
      )}
    </View>
  );
}

function BurstParticle({
  angle,
  burst,
  color,
}: {
  angle: number;
  burst: ReturnType<typeof useSharedValue<number>>;
  color: string;
}) {
  const radians = (angle * Math.PI) / 180;
  const style = useAnimatedStyle(() => {
    const distance = interpolate(burst.value, [0.1, 0.75], [HEART_SIZE * 0.32, HEART_SIZE * 0.72]);
    return {
      opacity: interpolate(burst.value, [0.1, 0.3, 0.8], [0, 1, 0]),
      transform: [
        { translateX: Math.cos(radians) * distance },
        { translateY: Math.sin(radians) * distance },
        { scale: interpolate(burst.value, [0.1, 0.8], [1, 0.3]) },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.particle, { backgroundColor: color }, style]}
    />
  );
}

const styles = StyleSheet.create({
  mediaList: {
    marginTop: Spacing.md,
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
  },
  gridColumn: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  gridAspect: {
    aspectRatio: 16 / 10,
  },
  mediaCard: {
    flex: 1,
    borderRadius: Radius.medium,
    overflow: 'hidden',
    borderWidth: Hairline,
  },
  altBadge: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.xsmall,
    // Scrim over arbitrary photos: dark in both schemes.
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  altBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  mediaPlaceholder: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: Spacing.lg,
    overflow: 'hidden',
  },
  mediaGlow: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    opacity: 0.35,
  },
  mediaOverlayContent: {
    gap: Spacing.sm,
  },
  mediaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  mediaBadgeText: {
    // Eyebrow label on the placeholder art; white in both schemes.
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  mediaCaption: {
    color: '#FFFFFF',
    ...Typography.headline,
  },
  heartBurst: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: HEART_SIZE,
    height: HEART_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  particle: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
  },
});
