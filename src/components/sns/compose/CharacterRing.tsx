import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Motion, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface CharacterRingProps {
  /** Characters used so far. */
  length: number;
  maxLength: number;
}

/**
 * X-style remaining-character ring. The arc fills as the post grows,
 * turns warning near the limit, and red (with the overage count in the
 * middle) once the limit is exceeded.
 */
export function CharacterRing({ length, maxLength }: CharacterRingProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const remaining = maxLength - length;
  const progress = Math.min(length / maxLength, 1);

  const size = remaining <= 20 ? 34 : 28;
  const stroke = 2.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const [animated] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    Animated.timing(animated, {
      toValue: progress,
      duration: Motion.duration.fast,
      useNativeDriver: false,
    }).start();
  }, [animated, progress]);

  const color =
    remaining < 0 ? theme.like : remaining <= 20 ? theme.warning : theme.accent;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessibilityRole="progressbar"
      accessibilityLabel={t('compose.charactersRemaining', { count: remaining })}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.borderStrong}
          strokeWidth={stroke}
          fill="none"
          opacity={0.45}
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={animated.interpolate({
            inputRange: [0, 1],
            outputRange: [circumference, 0],
          })}
        />
      </Svg>
      {remaining <= 20 && (
        <Text style={[styles.count, { color }]} numberOfLines={1}>
          {remaining}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
    transform: [{ rotate: '-90deg' }],
  },
  count: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
});
