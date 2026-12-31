import { MenuView } from '@expo/ui/community/menu';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SidebarRailBreakpoint } from '@/constants/theme';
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
    web: Math.max(20, insets.bottom + 20),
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
            <AppIcon name="add" size={26} color="#FFFFFF" />
          </GlassSurface>
        </MenuView>
      </View>
    );
  }

  return (
    <>
      {open && (
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setOpen(false)}
        />
      )}

      <View style={[styles.anchor, { bottom: bottomOffset }]} pointerEvents="box-none">
        {open && (
          <View style={styles.menu}>
            <Pressable
              onPress={handleOpenArticle}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.menuLabel, { color: theme.text }]} numberOfLines={1}>
                {t('nav.writeArticle')}
              </Text>
              <View style={[styles.menuIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="article" size={18} color={theme.accent} />
              </View>
            </Pressable>

            <Pressable
              onPress={handleOpenPost}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.menuLabel, { color: theme.text }]} numberOfLines={1}>
                {t('compose.post')}
              </Text>
              <View style={[styles.menuIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="edit" size={18} color={theme.accent} />
              </View>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={() => setOpen((prev) => !prev)}
          accessibilityLabel={open ? t('compose.closeCreateMenu') : t('compose.create')}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: open ? theme.inverseBg : theme.accent,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}>
          <AppIcon
            name={open ? 'close' : 'add'}
            size={24}
            color={open ? theme.inverseText : '#FFFFFF'}
          />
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
    right: 18,
    alignItems: 'flex-end',
    gap: 12,
    zIndex: 30,
  },
  menu: {
    alignItems: 'flex-end',
    gap: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 6,
  },
});
