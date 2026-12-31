import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { PollOption, PostPoll as PostPollData } from '@/types/sns';
import { formatCount } from '@/utils/format';
import { isPollEnded, pollOptionPercent, pollRemaining, pollTotalVotes } from '@/utils/poll';

import { AppIcon } from '../AppIcon';

interface PostPollProps {
  postId: string;
  poll: PostPollData;
}

/**
 * X-style poll: tappable outlined options before voting, animated result
 * bars afterwards (or once the poll has ended). Votes are final.
 */
export function PostPoll({ postId, poll }: PostPollProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { voteOnPoll } = useFeed();

  const ended = isPollEnded(poll);
  const showResults = ended || Boolean(poll.viewerChoiceId);
  const total = pollTotalVotes(poll);
  const remaining = pollRemaining(poll);
  const maxVotes = Math.max(0, ...poll.options.map((option) => option.votes));

  const remainingLabel =
    remaining.kind === 'ended'
      ? t('poll.ended')
      : remaining.kind === 'minutes'
        ? t('poll.remainingMinutes', { count: remaining.value })
        : remaining.kind === 'hours'
          ? t('poll.remainingHours', { count: remaining.value })
          : t('poll.remainingDays', { count: remaining.value });

  return (
    <View style={styles.container}>
      {poll.options.map((option) =>
        showResults ? (
          <PollResultRow
            key={option.id}
            option={option}
            percent={pollOptionPercent(poll, option.id)}
            isViewerChoice={poll.viewerChoiceId === option.id}
            isLeading={total > 0 && option.votes === maxVotes}
          />
        ) : (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={t('poll.voteFor', { label: option.label })}
            onPress={() => void voteOnPoll(postId, option.id)}
            style={({ pressed }) => [
              styles.voteButton,
              {
                borderColor: theme.accent,
                backgroundColor: pressed ? theme.accentSoft : 'transparent',
              },
            ]}>
            <Text style={[styles.voteLabel, { color: theme.accent }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        ),
      )}
      <Text style={[styles.meta, { color: theme.textSecondary }]}>
        {t('poll.votes', { count: total }).replace(String(total), formatCount(total, locale))}
        {' · '}
        {remainingLabel}
      </Text>
    </View>
  );
}

function PollResultRow({
  option,
  percent,
  isViewerChoice,
  isLeading,
}: {
  option: PollOption;
  percent: number;
  isViewerChoice: boolean;
  isLeading: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const animatedPercent = useSharedValue(0);

  useEffect(() => {
    animatedPercent.set(
      withTiming(percent, {
        duration: Motion.duration.slow,
        easing: Easing.bezier(...Motion.easing.out),
      }),
    );
  }, [animatedPercent, percent]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${animatedPercent.value}%`,
  }));

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={t('poll.resultFor', { label: option.label, percent })}
      style={styles.resultRow}>
      <Animated.View
        style={[
          styles.resultBar,
          barStyle,
          {
            backgroundColor: isViewerChoice ? theme.accentSoft : theme.backgroundSelected,
          },
        ]}
      />
      <View style={styles.resultContent}>
        <Text
          style={[
            styles.resultLabel,
            { color: theme.text },
            (isViewerChoice || isLeading) && styles.resultLabelStrong,
          ]}
          numberOfLines={1}>
          {option.label}
        </Text>
        {isViewerChoice && <AppIcon name="check" size={16} color={theme.accent} />}
        <Text
          style={[
            styles.resultPercent,
            { color: theme.text },
            isLeading && styles.resultLabelStrong,
          ]}>
          {percent}%
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  voteButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
  voteLabel: {
    ...Typography.callout,
    fontWeight: '600',
  },
  resultRow: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    borderRadius: Radius.small,
    overflow: 'hidden',
  },
  resultBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: Radius.small,
  },
  resultContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  resultLabel: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
  },
  resultLabelStrong: {
    fontWeight: '700',
  },
  resultPercent: {
    ...Typography.callout,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    ...Typography.footnote,
    marginTop: Spacing.xxs,
  },
});
