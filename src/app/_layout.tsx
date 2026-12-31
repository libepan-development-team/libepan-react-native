import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DesktopSidebar } from '@/components/sns/DesktopSidebar';
import { SideDrawer } from '@/components/sns/SideDrawer';
import { Colors, DesktopSidebarBreakpoint, SidebarRailBreakpoint } from '@/constants/theme';
import { AppSettingsProvider, useResolvedColorScheme } from '@/context/AppSettingsContext';
import { DrawerProvider } from '@/context/DrawerContext';
import { FeedProvider } from '@/context/FeedContext';

SplashScreen.preventAutoHideAsync();

function RootOverlayHost() {
  return <SideDrawer />;
}

export default function RootLayout() {
  return (
    <AppSettingsProvider>
      <RootLayoutInner />
    </AppSettingsProvider>
  );
}

function RootLayoutInner() {
  const { width } = useWindowDimensions();
  const showDesktopSidebar = Platform.OS === 'web' && width >= SidebarRailBreakpoint;
  const colorScheme = useResolvedColorScheme();
  const isDark = colorScheme === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  const navigationTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: palette.background,
          card: palette.background,
          text: palette.text,
          border: palette.border,
          primary: palette.accent,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: palette.background,
          card: palette.background,
          text: palette.text,
          border: palette.border,
          primary: palette.accent,
        },
      };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navigationTheme}>
        <FeedProvider>
          <DrawerProvider>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <View style={{ flex: 1, flexDirection: 'row' }}>
              {showDesktopSidebar && (
                <DesktopSidebar collapsed={width < DesktopSidebarBreakpoint} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: palette.background },
              }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="profile/[id]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="hashtag/[tag]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="video/[id]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen
                name="settings/[section]"
                options={{ animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="profile/[id]/connections"
                options={{ animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="profile/edit"
                options={{
                  presentation: 'modal',
                  animation: 'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="compose"
                options={{
                  presentation: 'modal',
                  animation: 'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="post/[id]"
                options={{
                  animation: 'slide_from_right',
                }}
              />
              <Stack.Screen
                name="article/new"
                options={{
                  presentation: 'modal',
                  animation: 'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="article/[id]"
                options={{
                  animation: 'slide_from_right',
                }}
              />
            </Stack>
              </View>
            </View>
            <RootOverlayHost />
          </DrawerProvider>
        </FeedProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
