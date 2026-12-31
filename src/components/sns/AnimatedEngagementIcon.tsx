import { type ReactNode, useEffect, useRef } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { IconSize, Motion, Radius } from '@/constants/theme';

export type EngagementKind = 'like' | 'repost' | 'bookmark';

interface AnimatedEngagementIconProps {
  kind: EngagementKind;
  active: boolean;
  /**
   * Identity of the post/article the icon belongs to. When it changes (list
   * recycling, navigating to another post) the state is adopted silently
   * instead of replaying the activation animation.
   */
  resetKey: string;
  /** Colour of the like burst ring/particles. */
  burstColor: string;
  children: ReactNode;
}

const BURST_PARTICLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

/**
 * X-style engagement feedback, shared by timeline cards and the post detail
 * action bar so both feel identical:
 * - like: heart pops with an expanding ring and particle burst
 * - repost: icon spins a full turn
 * - bookmark: icon drops in with a small spring
 * Turning a state off only dips the icon, so undoing never celebrates.
 * Honours the OS reduce-motion setting by skipping the animation entirely.
 */
export function AnimatedEngagementIcon({
  kind,
  active,
  resetKey,
  burstColor,
  children,
}: AnimatedEngagementIconProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);
  const translateY = useSharedValue(0);
  const burst = useSharedValue(1);
  const previous = useRef<{ resetKey: string; active: boolean } | null>(null);

  useEffect(() => {
    const prev = previous.current;
    previous.current = { resetKey, active };
    if (!prev || prev.resetKey !== resetKey || prev.active === active) return;
    if (reducedMotion) return;

    if (!active) {
      scale.set(
        withSequence(
          withTiming(0.78, { duration: Motion.duration.fast }),
          withSpring(1, Motion.spring.press),
        ),
      );
      return;
    }

    if (kind === 'like') {
      scale.set(
        withSequence(
          withTiming(0.55, { duration: Motion.duration.fast }),
          withSpring(1, { damping: 9, stiffness: 260 }),
        ),
      );
      burst.set(0);
      burst.set(
        withTiming(1, {
          duration: Motion.duration.slow,
          easing: Easing.bezier(...Motion.easing.out),
        }),
      );
    } else if (kind === 'repost') {
      rotation.set(
        withTiming(rotation.value + 360, {
          duration: Motion.duration.slow,
          easing: Easing.bezier(...Motion.easing.inOut),
        }),
      );
      scale.set(
        withSequence(
          withTiming(1.18, { duration: Motion.duration.standard }),
          withSpring(1, { damping: 12, stiffness: 300 }),
        ),
      );
    } else {
      translateY.set(-5);
      translateY.set(withSpring(0, { damping: 10, stiffness: 280 }));
      scale.set(
        withSequence(
          withTiming(1.15, { duration: Motion.duration.fast }),
          withSpring(1, { damping: 12, stiffness: 300 }),
        ),
      );
    }
  }, [active, burst, kind, reducedMotion, resetKey, rotation, scale, translateY]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value % 360}deg` },
      { translateY: translateY.value },
    ],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: burst.value >= 1 ? 0 : (1 - burst.value) * 0.55,
    transform: [{ scale: 0.4 + burst.value * 1.5 }],
  }));

  return (
    <View style={styles.wrap}>
      {kind === 'like' && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[styles.ring, { borderColor: burstColor }, ringStyle]}
          />
          {BURST_PARTICLE_ANGLES.map((angle) => (
            <BurstParticle key={angle} angle={angle} burst={burst} color={burstColor} />
          ))}
        </>
      )}
      <Animated.View style={iconStyle}>{children}</Animated.View>
    </View>
  );
}

function BurstParticle({
  angle,
  burst,
  color,
}: {
  angle: number;
  burst: SharedValue<number>;
  color: string;
}) {
  const radians = (angle * Math.PI) / 180;
  const style = useAnimatedStyle(() => {
    const distance = 9 + burst.value * 13;
    return {
      opacity: burst.value >= 1 ? 0 : 1 - burst.value,
      transform: [
        { translateX: Math.cos(radians) * distance },
        { translateY: Math.sin(radians) * distance },
        { scale: 1 - burst.value * 0.7 },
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

interface AnimatedCountProps {
  /** Raw number, used only to decide the roll direction. */
  value: number;
  /** Formatted label to display (e.g. "1.2K"). */
  label: string;
  resetKey: string;
  style?: StyleProp<TextStyle>;
}

/** Engagement count that rolls up on increase and down on decrease. */
export function AnimatedCount({ value, label, resetKey, style }: AnimatedCountProps) {
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const previous = useRef<{ resetKey: string; value: number } | null>(null);

  useEffect(() => {
    const prev = previous.current;
    previous.current = { resetKey, value };
    if (!prev || prev.resetKey !== resetKey || prev.value === value) return;
    if (reducedMotion) return;
    translateY.set(value > prev.value ? 7 : -7);
    opacity.set(0.25);
    const roll = {
      duration: Motion.duration.standard,
      easing: Easing.bezier(...Motion.easing.out),
    };
    translateY.set(withTiming(0, roll));
    opacity.set(withTiming(1, roll));
  }, [opacity, reducedMotion, resetKey, translateY, value]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Text style={style}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: IconSize.medium,
    height: IconSize.medium,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  particle: {
    position: 'absolute',
    width: 3.5,
    height: 3.5,
    borderRadius: Radius.pill,
  },
});
