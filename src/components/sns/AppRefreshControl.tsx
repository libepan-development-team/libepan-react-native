import type { ReactNode } from 'react';
import { Platform, RefreshControl, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { showToast } from './Toast';

interface AppRefreshControlProps {
  refreshing: boolean;
  /**
   * Re-fetch the screen's data. Resolve `false` when the refresh failed so
   * the user gets a toast instead of a silently unchanged list; resolving
   * `void`/`true` means success (or a refresh already in flight).
   */
  onRefresh: () => Promise<boolean | void>;
  /** Offset for screens with a translucent header over the list. */
  progressViewOffset?: number;
  /**
   * Injected by react-native-web's ScrollView, which clones the refresh
   * control as the list's wrapper element and passes the scroll view as
   * its child. Dropping these would swallow the whole list on web, so
   * they are forwarded there (native RefreshControl is not a container).
   */
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * Shared pull-to-refresh control: monochrome spinner on every platform
 * (iOS tint, Android colors) and a failure toast, so every list screen
 * refreshes with the same feel instead of only the home feed.
 */
export function AppRefreshControl({
  refreshing,
  onRefresh,
  progressViewOffset,
  style,
  children,
}: AppRefreshControlProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        void onRefresh().then(
          (ok) => {
            if (ok === false) showToast(t('common.errorTitle'));
          },
          () => showToast(t('common.errorTitle'))
        );
      }}
      tintColor={theme.accent}
      colors={[theme.accent]}
      progressBackgroundColor={theme.background}
      progressViewOffset={progressViewOffset}
      style={Platform.OS === 'web' ? style : undefined}>
      {Platform.OS === 'web' ? children : null}
    </RefreshControl>
  );
}
