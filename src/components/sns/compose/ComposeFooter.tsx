import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon } from '../AppIcon';

const QUICK_TAGS = ['#ReactNative', '#Expo', '#algorithm', '#Supabase', '#design'];

interface ComposeFooterProps {
  remaining: number;
  onAppendTag: (tag: string) => void;
  /** When set, shows the poll button (top-level posts without a poll yet). */
  onAddPoll?: () => void;
}

/** Poll button, quick-tag chips and the remaining-character counter. */
export function ComposeFooter({ remaining, onAppendTag, onAddPoll }: ComposeFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.footer, { borderTopColor: theme.border }]}>
      {onAddPoll && (
        <Pressable
          onPress={onAddPoll}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('poll.add')}
          style={({ pressed }) => [
            styles.pollButton,
            { backgroundColor: pressed ? theme.accentSoft : 'transparent' },
          ]}>
          <AppIcon name="poll" size={20} color={theme.accent} />
        </Pressable>
      )}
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
  pollButton: {
    padding: 6,
    borderRadius: 999,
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
