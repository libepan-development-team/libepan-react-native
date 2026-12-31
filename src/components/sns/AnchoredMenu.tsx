import { type ReactNode, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import {
  Elevation,
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon, type AppIconName } from './AppIcon';

export interface AnchoredMenuItem {
  id: string;
  title: string;
  icon: AppIconName;
  destructive?: boolean;
  onPress: () => void;
}

export interface AnchoredMenuButtonProps {
  items: AnchoredMenuItem[];
  /** The trigger content (icon etc.); wrapped in a Pressable. */
  children: ReactNode;
  accessibilityLabel: string;
  /** Which edge of the trigger the menu aligns to. Default 'right'. */
  align?: 'left' | 'right';
  /** Preferred side; flips automatically when there is not enough room. */
  placement?: 'below' | 'above';
  hitSlop?: number;
}

interface AnchorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MENU_WIDTH = 248;
/** Above the 44pt HIG minimum so menu rows stay comfortable to hit. */
const ITEM_HEIGHT = 48;
const SCREEN_MARGIN: number = Spacing.sm;

/**
 * Dropdown menu rendered in a Modal so it always paints above list content.
 * The previous in-tree absolute dropdowns could end up underneath the post
 * body text on web (stacking contexts inside FlatList cells), making the
 * menu look transparent and unreadable. The surface here is fully opaque.
 */
export function AnchoredMenuButton({
  items,
  children,
  accessibilityLabel,
  align = 'right',
  placement = 'below',
  hitSlop = 8,
}: AnchoredMenuButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const triggerRef = useRef<{
    measureInWindow: (
      callback: (x: number, y: number, width: number, height: number) => void,
    ) => void;
  } | null>(null);
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);

  const open = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
    });
  };
  const close = () => setAnchor(null);

  const menuHeight = items.length * ITEM_HEIGHT + Spacing.md;
  let menuTop = 0;
  let menuLeft = SCREEN_MARGIN;
  if (anchor) {
    const belowTop = anchor.y + anchor.height + Spacing.xs;
    const aboveTop = anchor.y - menuHeight - Spacing.xs;
    const fitsBelow = belowTop + menuHeight <= windowHeight - SCREEN_MARGIN;
    const fitsAbove = aboveTop >= SCREEN_MARGIN;
    if (placement === 'below') {
      menuTop = fitsBelow || !fitsAbove ? belowTop : aboveTop;
    } else {
      menuTop = fitsAbove || !fitsBelow ? aboveTop : belowTop;
    }
    menuTop = Math.max(
      SCREEN_MARGIN,
      Math.min(menuTop, windowHeight - menuHeight - SCREEN_MARGIN),
    );
    const rawLeft = align === 'right' ? anchor.x + anchor.width - MENU_WIDTH : anchor.x;
    menuLeft = Math.max(
      SCREEN_MARGIN,
      Math.min(rawLeft, windowWidth - MENU_WIDTH - SCREEN_MARGIN),
    );
  }

  return (
    <>
      <View
        ref={(node) => {
          triggerRef.current = node;
        }}
        collapsable={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ expanded: anchor !== null }}
          hitSlop={hitSlop}
          onPress={open}
          style={({ pressed }) => pressed && styles.pressed}>
          {children}
        </Pressable>
      </View>
      <Modal
        visible={anchor !== null}
        transparent
        animationType="fade"
        onRequestClose={close}>
        <Pressable
          accessibilityLabel={t('nav.closeMenu')}
          style={styles.backdrop}
          onPress={close}>
          <Animated.View
            entering={FadeIn.duration(Motion.duration.fast)}
            style={[
              styles.menu,
              {
                top: menuTop,
                left: menuLeft,
                backgroundColor: theme.background,
                borderColor: theme.border,
              },
            ]}>
            {items.map((item, index) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  close();
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.item,
                  index > 0 && {
                    borderTopWidth: Hairline,
                    borderTopColor: theme.border,
                  },
                  pressed && { backgroundColor: theme.backgroundElement },
                ]}>
                <AppIcon
                  name={item.icon}
                  size={IconSize.small}
                  color={item.destructive ? theme.like : theme.text}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.itemText,
                    { color: item.destructive ? theme.like : theme.text },
                  ]}>
                  {item.title}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: Motion.pressedOpacity,
  },
  backdrop: {
    flex: 1,
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderWidth: Hairline,
    borderRadius: Radius.large,
    paddingVertical: Spacing.xs + 2,
    ...Elevation.menu,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    height: ITEM_HEIGHT,
    paddingHorizontal: Spacing.lg,
  },
  itemText: {
    ...Typography.body,
    flex: 1,
  },
});
