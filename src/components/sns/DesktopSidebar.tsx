import { router, usePathname } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon, type AppIconName } from './AppIcon';
import { Avatar } from './Avatar';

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
  const { currentUser, unreadNotificationsCount } = useFeed();

  const items: NavItem[] = [
    {
      id: 'home',
      label: t('nav.home'),
      icon: 'home',
      activeIcon: 'homeFilled',
      isActive: (p) => p === '/',
      onPress: () => router.push('/'),
    },
    {
      id: 'explore',
      label: t('nav.search'),
      icon: 'search',
      isActive: (p) => p.startsWith('/explore') || p.startsWith('/hashtag'),
      onPress: () => router.push('/explore'),
    },
    {
      id: 'notifications',
      label: t('nav.notifications'),
      icon: 'notifications',
      activeIcon: 'notificationsFilled',
      badge:
        unreadNotificationsCount > 0
          ? unreadNotificationsCount > 9
            ? '9+'
            : String(unreadNotificationsCount)
          : undefined,
      isActive: (p) => p.startsWith('/notifications'),
      onPress: () => router.push('/notifications'),
    },
    {
      id: 'bookmarks',
      label: t('nav.bookmarks'),
      icon: 'bookmark',
      activeIcon: 'bookmarkFilled',
      isActive: () => false,
      onPress: () => router.push({ pathname: '/profile', params: { tab: 'bookmarks' } }),
    },
    {
      id: 'article',
      label: t('nav.writeArticle'),
      icon: 'article',
      isActive: (p) => p.startsWith('/article/new'),
      onPress: () => router.push('/article/new'),
    },
    {
      id: 'profile',
      label: t('nav.profile'),
      icon: 'person',
      activeIcon: 'personFilled',
      isActive: (p) => p === '/profile' || p.startsWith('/profile/'),
      onPress: () => router.push('/profile'),
    },
    {
      id: 'settings',
      label: t('nav.settings'),
      icon: 'settings',
      isActive: (p) => p.startsWith('/settings'),
      onPress: () => router.push('/settings'),
    },
  ];

  return (
    <View
      style={[
        styles.container,
        {
          width: collapsed ? 76 : 264,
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
            pressed && { opacity: 0.72 },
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
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.navRow,
                  collapsed && styles.navRowCollapsed,
                  (pressed || hovered) && { backgroundColor: theme.backgroundElement },
                ]}>
                <View>
                  <AppIcon
                    name={active && item.activeIcon ? item.activeIcon : item.icon}
                    size={26}
                    color={theme.text}
                  />
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  )}
                </View>
                {!collapsed && (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.navLabel,
                      { color: theme.text, fontWeight: active ? '800' : '500' },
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
            { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
          ]}>
          <AppIcon name="edit" size={collapsed ? 22 : 17} color="#FFFFFF" />
          {!collapsed && (
            <Text style={styles.composeText} numberOfLines={1}>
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
        ]}>
        <Avatar
          name={currentUser?.displayName ?? 'L'}
          color={currentUser?.avatarColor ?? theme.accent}
          size={40}
        />
        {!collapsed && (
          <View style={styles.profileText}>
            <View style={styles.nameRow}>
              <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
                {currentUser?.displayName ?? 'Libepan Dev'}
              </Text>
              {currentUser?.verified && (
                <AppIcon name="verified" size={15} color={theme.accent} />
              )}
            </View>
            <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
              @{currentUser?.handle ?? 'libepan_dev'}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: '100%',
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 16,
  },
  scroll: {
    flexGrow: 1,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 14,
    alignSelf: 'flex-start',
  },
  logoRowCollapsed: {
    alignSelf: 'center',
    paddingHorizontal: 0,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 10,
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
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  nav: {
    gap: 2,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minWidth: 200,
  },
  navRowCollapsed: {
    alignSelf: 'center',
    minWidth: 0,
    paddingHorizontal: 12,
  },
  navLabel: {
    fontSize: 19,
    flexShrink: 1,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  composeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 999,
    marginTop: 18,
    marginHorizontal: 4,
  },
  composeBtnCollapsed: {
    width: 52,
    alignSelf: 'center',
    marginHorizontal: 0,
  },
  composeText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    flexShrink: 1,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 999,
    marginTop: 12,
  },
  profileRowCollapsed: {
    justifyContent: 'center',
    padding: 6,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  displayName: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  handle: {
    fontSize: 14,
  },
});
