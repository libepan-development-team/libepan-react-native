import { Host, Switch as ExpoUISwitch } from '@expo/ui';
import { Platform, Switch as RNSwitch } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export interface NativeSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

/**
 * Renders true native SwiftUI Toggle on iOS and Jetpack Compose Switch on Android
 * via @expo/ui, falling back to React Native Switch on web.
 */
export function NativeSwitch({ value, onValueChange, disabled = false }: NativeSwitchProps) {
  const theme = useTheme();

  if (Platform.OS === 'web') {
    return (
      <RNSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        // Jade track when on; the thumb stays white in both schemes, like
        // the iOS switch, so it reads against either track color.
        trackColor={{ false: theme.borderStrong, true: theme.accent }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={theme.borderStrong}
        style={{ opacity: disabled ? 0.5 : 1 }}
      />
    );
  }

  return (
    <Host matchContents>
      <ExpoUISwitch value={value} onValueChange={onValueChange} disabled={disabled} />
    </Host>
  );
}
