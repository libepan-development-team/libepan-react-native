import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const QUICK_TAGS = ['#ReactNative', '#Expo', '#algorithm', '#Supabase', '#design'];

interface ComposeFooterProps {
  remaining: number;
  onAppendTag: (tag: string) => void;
}

/** Quick-tag chips and the remaining-character counter. */
export function ComposeFooter({ remaining, onAppendTag }: ComposeFooterProps) {
  const theme = useTheme();

  return (
    <View style={[styles.footer, { borderTopColor: theme.border }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tagsRow}>
        {QUICK_TAGS.map((tag) => (
          <Pressable
            key={tag}
            onPress={() => onAppendTag(tag)}
            style={[styles.tagChip, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.tagChipText, { color: theme.accent }]}>{tag}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text
        style={[
          styles.counter,
          {
            color:
              remaining < 0
                ? theme.like
                : remaining <= 20
                  ? theme.warning
                  : theme.textSecondary,
          },
        ]}>
        {remaining}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  tagsRow: {
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  counter: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
