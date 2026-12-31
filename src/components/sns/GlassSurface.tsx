import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * iOS-only Liquid Glass surface.
 *
 * Libepan keeps one visual language across Android, iOS, and Web, but the
 * glass material itself is intentionally not unified: iOS uses the native
 * Liquid Glass material, while Android and Web render the same shape with a
 * solid fallback color. Layout, radius, and content stay identical.
 * On Web the fallback additionally gets a real backdrop blur, so a
 * translucent `fallbackColor` (e.g. `theme.headerBg`) frosts whatever
 * scrolls underneath, matching the native material's behavior.
 */
let GlassView: typeof import('expo-glass-effect').GlassView | null = null;
let glassAvailable = false;

if (Platform.OS === 'ios') {
  try {
    // Guarded require: the native module is absent on older iOS builds and
    // in environments where it was not compiled in.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const glass = require('expo-glass-effect') as typeof import('expo-glass-effect');
    GlassView = glass.GlassView;
    glassAvailable = glass.isGlassEffectAPIAvailable() && glass.isLiquidGlassAvailable();
  } catch {
    GlassView = null;
    glassAvailable = false;
  }
}

export interface GlassSurfaceProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Tint applied to the iOS glass material. */
  tintColor?: string;
  /** Solid color used on Android, Web, and iOS without Liquid Glass. */
  fallbackColor: string;
  /** Enables the interactive glass response on iOS. Set once on mount. */
  interactive?: boolean;
  accessibilityLabel?: string;
}

/** Web-only frosted-glass blur; not part of React Native's ViewStyle. */
const webBackdropBlur =
  Platform.OS === 'web'
    ? ({ backdropFilter: 'blur(20px) saturate(180%)' } as ViewStyle)
    : null;

export function GlassSurface({
  children,
  style,
  tintColor,
  fallbackColor,
  interactive = false,
  accessibilityLabel,
}: GlassSurfaceProps) {
  if (GlassView && glassAvailable) {
    return (
      <GlassView
        accessibilityLabel={accessibilityLabel}
        glassEffectStyle="regular"
        isInteractive={interactive}
        tintColor={tintColor}
        style={style}>
        {children}
      </GlassView>
    );
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[style, { backgroundColor: fallbackColor }, webBackdropBlur]}>
      {children}
    </View>
  );
}
