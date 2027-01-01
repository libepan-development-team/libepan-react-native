import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Elevation, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ToastAction {
  label: string;
  onPress: () => void;
  /** How long the toast (and its action) stays available. */
  durationMs?: number;
}

interface ToastMessage {
  id: number;
  text: string;
  action?: ToastAction;
}

type ToastListener = (message: ToastMessage) => void;

const listeners = new Set<ToastListener>();
let toastCounter = 0;

/**
 * Show a brief confirmation pill at the bottom of the screen (X-style).
 * Fire-and-forget from anywhere; ToastHost renders it.
 */
export function showToast(text: string, action?: ToastAction) {
  toastCounter += 1;
  const message = { id: toastCounter, text, action };
  for (const listener of listeners) listener(message);
}

/** Mount once at the root; displays the latest showToast() message. */
export function ToastHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const listener: ToastListener = (next) => setMessage(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message.action?.durationMs ?? 2800);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { bottom: insets.bottom + Spacing.xxl }]}>
      <Animated.View
        key={message.id}
        entering={FadeInDown.duration(200)}
        exiting={FadeOutDown.duration(160)}
        style={[styles.pill, Elevation.menu, { backgroundColor: theme.inverseBg }]}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.text, { color: theme.inverseText }]}
          numberOfLines={2}>
          {message.text}
        </Text>
        {message.action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={message.action.label}
            hitSlop={Spacing.md}
            style={({ pressed }) => [
              styles.action,
              pressed && { opacity: Motion.pressedOpacity },
            ]}
            onPress={() => {
              message.action?.onPress();
              setMessage(null);
            }}>
            <Text style={[styles.actionText, { color: theme.inverseText }]}>
              {message.action.label}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 1000,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    maxWidth: 480,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
  },
  text: {
    ...Typography.subheadStrong,
    flexShrink: 1,
  },
  action: {
    justifyContent: 'center',
  },
  actionText: {
    ...Typography.subheadStrong,
    textDecorationLine: 'underline',
  },
});
