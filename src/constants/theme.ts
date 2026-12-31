import '@/global.css';

import { Platform, StyleSheet } from 'react-native';

/**
 * NiPEK color tokens.
 *
 * Neutrals follow Apple's system-label logic (near-black label, muted
 * secondary/tertiary labels, hairline separators, grouped backgrounds)
 * instead of X's blue-grey ramp, so the app reads as its own product.
 * The accent is NiPEK jade (from the design-system draft: light #047857,
 * dark #34D399 — both ≥4.5:1 on their backgrounds), replacing X blue.
 */
export const Colors = {
  light: {
    text: '#14181A',
    textSecondary: '#5C666B',
    textTertiary: '#8A9499',
    background: '#FFFFFF',
    backgroundElement: '#F5F7F6',
    backgroundSelected: '#EBF0ED',
    border: '#E7EBE9',
    borderStrong: '#C9D2CD',
    accent: '#047857',
    accentSoft: 'rgba(4, 120, 87, 0.10)',
    like: '#E0245E',
    likeSoft: 'rgba(224, 36, 94, 0.10)',
    repost: '#0E9F6E',
    repostSoft: 'rgba(14, 159, 110, 0.10)',
    warning: '#B45309',
    headerBg: 'rgba(255, 255, 255, 0.82)',
    inverseBg: '#14181A',
    inverseText: '#FFFFFF',
    overlay: 'rgba(10, 14, 12, 0.44)',
  },
  dark: {
    text: '#F2F5F3',
    textSecondary: '#9AA5A0',
    textTertiary: '#6B7671',
    background: '#000000',
    backgroundElement: '#141716',
    backgroundSelected: '#1E2321',
    border: '#262B29',
    borderStrong: '#3A423E',
    accent: '#34D399',
    accentSoft: 'rgba(52, 211, 153, 0.14)',
    like: '#F43F7A',
    likeSoft: 'rgba(244, 63, 122, 0.14)',
    repost: '#2FD08C',
    repostSoft: 'rgba(47, 208, 140, 0.14)',
    warning: '#FBBF24',
    headerBg: 'rgba(0, 0, 0, 0.78)',
    inverseBg: '#F2F5F3',
    inverseText: '#14181A',
    overlay: 'rgba(70, 84, 78, 0.42)',
  },
} as const;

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

/**
 * NiPEK type scale, modeled on Apple's text styles: tight tracking on
 * large text, relaxed line height on body copy, tabular-friendly counts.
 * Spread into a Text style: `...Typography.body`.
 */
export const Typography = {
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', letterSpacing: -0.35 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400', letterSpacing: -0.1 },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: '600', letterSpacing: -0.1 },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: '400', letterSpacing: -0.1 },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '400', letterSpacing: -0.05 },
  subheadStrong: { fontSize: 14, lineHeight: 19, fontWeight: '600', letterSpacing: -0.05 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.1 },
  captionStrong: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.1 },
} as const;

/** 4pt spacing rhythm. Screen gutter is `lg` (16). */
export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

/**
 * NiPEK shape tokens. One scale for Android, iOS, and Web so silhouettes
 * match everywhere even though the glass material is iOS-only.
 */
export const Radius = {
  xsmall: 6,
  small: 10,
  medium: 16,
  large: 22,
  sheet: 28,
  pill: 999,
} as const;

/** Hairline separator width (1 physical pixel where possible). */
export const Hairline = StyleSheet.hairlineWidth;

/** Minimum comfortable touch target (Apple HIG: 44pt). */
export const TouchTarget = 44;

/** Icon sizes: inline with text, standard chrome, large/empty-state. */
export const IconSize = {
  small: 18,
  medium: 22,
  large: 26,
  xlarge: 34,
} as const;

/**
 * Elevation: soft, wide, low-opacity shadows (Apple-style) rather than
 * hard Material drops. `card` for floating surfaces, `sheet` for modals,
 * `menu` for anchored popovers.
 */
export const Elevation = {
  card: {
    shadowColor: '#0B1210',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  menu: {
    shadowColor: '#0B1210',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 8,
  },
  sheet: {
    shadowColor: '#0B1210',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 12,
  },
} as const;

/**
 * NiPEK motion tokens ("quiet fluidity"). Durations in milliseconds.
 * Interaction feel still follows each OS; only timing is shared.
 * Springs are tuned soft and slightly under-damped — present, never bouncy
 * for its own sake.
 */
export const Motion = {
  duration: {
    fast: 120,
    standard: 200,
    slow: 320,
  },
  easing: {
    /** Standard ease-out for entrances and state changes. */
    out: [0.22, 1, 0.36, 1] as const,
    /** Ease-in-out for elements moving within the screen. */
    inOut: [0.42, 0, 0.24, 1] as const,
  },
  spring: {
    /** Press feedback and small pops. */
    press: { damping: 22, stiffness: 420, mass: 0.7 },
    /** Sheets, cards, and larger surfaces settling into place. */
    settle: { damping: 28, stiffness: 260, mass: 0.9 },
  },
  pressedScale: 0.96,
  pressedOpacity: 0.72,
} as const;

export const TimelineMaxWidth = 620;
export const DesktopSidebarWidth = 264;
/** Web width at/above which the always-visible desktop sidebar replaces the drawer + tab rail. */
export const DesktopSidebarBreakpoint = 1024;
/** Web width at/above which an icon-only sidebar rail is shown instead of bottom tabs + drawer. */
export const SidebarRailBreakpoint = 768;
/** Web width at/above which the desktop timeline gains a contextual right rail. */
export const DesktopRightRailBreakpoint = 1280;
export const DesktopRightRailWidth = 340;
export const DesktopColumnGap = 24;
