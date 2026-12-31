import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon, type AppIconName } from '../AppIcon';
import { CharacterRing } from './CharacterRing';

const QUICK_TAGS = ['#ReactNative', '#Expo', '#algorithm', '#Supabase', '#design'];

interface ComposeFooterProps {
  /** Characters used so far (drives the ring). */
  length: number;
  maxLength: number;
  onAppendTag: (tag: string) => void;
  /** Insert a literal token ('#' / '@') at the cursor to start completion. */
  onInsertToken: (token: '#' | '@') => void;
  /** When set, shows the poll button (top-level posts without a poll yet). */
  onAddPoll?: () => void;
}

interface ToolbarButtonProps {
  icon: AppIconName;
  label: string;
  onPress: () => void;
}

function ToolbarButton({ icon, label, onPress }: ToolbarButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.toolbarButton,
        {
          backgroundColor: pressed ? theme.accentSoft : 'transparent',
          transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
        },
      ]}>
      <AppIcon name={icon} size={20} color={theme.accent} />
    </Pressable>
  );
}

/**
 * Composer toolbar: insert actions (hashtag / mention / poll), quick-tag
 * chips, and the remaining-character ring. Only real, working actions are
 * shown — no disabled placeholders for future features.
 */
export function ComposeFooter({
  length,
  maxLength,
  onAppendTag,
  onInsertToken,
  onAddPoll,
}: ComposeFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.footer, { borderTopColor: theme.border }]}>
      <View style={styles.toolbar}>
        <ToolbarButton
          icon="tag"
          label={t('compose.insertHashtag')}
          onPress={() => onInsertToken('#')}
        />
        <ToolbarButton
          icon="mention"
          label={t('compose.insertMention')}
          onPress={() => onInsertToken('@')}
        />
        {onAddPoll && (
          <ToolbarButton icon="poll" label={t('poll.add')} onPress={onAddPoll} />
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tagsScroll}
        contentContainerStyle={styles.tagsRow}>
        {QUICK_TAGS.map((tag) => (
          <Pressable
            key={tag}
            onPress={() => onAppendTag(tag)}
            accessibilityRole="button"
            accessibilityLabel={t('compose.completeHashtag', { tag: tag.slice(1) })}
            style={({ pressed }) => [
              styles.tagChip,
              {
                backgroundColor: theme.accentSoft,
                opacity: pressed ? 0.75 : 1,
                transform: [{ scale: pressed ? Motion.pressedScale : 1 }],
              },
            ]}>
            <Text style={[styles.tagChipText, { color: theme.accent }]}>{tag}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={[styles.divider, { backgroundColor: theme.borderStrong }]} />
      <CharacterRing length={length} maxLength={maxLength} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
    minHeight: 52,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  toolbarButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsScroll: {
    flex: 1,
  },
  tagsRow: {
    gap: 8,
    alignItems: 'center',
    paddingRight: 4,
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
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 4,
    opacity: 0.6,
  },
});
