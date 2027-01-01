import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Hairline, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Skeleton loading placeholders (X/Instagram-style): the feed keeps its
 * final layout while data loads instead of collapsing to a spinner, so
 * content swaps in without a layout jump. Blocks pulse gently and stay
 * still under reduce-motion.
 */

const PULSE_MS = 900;

function usePulseStyle(delay: number) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 0.7 : 1);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 0.7;
      return;
    }
    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(0.45, { duration: PULSE_MS, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
    return () => cancelAnimation(opacity);
  }, [delay, opacity, reducedMotion]);

  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}

type PulseStyle = ReturnType<typeof usePulseStyle>;

function Block({ pulse, style }: { pulse: PulseStyle; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <Animated.View
      style={[styles.block, { backgroundColor: theme.backgroundSelected }, pulse, style]}
    />
  );
}

/** Deterministic line widths so rows look like varied real posts. */
const POST_LINE_WIDTHS: string[][] = [
  ['92%', '78%', '46%'],
  ['84%', '62%'],
  ['95%', '88%', '71%'],
  ['76%', '54%'],
];

function PostSkeleton({ index }: { index: number }) {
  const theme = useTheme();
  const pulse = usePulseStyle(index * 120);
  const lines = POST_LINE_WIDTHS[index % POST_LINE_WIDTHS.length];
  const withMedia = index === 1;

  return (
    <View style={[styles.postRow, { borderBottomColor: theme.border }]}>
      <Block pulse={pulse} style={styles.avatar} />
      <View style={styles.postBody}>
        <View style={styles.nameRow}>
          <Block pulse={pulse} style={styles.nameBar} />
          <Block pulse={pulse} style={styles.handleBar} />
        </View>
        {lines.map((width, lineIndex) => (
          <Block
            key={lineIndex}
            pulse={pulse}
            style={[styles.textLine, { width: width as ViewStyle['width'] }]}
          />
        ))}
        {withMedia && <Block pulse={pulse} style={styles.media} />}
        <View style={styles.actionRow}>
          {[0, 1, 2, 3].map((action) => (
            <Block key={action} pulse={pulse} style={styles.actionDot} />
          ))}
        </View>
      </View>
    </View>
  );
}

function ArticleSkeleton({ index }: { index: number }) {
  const theme = useTheme();
  const pulse = usePulseStyle(index * 120);

  return (
    <View style={[styles.articleRow, { borderBottomColor: theme.border }]}>
      <View style={styles.postBody}>
        <View style={styles.nameRow}>
          <Block pulse={pulse} style={styles.smallAvatar} />
          <Block pulse={pulse} style={styles.nameBar} />
        </View>
        <Block pulse={pulse} style={[styles.titleLine, { width: '88%' }]} />
        <Block pulse={pulse} style={[styles.titleLine, { width: '64%' }]} />
        <Block pulse={pulse} style={[styles.textLine, { width: '52%' }]} />
      </View>
      <Block pulse={pulse} style={styles.articleThumb} />
    </View>
  );
}

function VideoSkeleton({ index }: { index: number }) {
  const pulse = usePulseStyle(index * 120);

  return (
    <View style={styles.videoRow}>
      <Block pulse={pulse} style={styles.videoThumb} />
      <View style={styles.videoMeta}>
        <Block pulse={pulse} style={styles.smallAvatar} />
        <View style={styles.postBody}>
          <Block pulse={pulse} style={[styles.textLine, { width: '90%' }]} />
          <Block pulse={pulse} style={[styles.textLine, { width: '58%' }]} />
        </View>
      </View>
    </View>
  );
}

export type FeedSkeletonVariant = 'posts' | 'articles' | 'videos';

interface FeedSkeletonProps {
  variant: FeedSkeletonVariant;
  /** Screen-reader label, e.g. the localized "Loading". */
  label: string;
}

export function FeedSkeleton({ variant, label }: FeedSkeletonProps) {
  const count = variant === 'videos' ? 3 : 4;
  const Row =
    variant === 'articles' ? ArticleSkeleton : variant === 'videos' ? VideoSkeleton : PostSkeleton;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={styles.container}>
      {Array.from({ length: count }, (_, index) => (
        <Row key={index} index={index} />
      ))}
    </View>
  );
}

interface SkeletonProps {
  /** Screen-reader label, e.g. the localized "Loading". */
  label: string;
}

function SkeletonShell({ label, children }: SkeletonProps & { children: ReactNode }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={styles.container}>
      {children}
    </View>
  );
}

/**
 * Profile placeholder mirroring the public profile layout (banner,
 * overlapping avatar, name/handle/bio, stats, tabs, then posts) so the
 * real profile swaps in without a layout jump.
 */
export function ProfileSkeleton({ label }: SkeletonProps) {
  const theme = useTheme();
  const pulse = usePulseStyle(0);
  return (
    <SkeletonShell label={label}>
      <Block pulse={pulse} style={styles.profileBanner} />
      <View style={styles.profileBody}>
        <View style={styles.profileAvatarRow}>
          <Block
            pulse={pulse}
            style={[styles.profileAvatar, { borderColor: theme.background }]}
          />
          <Block pulse={pulse} style={styles.profileAction} />
        </View>
        <Block pulse={pulse} style={styles.profileName} />
        <Block pulse={pulse} style={styles.handleBar} />
        <Block pulse={pulse} style={[styles.textLine, styles.profileBioLine]} />
        <Block pulse={pulse} style={[styles.textLine, { width: '58%' }]} />
        <View style={styles.profileStats}>
          {[0, 1, 2].map((stat) => (
            <Block key={stat} pulse={pulse} style={styles.profileStat} />
          ))}
        </View>
      </View>
      <View style={[styles.profileTabs, { borderBottomColor: theme.border }]}>
        {[0, 1, 2].map((tab) => (
          <Block key={tab} pulse={pulse} style={styles.profileTab} />
        ))}
      </View>
      {[0, 1].map((index) => (
        <PostSkeleton key={index} index={index} />
      ))}
    </SkeletonShell>
  );
}

function UserRowSkeleton({ index, withAction }: { index: number; withAction?: boolean }) {
  const theme = useTheme();
  const pulse = usePulseStyle(index * 120);
  const nameWidth = [112, 88, 128, 96, 104, 80][index % 6];
  return (
    <View style={[styles.userRow, { borderBottomColor: theme.border }]}>
      <Block pulse={pulse} style={styles.avatar} />
      <View style={styles.postBody}>
        <Block pulse={pulse} style={[styles.nameBar, { width: nameWidth }]} />
        <Block pulse={pulse} style={styles.handleBar} />
        <Block
          pulse={pulse}
          style={[styles.textLine, { width: index % 2 === 0 ? '72%' : '54%' }]}
        />
      </View>
      {withAction ? <Block pulse={pulse} style={styles.userAction} /> : null}
    </View>
  );
}

/** User-list placeholder (followers/following, message inbox). */
export function UserListSkeleton({ label, withAction }: SkeletonProps & { withAction?: boolean }) {
  return (
    <SkeletonShell label={label}>
      {Array.from({ length: 6 }, (_, index) => (
        <UserRowSkeleton key={index} index={index} withAction={withAction} />
      ))}
    </SkeletonShell>
  );
}

function NotificationRowSkeleton({ index }: { index: number }) {
  const theme = useTheme();
  const pulse = usePulseStyle(index * 120);
  return (
    <View style={[styles.userRow, { borderBottomColor: theme.border }]}>
      <Block pulse={pulse} style={styles.notificationIcon} />
      <View style={styles.postBody}>
        <View style={styles.nameRow}>
          <Block pulse={pulse} style={styles.smallAvatar} />
          {index % 3 === 0 ? <Block pulse={pulse} style={styles.smallAvatar} /> : null}
        </View>
        <Block
          pulse={pulse}
          style={[styles.textLine, { width: index % 2 === 0 ? '84%' : '66%' }]}
        />
        <Block pulse={pulse} style={[styles.textLine, { width: '44%' }]} />
      </View>
    </View>
  );
}

/** Notification-list placeholder (icon, actor avatars, summary lines). */
export function NotificationSkeleton({ label }: SkeletonProps) {
  return (
    <SkeletonShell label={label}>
      {Array.from({ length: 6 }, (_, index) => (
        <NotificationRowSkeleton key={index} index={index} />
      ))}
    </SkeletonShell>
  );
}

const BUBBLE_WIDTHS: { width: string; own: boolean }[] = [
  { width: '56%', own: false },
  { width: '38%', own: true },
  { width: '68%', own: false },
  { width: '44%', own: true },
  { width: '30%', own: false },
];

function BubbleSkeleton({ index }: { index: number }) {
  const pulse = usePulseStyle(index * 120);
  const bubble = BUBBLE_WIDTHS[index % BUBBLE_WIDTHS.length];
  return (
    <View style={[styles.bubbleRow, bubble.own && styles.bubbleRowOwn]}>
      <Block
        pulse={pulse}
        style={[styles.bubble, { width: bubble.width as ViewStyle['width'] }]}
      />
    </View>
  );
}

/** DM thread placeholder: alternating message bubbles. */
export function MessageThreadSkeleton({ label }: SkeletonProps) {
  return (
    <SkeletonShell label={label}>
      <View style={styles.threadBody}>
        {BUBBLE_WIDTHS.map((_, index) => (
          <BubbleSkeleton key={index} index={index} />
        ))}
      </View>
    </SkeletonShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  block: {
    borderRadius: Radius.xsmall,
  },
  postRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
  },
  smallAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
  },
  postBody: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.sm,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  nameBar: {
    width: 96,
    height: 13,
    borderRadius: Radius.pill,
  },
  handleBar: {
    width: 64,
    height: 11,
    borderRadius: Radius.pill,
  },
  textLine: {
    height: 12,
    borderRadius: Radius.pill,
  },
  titleLine: {
    height: 16,
    borderRadius: Radius.pill,
  },
  media: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: Radius.medium,
    marginTop: Spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.xxxl,
    marginTop: Spacing.xs,
  },
  actionDot: {
    width: 34,
    height: 11,
    borderRadius: Radius.pill,
  },
  articleRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderBottomWidth: Hairline,
  },
  articleThumb: {
    width: 78,
    height: 78,
    borderRadius: Radius.medium,
  },
  videoRow: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  videoThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.medium,
  },
  videoMeta: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  profileBanner: {
    height: 124,
    borderRadius: 0,
  },
  profileBody: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  profileAvatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  profileAvatar: {
    width: 84,
    height: 84,
    borderRadius: Radius.pill,
    borderWidth: 4,
    marginTop: -42,
  },
  profileAction: {
    width: 96,
    height: 36,
    borderRadius: Radius.pill,
  },
  profileName: {
    width: 140,
    height: 18,
    borderRadius: Radius.pill,
    marginTop: Spacing.xs,
  },
  profileBioLine: {
    width: '92%',
    marginTop: Spacing.sm,
  },
  profileStats: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.sm,
  },
  profileStat: {
    width: 72,
    height: 12,
    borderRadius: Radius.pill,
  },
  profileTabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  profileTab: {
    width: 56,
    height: 13,
    borderRadius: Radius.pill,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
  },
  userAction: {
    width: 84,
    height: 32,
    borderRadius: Radius.pill,
  },
  notificationIcon: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
  },
  threadBody: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  bubbleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  bubbleRowOwn: {
    justifyContent: 'flex-end',
  },
  bubble: {
    height: 40,
    borderRadius: Radius.large,
  },
});
