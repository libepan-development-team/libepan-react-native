import { Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { SidebarRailBreakpoint } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

/**
 * Web tabs layout: narrow web gets a bottom bar. At tablet width and above
 * the always-visible DesktopSidebar (rendered by the root layout) is the
 * only sidebar, so the tab bar is hidden entirely there.
 */
export default function WebTabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const useSidebar = width >= SidebarRailBreakpoint;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'bottom',
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarShowLabel: false,
        tabBarStyle: useSidebar
          ? { display: 'none' }
          : {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
              borderTopWidth: StyleSheet.hairlineWidth,
            },
        tabBarLabelStyle: {
          fontSize: 15,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarIcon: ({ focused, color }) => (
            <AppIcon name={focused ? 'homeFilled' : 'home'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: t('nav.search'),
          tabBarIcon: ({ color }) => <AppIcon name="search" size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile'),
          tabBarIcon: ({ focused, color }) => (
            <AppIcon name={focused ? 'personFilled' : 'person'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
