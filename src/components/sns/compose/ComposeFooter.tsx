import { Pressable, StyleSheet, View } from 'react-native';

import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

import { AppIcon, type AppIconName } from '../AppIcon';
import { CharacterRing } from './CharacterRing';

interface ComposeFooterProps {
  /** Characters used so far (drives the ring). */
  length: number;
  maxLength: number;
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
      <AppIcon name={icon} size={22} color={theme.accent} />
    </Pressable>
  );
}

/**
 * X-style composer toolbar sitting right above the keyboard: evenly
 * spaced action icons, a hairline divider, then the character ring.
 * Only real, working actions are shown — no disabled placeholders.
 */
export function ComposeFooter({ length, maxLength, onInsertToken, onAddPoll }: ComposeFooterProps) {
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
        {onAddPoll && <ToolbarButton icon="poll" label={t('poll.add')} onPress={onAddPoll} />}
      </View>

      <View style={[styles.divider, { backgroundColor: theme.borderStrong }]} />
      <CharacterRing length={length} maxLength={maxLength} />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 14,
    minHeight: 50,
  },
  toolbar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  toolbarButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 6,
    opacity: 0.6,
  },
});
