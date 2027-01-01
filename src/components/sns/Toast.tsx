import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Elevation, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ToastMessage {
  id: number;
  text: string;
}

type ToastListener = (message: ToastMessage) => void;

const listeners = new Set<ToastListener>();
let toastCounter = 0;

/**
 * Show a brief confirmation pill at the bottom of the screen (X-style).
 * Fire-and-forget from anywhere; ToastHost renders it.
 */
export function showToast(text: string) {
  toastCounter += 1;
  const message = { id: toastCounter, text };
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
    const timer = setTimeout(() => setMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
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
    maxWidth: 480,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
  },
  text: {
    ...Typography.subheadStrong,
    textAlign: 'center',
  },
});
