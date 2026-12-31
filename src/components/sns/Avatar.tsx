import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Hairline } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getInitials } from '@/utils/format';

export interface AvatarProps {
  name: string;
  color: string;
  uri?: string;
  size?: number;
  borderColor?: string;
  borderWidth?: number;
}

export function Avatar({
  name,
  color,
  uri,
  size = 42,
  borderColor,
  borderWidth = 0,
}: AvatarProps) {
  const theme = useTheme();
  const radius = size / 2;
  const fontSize = Math.max(11, Math.round(size * 0.36));

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: color,
          borderColor,
          borderWidth,
        },
      ]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius }} />
      ) : (
        <Text style={[styles.initials, { fontSize }]}>{getInitials(name)}</Text>
      )}
      {/* Hairline ring so the avatar separates from any background. An
          explicit border (e.g. the thick banner ring) replaces it. */}
      {borderWidth === 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.ring,
            { borderRadius: radius, borderColor: theme.border },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: Hairline,
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: -0.2,
  },
});
