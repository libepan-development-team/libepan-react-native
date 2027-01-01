import { Tabs } from 'expo-router';
import { useWindowDimensions, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Hairline, IconSize, SidebarRailBreakpoint, Spacing } from '@/constants/theme';
import { useAppSettings } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { resolveProfileMode } from '@/utils/profileMode';

/** HIG tab-bar label size; smaller than the caption text style on purpose. */
const TAB_LABEL_SIZE = 10;

/**
 * Web tabs layout: narrow web gets a bottom bar. At tablet width and above
 * the always-visible DesktopSidebar (rendered by the root layout) is the
 * only sidebar, so the tab bar is hidden entirely there.
 *
 * The bar mirrors the native one: translucent `headerBg` over a real
 * backdrop blur (react-native-web passes `backdropFilter` through and
 * prefixes it), a hairline top separator, icon + label, and the monochrome
 * accent on the selected tab.
 */
export default function WebTabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const useSidebar = width >= SidebarRailBreakpoint;
  const { currentUser } = useFeed();
  const { profileMode } = useAppSettings();
  const isCreator =
    (currentUser ? resolveProfileMode(currentUser) : profileMode) === 'creator';

  const tabBarStyle: ViewStyle = useSidebar
    ? { display: 'none' }
    : {
        backgroundColor: theme.headerBg,
        borderTopColor: theme.border,
        borderTopWidth: Hairline,
        height: 56,
        paddingTop: Spacing.xs,
        // Not in React Native's ViewStyle; react-native-web supports it.
        ...({ backdropFilter: 'blur(20px) saturate(180%)' } as ViewStyle),
      };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'bottom',
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarShowLabel: true,
        tabBarStyle,
        tabBarLabelStyle: {
          fontSize: TAB_LABEL_SIZE,
          fontWeight: '600',
          letterSpacing: 0.1,
        },
        tabBarItemStyle: {
          paddingVertical: Spacing.xxs,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarIcon: ({ focused, color }) => (
            <AppIcon name={focused ? 'homeFilled' : 'home'} size={IconSize.large} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: t('nav.search'),
          tabBarIcon: ({ color }) => (
            <AppIcon name="search" size={IconSize.large} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="creator"
        options={{
          title: t('nav.creator'),
          // href: null removes the tab from the bar outside creator mode.
          href: isCreator ? undefined : null,
          tabBarIcon: ({ focused, color }) => (
            <AppIcon
              name={focused ? 'insightsFilled' : 'insights'}
              size={IconSize.large}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile'),
          tabBarIcon: ({ focused, color }) => (
            <AppIcon
              name={focused ? 'personFilled' : 'person'}
              size={IconSize.large}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
