import { Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { SidebarRailBreakpoint } from '@/constants/theme';
import { useDrawer } from '@/context/DrawerContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

export interface SidebarTriggerProps {
  /** Override size of the avatar on mobile. Defaults to 32. */
  avatarSize?: number;
}

/**
 * Opens the X-style slide-out sidebar:
 * - Web: renders an explicit menu/sidebar toggle button.
 * - Mobile (iOS/Android): renders the viewer's avatar (plus edge swipe gesture in SideDrawer).
 */
export function SidebarTrigger({ avatarSize = 32 }: SidebarTriggerProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { isOpen, toggleDrawer } = useDrawer();

  const { currentUser } = useFeed();

  // Wide web shows the sidebar permanently; no toggle needed.
  if (Platform.OS === 'web' && width >= SidebarRailBreakpoint) {
    return null;
  }

  if (Platform.OS === 'web') {
    return (
      <Pressable
        onPress={toggleDrawer}
        hitSlop={8}
        accessibilityLabel={isOpen ? t('nav.closeSidebar') : t('nav.expandSidebar')}
        style={({ pressed }) => [
          styles.webBtn,
          {
            backgroundColor: isOpen ? theme.accentSoft : theme.backgroundElement,
            borderColor: isOpen ? theme.accent : theme.border,
            opacity: pressed ? 0.72 : 1,
          },
        ]}>
        <AppIcon
          name={isOpen ? 'sidebarClose' : 'sidebarOpen'}
          size={18}
          color={isOpen ? theme.accent : theme.text}
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={toggleDrawer}
      hitSlop={8}
      accessibilityLabel={t('nav.openSidebar')}
      style={({ pressed }) => pressed && styles.pressed}>
      <Avatar
        name={currentUser?.displayName ?? 'L'}
        color={currentUser?.avatarColor ?? theme.accent} uri={currentUser?.avatarUrl}
        size={avatarSize}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  webBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.72,
  },
});
