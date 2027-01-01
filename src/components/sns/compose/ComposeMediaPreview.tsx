import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { Hairline, Motion, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { PostMedia } from '@/types/sns';

import { AppIcon } from '../AppIcon';

/** X-style cap: up to four photos per post. */
export const COMPOSE_MAX_PHOTOS = 4;
export const ALT_TEXT_MAX_LENGTH = 1000;

interface ComposeMediaPreviewProps {
  media: PostMedia[];
  onChangeMedia: (media: PostMedia[]) => void;
}

/**
 * Attached-photo preview in the composer, laid out the way the post will
 * render (1 full-width, 2 side by side, 3 = tall + stacked pair, 4 = 2×2).
 * Each photo can be removed, and the ALT badge opens an alt-text field for
 * that photo (filled badge once alt text exists, like X/Bluesky).
 */
export function ComposeMediaPreview({ media, onChangeMedia }: ComposeMediaPreviewProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [altEditingId, setAltEditingId] = useState<string | null>(null);

  if (media.length === 0) return null;

  const removePhoto = (id: string) => {
    if (altEditingId === id) setAltEditingId(null);
    onChangeMedia(media.filter((item) => item.id !== id));
  };

  const updateAltText = (id: string, altText: string) => {
    onChangeMedia(media.map((item) => (item.id === id ? { ...item, altText } : item)));
  };

  const renderCell = (item: PostMedia) => {
    const hasAlt = item.altText.trim().length > 0;
    return (
      <Animated.View
        key={item.id}
        entering={reducedMotion ? undefined : FadeIn.duration(Motion.duration.standard)}
        style={[styles.cell, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
        <Image
          source={{ uri: item.url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel={hasAlt ? item.altText : undefined}
        />
        <Pressable
          onPress={() => removePhoto(item.id)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('compose.removePhoto')}
          style={({ pressed }) => [
            styles.removeButton,
            { transform: [{ scale: pressed ? Motion.pressedScale : 1 }] },
          ]}>
          <AppIcon name="close" size={14} color="#FFFFFF" />
        </Pressable>
        <Pressable
          onPress={() => setAltEditingId(altEditingId === item.id ? null : item.id)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('compose.addAltText')}
          accessibilityState={{ selected: altEditingId === item.id }}
          style={({ pressed }) => [
            styles.altBadge,
            {
              // Dark scrim in both schemes so it reads on any photo; the
              // accent fill marks "alt text written" at a glance.
              backgroundColor: hasAlt ? theme.accent : 'rgba(0,0,0,0.65)',
              transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
            },
          ]}>
          <Text style={[styles.altBadgeText, { color: hasAlt ? theme.inverseText : '#FFFFFF' }]}>
            ALT
          </Text>
        </Pressable>
      </Animated.View>
    );
  };

  const altEditingItem = media.find((item) => item.id === altEditingId) ?? null;

  return (
    <View style={styles.container}>
      {media.length === 1 ? (
        <View style={{ aspectRatio: clampAspect(media[0].aspectRatio), ...styles.singleRow }}>
          {renderCell(media[0])}
        </View>
      ) : media.length === 2 ? (
        <View style={[styles.row, styles.gridAspect]}>
          {media.map(renderCell)}
        </View>
      ) : media.length === 3 ? (
        <View style={[styles.row, styles.gridAspect]}>
          {renderCell(media[0])}
          <View style={styles.column}>{media.slice(1).map(renderCell)}</View>
        </View>
      ) : (
        <View style={[styles.column, styles.gridAspect]}>
          <View style={styles.row}>{media.slice(0, 2).map(renderCell)}</View>
          <View style={styles.row}>{media.slice(2, 4).map(renderCell)}</View>
        </View>
      )}

      {altEditingItem && (
        <View
          style={[
            styles.altEditor,
            { borderColor: theme.border, backgroundColor: theme.backgroundElement },
          ]}>
          <TextInput
            value={altEditingItem.altText}
            onChangeText={(value) => updateAltText(altEditingItem.id, value)}
            placeholder={t('compose.altTextPlaceholder')}
            placeholderTextColor={theme.textTertiary}
            selectionColor={theme.accent}
            style={[styles.altInput, { color: theme.text }]}
            multiline
            autoFocus
            maxLength={ALT_TEXT_MAX_LENGTH}
            accessibilityLabel={t('compose.addAltText')}
          />
          <Text style={[styles.altCount, { color: theme.textTertiary }]}>
            {altEditingItem.altText.length} / {ALT_TEXT_MAX_LENGTH}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Keep a single photo from taking over the composer (X crops similarly). */
function clampAspect(aspectRatio: number): number {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) return 16 / 10;
  return Math.min(Math.max(aspectRatio, 4 / 5), 16 / 9);
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  singleRow: {
    flexDirection: 'row',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    gap: 2,
  },
  column: {
    flex: 1,
    flexDirection: 'column',
    gap: 2,
  },
  gridAspect: {
    aspectRatio: 16 / 10,
  },
  cell: {
    flex: 1,
    borderRadius: Radius.medium,
    overflow: 'hidden',
    borderWidth: Hairline,
  },
  removeButton: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    // Scrim over arbitrary photos: dark in both schemes.
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  altBadge: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.xsmall,
  },
  altBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  altEditor: {
    borderWidth: Hairline,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  altInput: {
    ...Typography.callout,
    minHeight: 44,
    textAlignVertical: 'top',
  },
  altCount: {
    ...Typography.caption,
    alignSelf: 'flex-end',
  },
});
