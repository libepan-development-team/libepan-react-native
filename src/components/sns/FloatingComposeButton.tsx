import { MenuView } from '@expo/ui/community/menu';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { useTranslation } from '@/i18n';

import { AppIcon } from './AppIcon';
import { GlassSurface } from './GlassSurface';

export function FloatingComposeButton() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [open, setOpen] = useState(false);

  // Wide web composes from the always-visible sidebar instead of a FAB.
  if (Platform.OS === 'web' && width >= SidebarRailBreakpoint) {
    return null;
  }

  // Give extra bottom clearance on iOS/Android so the FAB clears NativeTabs cleanly.
  const bottomOffset = Platform.select({
    ios: Math.max(insets.bottom + 68, 92),
    android: Math.max(insets.bottom + 82, 92),
    web: Math.max(Spacing.xl, insets.bottom + Spacing.xl),
    default: 84,
  });

  const handleOpenPost = () => {
    setOpen(false);
    router.push('/compose');
  };

  const handleOpenArticle = () => {
    setOpen(false);
    router.push('/article/new');
  };

  // On iOS/Android, use true native MenuView (SwiftUI Menu / Jetpack Compose DropdownMenu)
  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.anchor, { bottom: bottomOffset }]} pointerEvents="box-none">
        <MenuView
          actions={[
            {
              id: 'post',
              title: t('compose.post'),
              image: Platform.OS === 'ios' ? 'square.and.pencil' : undefined,
            },
            {
              id: 'article',
              title: t('nav.writeArticle'),
              image: Platform.OS === 'ios' ? 'doc.text' : undefined,
            },
          ]}
          onPressAction={({ nativeEvent }) => {
            if (nativeEvent.event === 'post') {
              router.push('/compose');
            } else if (nativeEvent.event === 'article') {
              router.push('/article/new');
            }
          }}>
          <GlassSurface
            accessibilityLabel={t('compose.create')}
            interactive
            tintColor={theme.accent}
            fallbackColor={theme.accent}
            style={styles.fab}>
            <AppIcon name="add" size={IconSize.large} color={theme.inverseText} />
          </GlassSurface>
        </MenuView>
      </View>
    );
  }

  return (
    <>
      {open && (
        <Pressable
          accessibilityLabel={t('compose.closeCreateMenu')}
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setOpen(false)}
        />
      )}

      <View style={[styles.anchor, { bottom: bottomOffset }]} pointerEvents="box-none">
        {open && (
          <Animated.View
            entering={FadeInDown.duration(Motion.duration.standard)}
            exiting={FadeOutDown.duration(Motion.duration.fast)}
            style={styles.menu}>
            <Pressable
              onPress={handleOpenArticle}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed ? theme.backgroundElement : theme.background,
                  borderColor: theme.border,
                  transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                },
              ]}>
              <Text style={[styles.menuLabel, { color: theme.text }]} numberOfLines={1}>
                {t('nav.writeArticle')}
              </Text>
              <View style={[styles.menuIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="article" size={IconSize.small} color={theme.accent} />
              </View>
            </Pressable>

            <Pressable
              onPress={handleOpenPost}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed ? theme.backgroundElement : theme.background,
                  borderColor: theme.border,
                  transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
                },
              ]}>
              <Text style={[styles.menuLabel, { color: theme.text }]} numberOfLines={1}>
                {t('compose.post')}
              </Text>
              <View style={[styles.menuIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="edit" size={IconSize.small} color={theme.accent} />
              </View>
            </Pressable>
          </Animated.View>
        )}

        <Pressable
          onPress={() => setOpen((prev) => !prev)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? t('compose.closeCreateMenu') : t('compose.create')}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: open ? theme.inverseBg : theme.accent,
              transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
            },
          ]}>
          <AppIcon name={open ? 'close' : 'add'} size={IconSize.large} color={theme.inverseText} />
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
  },
  anchor: {
    position: 'absolute',
    right: Spacing.lg,
    alignItems: 'flex-end',
    gap: Spacing.md,
    zIndex: 30,
  },
  menu: {
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget + 4,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
    ...Elevation.card,
  },
  menuLabel: {
    ...Typography.callout,
    fontWeight: '600',
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...Elevation.menu,
  },
});
