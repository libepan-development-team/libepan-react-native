import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hairline, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { PostMedia } from '@/types/sns';

import { AppIcon } from '../AppIcon';

interface PostCardMediaProps {
  media: PostMedia[];
  onPress: () => void;
}

/** Attached media list; falls back to a styled preview card without a URL. */
export function PostCardMedia({ media, onPress }: PostCardMediaProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('post.openDetail')}
      onPress={onPress}
      style={({ pressed }) => [styles.mediaList, pressed && styles.mediaPressed]}>
      {media.map((item) => (
        <View
          key={item.id}
          style={[
            styles.mediaCard,
            {
              aspectRatio: item.aspectRatio,
              borderColor: theme.border,
              backgroundColor: item.accentColors[0],
            },
          ]}>
          {item.url ? (
            <Image
              source={{ uri: item.url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel={item.altText}
            />
          ) : (
            <View
              style={[
                styles.mediaPlaceholder,
                {
                  backgroundColor: item.accentColors[0],
                },
              ]}>
              <View style={[styles.mediaGlow, { backgroundColor: item.accentColors[1] }]} />
              <View style={styles.mediaOverlayContent}>
                <View style={styles.mediaBadge}>
                  {/* White on the colored placeholder in both schemes;
                      theme.inverseText is dark in dark mode. */}
                  <AppIcon name="layers" size={14} color="#FFFFFF" />
                  <Text style={styles.mediaBadgeText}>PREVIEW</Text>
                </View>
                <Text style={styles.mediaCaption}>{item.caption}</Text>
              </View>
            </View>
          )}
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mediaList: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  mediaPressed: {
    // Large surface: a whisper of scale/opacity, not the full button fade.
    opacity: 0.94,
    transform: [{ scale: 0.995 }],
  },
  mediaCard: {
    width: '100%',
    borderRadius: Radius.medium,
    overflow: 'hidden',
    borderWidth: Hairline,
  },
  mediaPlaceholder: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: Spacing.lg,
    overflow: 'hidden',
  },
  mediaGlow: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    opacity: 0.35,
  },
  mediaOverlayContent: {
    gap: Spacing.sm,
  },
  mediaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  mediaBadgeText: {
    // Eyebrow label on the placeholder art; white in both schemes.
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  mediaCaption: {
    color: '#FFFFFF',
    ...Typography.headline,
  },
});
