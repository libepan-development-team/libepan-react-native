import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthScreen } from '@/components/auth/AuthScreen';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { DesktopSidebar } from '@/components/sns/DesktopSidebar';
import { KeyboardShortcuts } from '@/components/sns/KeyboardShortcuts';
import { DesktopRightRail } from '@/components/sns/DesktopRightRail';
import { SideDrawer } from '@/components/sns/SideDrawer';
import { ToastHost } from '@/components/sns/Toast';
import {
  Colors,
  DesktopColumnGap,
  DesktopRightRailBreakpoint,
  DesktopRightRailWidth,
  DesktopSidebarBreakpoint,
  DesktopSidebarWidth,
  SidebarRailBreakpoint,
  TimelineMaxWidth,
} from '@/constants/theme';
import { AppSettingsProvider, useResolvedColorScheme } from '@/context/AppSettingsContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DrawerProvider } from '@/context/DrawerContext';
import { FeedProvider } from '@/context/FeedContext';
import { isDesktopModalRoute } from '@/utils/desktopLayout';

SplashScreen.preventAutoHideAsync();

function RootOverlayHost() {
  return <SideDrawer />;
}

export default function RootLayout() {
  return (
    <AppSettingsProvider>
      <AuthProvider>
        <ErrorBoundary>
          <RootLayoutInner />
        </ErrorBoundary>
      </AuthProvider>
    </AppSettingsProvider>
  );
}

function RootLayoutInner() {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const showDesktopSidebar = Platform.OS === 'web' && width >= SidebarRailBreakpoint;
  const showDesktopRightRail =
    Platform.OS === 'web' &&
    width >= DesktopRightRailBreakpoint &&
    !isDesktopModalRoute(pathname);
  const desktopRightRailInset = Math.max(
    0,
    (width -
      DesktopSidebarWidth -
      TimelineMaxWidth -
      DesktopColumnGap -
      DesktopRightRailWidth) /
      2
  );
  const colorScheme = useResolvedColorScheme();
  const isDark = colorScheme === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];
  const { mode: authMode, status: authStatus } = useAuth();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // Supabase mode: until signed in (and through step-up / onboarding)
  // only the auth screen exists. The feed tree is not mounted at all,
  // so there is no route around the gate.
  if (authMode === 'supabase' && authStatus !== 'ready') {
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AuthScreen />
      </GestureHandlerRootView>
    );
  }

  // `card` is react-navigation's chrome surface (headers / tab bars), so it
  // takes the translucent header material rather than the opaque page
  // background; `border` is its hairline separator.
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: palette.background,
      card: palette.headerBg,
      text: palette.text,
      border: palette.border,
      primary: palette.accent,
      notification: palette.accent,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.background }}>
      <ThemeProvider value={navigationTheme}>
        <FeedProvider>
          <DrawerProvider>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <View
              style={{ flex: 1, flexDirection: 'row', backgroundColor: palette.background }}>
              {showDesktopSidebar && (
                <DesktopSidebar collapsed={width < DesktopSidebarBreakpoint} />
              )}
              <View style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: palette.background },
                  }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="auth" />
                  <Stack.Screen name="profile/[id]" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="messages/index" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen
                    name="messages/[userId]"
                    options={{ animation: 'slide_from_right' }}
                  />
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
                    name="profile/new"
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
                  <Stack.Screen
                    name="fan-clubs/index"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="fan-clubs/[id]"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="fan-clubs/new"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                    }}
                  />
                  <Stack.Screen
                    name="libepedia/index"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="libepedia/[title]"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="libepedia/new"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                    }}
                  />
                  <Stack.Screen
                    name="libepedia/edit"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                    }}
                  />
                  <Stack.Screen
                    name="libepedia/history"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="libepedia/revision"
                    options={{ animation: 'slide_from_right' }}
                  />
                </Stack>
                {showDesktopRightRail && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      right: desktopRightRailInset,
                      width: DesktopRightRailWidth,
                      zIndex: 1,
                    }}>
                    <DesktopRightRail />
                  </View>
                )}
              </View>
            </View>
            <RootOverlayHost />
            <KeyboardShortcuts />
            <ToastHost />
          </DrawerProvider>
        </FeedProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
