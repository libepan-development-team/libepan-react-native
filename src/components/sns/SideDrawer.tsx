import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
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
  Easing,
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
import {
  Elevation,
  Hairline,
  IconSize,
  Motion,
  Radius,
  SidebarRailBreakpoint,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatCount } from '@/utils/format';
import { resolveProfileMode } from '@/utils/profileMode';

import { AppIcon, type AppIconName } from './AppIcon';
import { Avatar } from './Avatar';
import { NAV_DESTINATIONS, unreadBadge, type NavDestinationId } from './navDestinations';
import { ProfileSwitcherSheet } from './ProfileSwitcherSheet';

interface MenuItemSpec {
  id: string;
  label: string;
  icon: AppIconName;
  activeIcon?: AppIconName;
  active: boolean;
  badge?: string;
  onPress: () => void;
}

const SPRING_CONFIG = Motion.spring.settle;
const CLOSE_TIMING = {
  duration: Motion.duration.standard,
  easing: Easing.bezier(...Motion.easing.out),
};

export function SideDrawer() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const colorScheme = useResolvedColorScheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isOpen, openDrawer, closeDrawer } = useDrawer();
  const { currentUser, myArticles, unreadNotificationsCount, unreadMessagesCount, dataSourceMode } =
    useFeed();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const pathname = usePathname();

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
        progress.set(withTiming(0, CLOSE_TIMING));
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
        progress.set(withTiming(0, CLOSE_TIMING));
        scheduleOnRN(closeDrawer);
      } else {
        progress.set(withSpring(1, SPRING_CONFIG));
      }
    });

  useEffect(() => {
    progress.set(isOpen ? withSpring(1, SPRING_CONFIG) : withTiming(0, CLOSE_TIMING));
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

  const isCreator = resolveProfileMode(currentUser) === 'creator';
  const menuOrder: { id: NavDestinationId; labelKey?: TranslationKey }[] = [
    { id: 'profile' },
    { id: 'article' },
    { id: 'bookmarks' },
    { id: 'fanClubs' },
    { id: 'libepedia' },
    ...(isCreator ? [{ id: 'creatorHub' as NavDestinationId }] : []),
    { id: 'explore', labelKey: 'nav.searchTrends' },
    { id: 'settings' },
    { id: 'notifications' },
    { id: 'messages' },
  ];
  const menuItems: MenuItemSpec[] = menuOrder.map(({ id, labelKey }) => {
    const dest = NAV_DESTINATIONS[id];
    return {
      // The drawer historically used 'articles' as this row's key.
      id: id === 'article' ? 'articles' : dest.id,
      label: t(labelKey ?? dest.labelKey),
      icon: dest.icon,
      activeIcon: dest.activeIcon,
      active: dest.isActive(pathname),
      badge:
        id === 'notifications'
          ? unreadBadge(unreadNotificationsCount)
          : id === 'messages'
            ? unreadBadge(unreadMessagesCount)
            : undefined,
      onPress: () => navigateAndClose(dest.navigate),
    };
  });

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
              paddingTop: Math.max(insets.top, Spacing.lg),
              paddingBottom: Math.max(insets.bottom, Spacing.lg),
            },
            drawerPanelStyle,
          ]}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            <View style={styles.topRow}>
              <Pressable
                onPress={() => navigateAndClose(() => router.push('/profile'))}
                accessibilityLabel={t('nav.openProfile')}
                style={({ pressed }) => pressed && { opacity: Motion.pressedOpacity }}>
                <Avatar
                  name={currentUser?.displayName ?? 'L'}
                  color={currentUser?.avatarColor ?? theme.accent} uri={currentUser?.avatarUrl}
                  size={46}
                />
              </Pressable>

              <View style={styles.topRowActions}>
              <Pressable
                onPress={() => setSwitcherOpen(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('account.switchProfile')}
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: theme.backgroundElement,
                    opacity: pressed ? Motion.pressedOpacity : 1,
                    transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                  },
                ]}>
                <AppIcon name="switchProfile" size={IconSize.small} color={theme.textSecondary} />
              </Pressable>

              <Pressable
                onPress={closeDrawer}
                hitSlop={10}
                accessibilityLabel={t('nav.closeSidebar')}
                style={({ pressed }) => [
                  styles.closeBtn,
                  {
                    backgroundColor: theme.backgroundElement,
                    opacity: pressed ? Motion.pressedOpacity : 1,
                    transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                  },
                ]}>
                <AppIcon name="close" size={IconSize.small} color={theme.textSecondary} />
              </Pressable>
              </View>
            </View>

            <Pressable
              onPress={() => navigateAndClose(() => router.push('/profile'))}
              style={({ pressed }) => [
                styles.identityBlock,
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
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
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: item.active }}
                  style={({ pressed }) => [
                    styles.menuRow,
                    {
                      backgroundColor: item.active
                        ? theme.accentSoft
                        : pressed
                          ? theme.backgroundElement
                          : 'transparent',
                      opacity: pressed ? Motion.pressedOpacity : 1,
                    },
                  ]}>
                  <AppIcon
                    name={item.active && item.activeIcon ? item.activeIcon : item.icon}
                    size={IconSize.medium}
                    color={item.active ? theme.accent : theme.text}
                  />
                  <Text
                    style={[
                      styles.menuLabel,
                      {
                        color: item.active ? theme.accent : theme.text,
                        fontWeight: item.active ? '700' : '600',
                      },
                    ]}
                    numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                      <Text style={[styles.badgeText, { color: theme.inverseText }]}>
                        {item.badge}
                      </Text>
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
                  {
                    backgroundColor: theme.accent,
                    transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                  },
                ]}>
                <AppIcon name="edit" size={IconSize.small} color={theme.inverseText} />
                <Text
                  style={[styles.composeBtnText, { color: theme.inverseText }]}
                  numberOfLines={1}>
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

      {/* Must stay outside GestureDetector: it accepts exactly one child,
          and a second child crashes the whole app on narrow screens. */}
      <ProfileSwitcherSheet visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  topRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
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
    borderRightWidth: Hairline,
    ...Elevation.sheet,
    // The sheet shadow points up; the drawer casts sideways instead.
    shadowOffset: { width: 6, height: 0 },
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityBlock: {
    gap: Spacing.xxs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    ...Typography.headline,
    fontWeight: '700',
    flexShrink: 1,
  },
  handle: {
    ...Typography.subhead,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  statText: {
    ...Typography.footnote,
  },
  statNum: {
    fontWeight: '600',
  },
  divider: {
    height: Hairline,
    marginVertical: Spacing.lg,
  },
  menuList: {
    gap: Spacing.xxs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 52,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
  },
  menuLabel: {
    ...Typography.headline,
    flex: 1,
  },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: Spacing.xs + 2,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    ...Typography.captionStrong,
  },
  quickComposeWrap: {
    marginTop: Spacing.xxs,
  },
  composeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: TouchTarget + 4,
    borderRadius: Radius.pill,
    ...Elevation.card,
  },
  composeBtnText: {
    ...Typography.headline,
    fontWeight: '700',
    flexShrink: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: Hairline,
  },
  statusPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
  },
  statusText: {
    ...Typography.captionStrong,
    flexShrink: 1,
  },
  themeText: {
    ...Typography.caption,
  },
});
