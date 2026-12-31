import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { ARTICLE_COVER_THEMES } from '@/data/mockData';
import { useTranslation } from '@/i18n';

interface ArticleCoverPickerProps {
  coverColors: [string, string];
  onChange: (colors: [string, string]) => void;
}

export function ArticleCoverPicker({ coverColors, onChange }: ArticleCoverPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={[styles.coverStrip, { backgroundColor: coverColors[0] }]}>
      <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
      <View style={styles.coverMetaPill}>
        <AppIcon name="article" size={12} color="#FFFFFF" />
        <Text style={styles.coverMetaText} numberOfLines={1}>
          {t('editor.cover')}
        </Text>
      </View>
      <View style={styles.swatchRow}>
        {ARTICLE_COVER_THEMES.map((item) => {
          const active =
            item.colors[0] === coverColors[0] && item.colors[1] === coverColors[1];
          return (
            <Pressable
              key={item.id}
              onPress={() => onChange(item.colors)}
              accessibilityRole="button"
              accessibilityLabel={t('editor.coverColor', { color: item.id })}
              style={[
                styles.swatch,
                {
                  backgroundColor: item.colors[1],
                  borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
                  borderWidth: active ? 2.5 : 1,
                },
              ]}>
              {active && <AppIcon name="check" size={11} color="#FFFFFF" />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  coverStrip: {
    marginHorizontal: 16,
    marginTop: 14,
    height: 68,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -35,
    top: -45,
    width: 150,
    height: 150,
    borderRadius: 75,
    opacity: 0.42,
  },
  coverMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverMetaText: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
