import { Tabs } from 'expo-router';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';

/**
 * Web tabs layout: uses JavaScript Tabs so desktop web gets a left rail
 * and narrow web gets a bottom bar. Clicking the sidebar toggle button in
 * screen headers expands the full X-style SideDrawer overlay.
 */
export default function WebTabsLayout() {
  const theme = useTheme();
  const { unreadNotificationsCount } = useFeed();
  const { width } = useWindowDimensions();
  const useSidebar = width >= 920;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: useSidebar ? 'left' : 'bottom',
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarShowLabel: useSidebar,
        tabBarStyle: {
          backgroundColor: theme.background,
          borderTopColor: theme.border,
          borderRightColor: theme.border,
          borderTopWidth: useSidebar ? 0 : StyleSheet.hairlineWidth,
          borderRightWidth: useSidebar ? StyleSheet.hairlineWidth : 0,
        },
        tabBarLabelStyle: {
          fontSize: 15,
          fontWeight: '600',
        },
        tabBarBadgeStyle: {
          backgroundColor: theme.accent,
          color: '#FFFFFF',
          fontSize: 11,
          fontWeight: '700',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'ホーム',
          tabBarIcon: ({ focused, color }) => (
            <AppIcon name={focused ? 'homeFilled' : 'home'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: '検索',
          tabBarIcon: ({ color }) => <AppIcon name="search" size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: '通知',
          tabBarBadge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
          tabBarIcon: ({ focused, color }) => (
            <AppIcon
              name={focused ? 'notificationsFilled' : 'notifications'}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'プロフィール',
          tabBarIcon: ({ focused, color }) => (
            <AppIcon name={focused ? 'personFilled' : 'person'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
