import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  DesktopSidebarWidth,
  Elevation,
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { resolveProfileMode } from '@/utils/profileMode';

import { AppIcon, type AppIconName } from './AppIcon';
import { Avatar } from './Avatar';
import { NAV_DESTINATIONS, unreadBadge, type NavDestinationId } from './navDestinations';
import { ProfileSwitcherSheet } from './ProfileSwitcherSheet';

interface NavItem {
  id: string;
  label: string;
  icon: AppIconName;
  activeIcon?: AppIconName;
  badge?: string;
  isActive: (pathname: string) => boolean;
  onPress: () => void;
}

/**
 * The single, always-visible sidebar for wide web (X desktop style).
 * `collapsed` renders an icon-only rail for tablet widths.
 * Replaces both the tab bar's left rail and the slide-out SideDrawer,
 * which are hidden at these widths.
 */
export function DesktopSidebar({ collapsed = false }: { collapsed?: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pathname = usePathname();
  const { currentUser, unreadNotificationsCount, unreadMessagesCount } = useFeed();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const isCreator = resolveProfileMode(currentUser) === 'creator';
  const order: NavDestinationId[] = [
    'home',
    'explore',
    'notifications',
    'messages',
    'bookmarks',
    'fanClubs',
    'libepedia',
    ...(isCreator ? (['creatorHub'] as NavDestinationId[]) : []),
    'article',
    'profile',
    'settings',
  ];
  const items: NavItem[] = order.map((id) => {
    const dest = NAV_DESTINATIONS[id];
    return {
      id: dest.id,
      label: t(dest.labelKey),
      icon: dest.icon,
      activeIcon: dest.activeIcon,
      badge:
        id === 'notifications'
          ? unreadBadge(unreadNotificationsCount, true)
          : id === 'messages'
            ? unreadBadge(unreadMessagesCount, true)
            : undefined,
      isActive: dest.isActive,
      onPress: dest.navigate,
    };
  });

  return (
    <View
      style={[
        styles.container,
        {
          width: collapsed ? 76 : DesktopSidebarWidth,
          backgroundColor: theme.background,
          borderRightColor: theme.border,
        },
      ]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.push('/')}
          accessibilityLabel={t('nav.libepanHome')}
          style={({ pressed }) => [
            styles.logoRow,
            collapsed && styles.logoRowCollapsed,
            pressed && { opacity: Motion.pressedOpacity },
          ]}>
          <View style={[styles.logoMark, { backgroundColor: theme.text }]}>
            <Text style={[styles.logoLetter, { color: theme.background }]}>L</Text>
            <View style={[styles.logoRing, { borderColor: theme.background }]} />
          </View>
          {!collapsed && <Text style={[styles.logoText, { color: theme.text }]}>Libepan</Text>}
        </Pressable>

        <View style={styles.nav}>
          {items.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Pressable
                key={item.id}
                onPress={item.onPress}
                accessibilityLabel={item.label}
                accessibilityState={{ selected: active }}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.navRow,
                  collapsed && styles.navRowCollapsed,
                  {
                    backgroundColor: active
                      ? theme.accentSoft
                      : pressed || hovered
                        ? theme.backgroundElement
                        : 'transparent',
                    opacity: pressed ? Motion.pressedOpacity : 1,
                  },
                ]}>
                <View>
                  <AppIcon
                    name={active && item.activeIcon ? item.activeIcon : item.icon}
                    size={IconSize.large}
                    color={active ? theme.accent : theme.text}
                  />
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                      <Text style={[styles.badgeText, { color: theme.inverseText }]}>
                        {item.badge}
                      </Text>
                    </View>
                  )}
                </View>
                {!collapsed && (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.navLabel,
                      {
                        color: active ? theme.accent : theme.text,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}>
                    {item.label}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => router.push('/compose')}
          accessibilityLabel={t('compose.postAction')}
          style={({ pressed }) => [
            styles.composeBtn,
            collapsed && styles.composeBtnCollapsed,
            {
              backgroundColor: theme.accent,
              transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
            },
          ]}>
          <AppIcon
            name="edit"
            size={collapsed ? IconSize.medium : IconSize.small}
            color={theme.inverseText}
          />
          {!collapsed && (
            <Text style={[styles.composeText, { color: theme.inverseText }]} numberOfLines={1}>
              {t('compose.postAction')}
            </Text>
          )}
        </Pressable>
      </ScrollView>

      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityLabel={t('nav.openProfile')}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.profileRow,
          collapsed && styles.profileRowCollapsed,
          (pressed || hovered) && { backgroundColor: theme.backgroundElement },
          pressed && { opacity: Motion.pressedOpacity },
        ]}>
        <Avatar
          name={currentUser?.displayName ?? 'L'}
          color={currentUser?.avatarColor ?? theme.accent} uri={currentUser?.avatarUrl}
          size={40}
        />
        {!collapsed && (
          <View style={styles.profileText}>
            <View style={styles.nameRow}>
              <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
                {currentUser?.displayName ?? 'Libepan Dev'}
              </Text>
              {currentUser?.verified && (
                <AppIcon name="verified" size={16} color={theme.accent} />
              )}
            </View>
            <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
              @{currentUser?.handle ?? 'libepan_dev'}
            </Text>
          </View>
        )}
        {!collapsed && (
          <Pressable
            onPress={(event) => {
              event.stopPropagation();
              setSwitcherOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('account.switchProfile')}
            hitSlop={8}
            style={({ pressed }) => [
              styles.switchBtn,
              pressed && { backgroundColor: theme.backgroundSelected },
            ]}>
            <AppIcon name="switchProfile" size={IconSize.medium} color={theme.textSecondary} />
          </Pressable>
        )}
      </Pressable>
      <ProfileSwitcherSheet visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  switchBtn: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    height: '100%',
    borderRightWidth: Hairline,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  scroll: {
    flexGrow: 1,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    marginBottom: Spacing.md,
    alignSelf: 'flex-start',
  },
  logoRowCollapsed: {
    alignSelf: 'center',
    paddingHorizontal: 0,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: Radius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    fontSize: 20,
    fontWeight: '800',
    marginRight: 8,
    marginBottom: 6,
  },
  logoRing: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2.5,
  },
  logoText: {
    ...Typography.title,
  },
  nav: {
    gap: Spacing.xxs,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 52,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minWidth: 200,
  },
  navRowCollapsed: {
    alignSelf: 'center',
    minWidth: 0,
    paddingHorizontal: Spacing.md,
  },
  navLabel: {
    ...Typography.headline,
    flexShrink: 1,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  composeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 52,
    borderRadius: Radius.pill,
    marginTop: Spacing.xl,
    marginHorizontal: Spacing.xs,
    ...Elevation.card,
  },
  composeBtnCollapsed: {
    width: 52,
    alignSelf: 'center',
    marginHorizontal: 0,
  },
  composeText: {
    ...Typography.headline,
    fontWeight: '700',
    flexShrink: 1,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    padding: Spacing.sm,
    borderRadius: Radius.pill,
    marginTop: Spacing.md,
  },
  profileRowCollapsed: {
    justifyContent: 'center',
    padding: Spacing.xs + 2,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    ...Typography.callout,
    fontWeight: '700',
    flexShrink: 1,
  },
  handle: {
    ...Typography.subhead,
  },
});
