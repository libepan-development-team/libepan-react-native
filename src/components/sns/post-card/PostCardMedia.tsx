import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      style={styles.mediaList}>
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
              <View
                style={[
                  styles.mediaGlow,
                  { backgroundColor: item.accentColors[1] },
                ]}
              />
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
    marginTop: 10,
    gap: 8,
  },
  mediaCard: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  mediaPlaceholder: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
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
    gap: 8,
  },
  mediaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mediaBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  mediaCaption: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
