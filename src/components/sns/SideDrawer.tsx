import { router } from 'expo-router';
import { useEffect } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useResolvedColorScheme } from '@/context/AppSettingsContext';
import { useDrawer } from '@/context/DrawerContext';
import { useFeed } from '@/context/FeedContext';
import { SidebarRailBreakpoint } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatCount } from '@/utils/format';

import { AppIcon, type AppIconName } from './AppIcon';
import { Avatar } from './Avatar';

interface MenuItemSpec {
  id: string;
  label: string;
  icon: AppIconName;
  badge?: string;
  onPress: () => void;
}

const SPRING_CONFIG = {
  damping: 26,
  stiffness: 260,
  mass: 0.9,
};

export function SideDrawer() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const colorScheme = useResolvedColorScheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isOpen, openDrawer, closeDrawer } = useDrawer();
  const { currentUser, myArticles, unreadNotificationsCount, dataSourceMode } = useFeed();

  const drawerWidth = Math.min(310, Math.max(256, Math.round(windowWidth * 0.8)));

  // 0 = fully closed, 1 = fully open
  const progress = useSharedValue(isOpen ? 1 : 0);
  const startProgress = useSharedValue(0);

  const edgeOpenGesture = Gesture.Pan()
    .enabled(Platform.OS !== 'web' && !isOpen)
    .activeOffsetX([10, 999])
    .failOffsetY([-18, 18])
    .onStart(() => {
      startProgress.set(progress.get());
    })
    .onUpdate((event) => {
      const next = startProgress.get() + event.translationX / drawerWidth;
      progress.set(Math.max(0, Math.min(1, next)));
    })
    .onEnd((event) => {
      const shouldOpen = progress.get() > 0.3 || event.velocityX > 480;
      if (shouldOpen) {
        progress.set(withSpring(1, SPRING_CONFIG));
        scheduleOnRN(openDrawer);
      } else {
        progress.set(withTiming(0, { duration: 180 }));
        scheduleOnRN(closeDrawer);
      }
    });

  const panelCloseGesture = Gesture.Pan()
    .enabled(Platform.OS !== 'web' && isOpen)
    .activeOffsetX([-999, -10])
    .failOffsetY([-20, 20])
    .onStart(() => {
      startProgress.set(progress.get());
    })
    .onUpdate((event) => {
      const next = startProgress.get() + event.translationX / drawerWidth;
      progress.set(Math.max(0, Math.min(1, next)));
    })
    .onEnd((event) => {
      const shouldClose = progress.get() < 0.72 || event.velocityX < -480;
      if (shouldClose) {
        progress.set(withTiming(0, { duration: 180 }));
        scheduleOnRN(closeDrawer);
      } else {
        progress.set(withSpring(1, SPRING_CONFIG));
      }
    });

  useEffect(() => {
    progress.set(isOpen ? withSpring(1, SPRING_CONFIG) : withTiming(0, { duration: 220 }));
  }, [isOpen, progress]);

  // Web Escape key closes the drawer
  useEffect(() => {
    if (Platform.OS !== 'web' || !isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeDrawer, isOpen]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const drawerPanelStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0, 1],
          [-drawerWidth, 0],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));

  const navigateAndClose = (action: () => void) => {
    closeDrawer();
    action();
  };

  // Wide web has the always-visible DesktopSidebar instead of this drawer.
  if (Platform.OS === 'web' && windowWidth >= SidebarRailBreakpoint) {
    return null;
  }

  const menuItems: MenuItemSpec[] = [
    {
      id: 'profile',
      label: t('nav.profile'),
      icon: 'person',
      onPress: () => navigateAndClose(() => router.push('/profile')),
    },
    {
      id: 'articles',
      label: t('nav.writeArticle'),
      icon: 'article',
      onPress: () => navigateAndClose(() => router.push('/article/new')),
    },
    {
      id: 'bookmarks',
      label: t('nav.bookmarks'),
      icon: 'bookmark',
      onPress: () =>
        navigateAndClose(() => router.push({ pathname: '/profile', params: { tab: 'bookmarks' } })),
    },
    {
      id: 'explore',
      label: t('nav.searchTrends'),
      icon: 'search',
      onPress: () => navigateAndClose(() => router.push('/explore')),
    },
    {
      id: 'settings',
      label: t('nav.settings'),
      icon: 'settings',
      onPress: () => navigateAndClose(() => router.push('/settings')),
    },
    {
      id: 'notifications',
      label: t('nav.notifications'),
      icon: 'notifications',
      badge: unreadNotificationsCount > 0 ? String(unreadNotificationsCount) : undefined,
      onPress: () => navigateAndClose(() => router.push('/notifications')),
    },
  ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Mobile left-edge swipe sensor to pull the drawer open like X */}
      {Platform.OS !== 'web' && !isOpen && (
        <GestureDetector gesture={edgeOpenGesture}>
          <View style={styles.edgeSensor} />
        </GestureDetector>
      )}

      {/* Dimmed backdrop */}
      <Animated.View
        pointerEvents={isOpen ? 'auto' : 'none'}
        style={[
          styles.backdrop,
          { backgroundColor: theme.overlay },
          backdropStyle,
        ]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={closeDrawer}
          accessibilityLabel={t('nav.closeSidebar')}
        />
      </Animated.View>

      {/* Slide-out drawer panel */}
      <GestureDetector gesture={panelCloseGesture}>
        <Animated.View
          pointerEvents={isOpen ? 'auto' : 'none'}
          style={[
            styles.panel,
            {
              width: drawerWidth,
              backgroundColor: theme.background,
              borderRightColor: theme.border,
              paddingTop: Math.max(insets.top, 16),
              paddingBottom: Math.max(insets.bottom, 16),
            },
            drawerPanelStyle,
          ]}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.topRow}>
              <Pressable
                onPress={() => navigateAndClose(() => router.push('/profile'))}
                accessibilityLabel={t('nav.openProfile')}>
                <Avatar
                  name={currentUser?.displayName ?? 'L'}
                  color={currentUser?.avatarColor ?? theme.accent}
                  size={46}
                />
              </Pressable>

              <Pressable
                onPress={closeDrawer}
                hitSlop={10}
                accessibilityLabel={t('nav.closeSidebar')}
                style={[styles.closeBtn, { backgroundColor: theme.backgroundElement }]}>
                <AppIcon name="close" size={18} color={theme.text} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => navigateAndClose(() => router.push('/profile'))}
              style={styles.identityBlock}>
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
            </Pressable>

            <View style={styles.statsRow}>
              <Text style={[styles.statText, { color: theme.textSecondary }]}>
                <Text style={[styles.statNum, { color: theme.text }]}>
                  {formatCount(currentUser?.followingCount ?? 0, locale)}
                </Text>{' '}
                {t('profile.following')}
              </Text>
              <Text style={[styles.statText, { color: theme.textSecondary }]}>
                <Text style={[styles.statNum, { color: theme.text }]}>
                  {formatCount(currentUser?.followersCount ?? 0, locale)}
                </Text>{' '}
                {t('profile.followers')}
              </Text>
              <Text style={[styles.statText, { color: theme.textSecondary }]}>
                <Text style={[styles.statNum, { color: theme.text }]}>
                  {formatCount(myArticles.length, locale)}
                </Text>{' '}
                {t('profile.articles')}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.menuList}>
              {menuItems.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.menuRow,
                    {
                      backgroundColor: pressed ? theme.backgroundElement : 'transparent',
                    },
                  ]}>
                  <AppIcon name={item.icon} size={22} color={theme.text} />
                  <Text style={[styles.menuLabel, { color: theme.text }]} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  )}
                </Pressable>
              ))}
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.quickComposeWrap}>
              <Pressable
                onPress={() => navigateAndClose(() => router.push('/compose'))}
                style={({ pressed }) => [
                  styles.composeBtn,
                  { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
                ]}>
                <AppIcon name="edit" size={16} color="#FFFFFF" />
                <Text style={styles.composeBtnText} numberOfLines={1}>
                  {t('compose.postAction')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <AppIcon name="database" size={14} color={theme.accent} />
              <Text style={[styles.statusText, { color: theme.textSecondary }]}>
                {dataSourceMode === 'supabase' ? t('drawer.supabaseConnected') : 'Mock Mode'}
              </Text>
            </View>
            <Text style={[styles.themeText, { color: theme.textSecondary }]}>
              {colorScheme === 'dark' ? t('settings.themeDark') : t('settings.themeLight')}
            </Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  edgeSensor: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 24,
    zIndex: 90,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
  },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 110,
    borderRightWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 16,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityBlock: {
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  displayName: {
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  handle: {
    fontSize: 14,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
  },
  statText: {
    fontSize: 13,
  },
  statNum: {
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 18,
  },
  menuList: {
    gap: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  menuLabel: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  quickComposeWrap: {
    marginTop: 2,
  },
  composeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 999,
  },
  composeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statusPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  themeText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
