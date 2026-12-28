import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

import { AppIcon } from './AppIcon';

export function FloatingComposeButton() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const bottomOffset = Platform.select({
    ios: 16,
    android: 16,
    web: Math.max(20, insets.bottom + 20),
    default: 16,
  });

  return (
    <Pressable
      onPress={() => router.push('/compose')}
      accessibilityLabel="新規投稿"
      style={({ pressed }) => [
        styles.fab,
        {
          bottom: bottomOffset,
          backgroundColor: theme.accent,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}>
      <AppIcon name="add" size={26} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 6,
  },
});
