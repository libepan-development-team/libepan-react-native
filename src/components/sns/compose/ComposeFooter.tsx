import { Pressable, StyleSheet, View } from 'react-native';

import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget } from '@/constants/theme';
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
  /** When set, shows the photo button; disabled at the photo cap / with a poll. */
  onAddPhotos?: () => void;
  photosDisabled?: boolean;
}

interface ToolbarButtonProps {
  icon: AppIconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

function ToolbarButton({ icon, label, onPress, disabled }: ToolbarButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.toolbarButton,
        {
          backgroundColor: pressed && !disabled ? theme.accentSoft : 'transparent',
          opacity: disabled ? 0.35 : 1,
          transform: [{ scale: pressed && !disabled ? Motion.pressedScale : 1 }],
        },
      ]}>
      <AppIcon name={icon} size={IconSize.medium} color={theme.accent} />
    </Pressable>
  );
}

/**
 * X-style composer toolbar sitting right above the keyboard: evenly
 * spaced action icons, a hairline divider, then the character ring.
 * Only real, working actions are shown — no disabled placeholders.
 */
export function ComposeFooter({ length, maxLength, onInsertToken, onAddPoll, onAddPhotos, photosDisabled }: ComposeFooterProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.footer, { borderTopColor: theme.border }]}>
      <View style={styles.toolbar}>
        {onAddPhotos && (
          <ToolbarButton
            icon="image"
            label={t('compose.addPhotos')}
            onPress={onAddPhotos}
            disabled={photosDisabled}
          />
        )}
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderTopWidth: Hairline,
    gap: Spacing.md,
  },
  toolbar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  toolbarButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: Hairline,
    alignSelf: 'stretch',
    marginVertical: Spacing.sm,
    opacity: 0.6,
  },
});
