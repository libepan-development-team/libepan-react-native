import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0F1419',
    textSecondary: '#536471',
    textTertiary: '#6E767D',
    background: '#FFFFFF',
    backgroundElement: '#F7F9F9',
    backgroundSelected: '#EFF3F4',
    border: '#EFF3F4',
    borderStrong: '#CFD9DE',
    accent: '#1D9BF0',
    accentSoft: 'rgba(29, 155, 240, 0.12)',
    like: '#F91880',
    likeSoft: 'rgba(249, 24, 128, 0.12)',
    repost: '#00BA7C',
    repostSoft: 'rgba(0, 186, 124, 0.12)',
    warning: '#F59E0B',
    headerBg: 'rgba(255, 255, 255, 0.92)',
    inverseBg: '#0F1419',
    inverseText: '#FFFFFF',
    overlay: 'rgba(15, 20, 25, 0.48)',
  },
  dark: {
    text: '#E7E9EA',
    textSecondary: '#71767B',
    textTertiary: '#5C6166',
    background: '#000000',
    backgroundElement: '#16181C',
    backgroundSelected: '#202327',
    border: '#2F3336',
    borderStrong: '#3E4144',
    accent: '#1D9BF0',
    accentSoft: 'rgba(29, 155, 240, 0.16)',
    like: '#F91880',
    likeSoft: 'rgba(249, 24, 128, 0.16)',
    repost: '#00BA7C',
    repostSoft: 'rgba(0, 186, 124, 0.16)',
    warning: '#FBBF24',
    headerBg: 'rgba(0, 0, 0, 0.88)',
    inverseBg: '#EFF3F4',
    inverseText: '#0F1419',
    overlay: 'rgba(91, 112, 131, 0.4)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * NiPEK shape tokens. One scale for Android, iOS, and Web so silhouettes
 * match everywhere even though the glass material is iOS-only.
 */
export const Radius = {
  small: 8,
  medium: 14,
  large: 20,
  pill: 999,
} as const;

/**
 * NiPEK motion tokens ("quiet fluidity"). Durations in milliseconds.
 * Interaction feel still follows each OS; only timing is shared.
 */
export const Motion = {
  duration: {
    fast: 120,
    standard: 180,
    slow: 280,
  },
  pressedScale: 0.94,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 64, web: 0 }) ?? 0;
export const MaxContentWidth = 800;
export const TimelineMaxWidth = 620;
/** Web width at/above which the always-visible desktop sidebar replaces the drawer + tab rail. */
export const DesktopSidebarBreakpoint = 1024;
/** Web width at/above which an icon-only sidebar rail is shown instead of bottom tabs + drawer. */
export const SidebarRailBreakpoint = 768;
