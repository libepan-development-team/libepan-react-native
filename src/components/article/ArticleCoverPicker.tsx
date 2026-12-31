import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTranslation } from '@/i18n';

interface ArticleCoverPickerProps {
  coverColors: [string, string];
  onChange: (colors: [string, string]) => void;
}

/**
 * X-style full-bleed cover band. Libepan covers are color themes rather
 * than uploaded images, so the band shows the chosen colors and the
 * swatches along the bottom switch them with a tap.
 */
export function ArticleCoverPicker({ coverColors, onChange }: ArticleCoverPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={[styles.coverBand, { backgroundColor: coverColors[0] }]}>
      <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
      <View style={styles.coverCenter}>
        <AppIcon name="image" size={34} color="rgba(255,255,255,0.92)" />
        <Text style={styles.coverTitle}>{t('editor.chooseCover')}</Text>
        <Text style={styles.coverNote}>{t('editor.coverNote')}</Text>
      </View>
      <View style={styles.swatchRow}>
        {ARTICLE_COVER_THEMES.map((item) => {
          const active =
            item.colors[0] === coverColors[0] && item.colors[1] === coverColors[1];
          return (
            <Pressable
              key={item.id}
              onPress={() => onChange(item.colors)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t('editor.coverColor', { color: item.id })}
              style={[
                styles.swatch,
                {
                  backgroundColor: item.colors[1],
                  borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
                  borderWidth: active ? 2.5 : 1,
                },
              ]}>
              {active && <AppIcon name="check" size={12} color="#FFFFFF" />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  coverBand: {
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -70,
    top: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.42,
  },
  coverCenter: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 24,
  },
  coverTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  coverNote: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    textAlign: 'center',
  },
  swatchRow: {
    position: 'absolute',
    bottom: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
