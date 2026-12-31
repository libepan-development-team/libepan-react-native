import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import {
  isValidPollOptions,
  POLL_DURATION_HOURS,
  POLL_MAX_OPTIONS,
  POLL_OPTION_MAX_LENGTH,
} from '@/utils/poll';

import { AppIcon } from '../AppIcon';

interface ComposePollEditorProps {
  options: string[];
  onChangeOptions: (options: string[]) => void;
  durationHours: number;
  onChangeDurationHours: (hours: number) => void;
  onRemovePoll: () => void;
}

/** Poll builder inside the composer: 2–4 options plus a duration preset. */
export function ComposePollEditor({
  options,
  onChangeOptions,
  durationHours,
  onChangeDurationHours,
  onRemovePoll,
}: ComposePollEditorProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const valid = isValidPollOptions(options);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const updateOption = (index: number, value: string) => {
    onChangeOptions(options.map((option, i) => (i === index ? value : option)));
  };

  const durationLabel = (hours: number) =>
    hours < 24 ? t('poll.durationHours', { count: hours }) : t('poll.durationDays', { count: hours / 24 });

  return (
    <View style={[styles.container, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
      <View style={styles.headerRow}>
        <AppIcon name="poll" size={IconSize.small} color={theme.accent} />
        <Text style={[styles.title, { color: theme.text }]}>{t('poll.title')}</Text>
        <Pressable
          onPress={onRemovePoll}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('poll.remove')}
          style={({ pressed }) => [
            styles.removeButton,
            { backgroundColor: theme.backgroundSelected },
            pressed && { opacity: Motion.pressedOpacity },
          ]}>
          <AppIcon name="close" size={14} color={theme.textSecondary} />
        </Pressable>
      </View>

      {options.map((option, index) => (
        <View key={index} style={styles.optionRow}>
          <View
            style={[
              styles.optionBadge,
              {
                backgroundColor: option.trim() ? theme.accent : theme.backgroundSelected,
              },
            ]}>
            <Text
              style={[
                styles.optionBadgeText,
                { color: option.trim() ? theme.inverseText : theme.textSecondary },
              ]}>
              {String.fromCharCode(65 + index)}
            </Text>
          </View>
          <View
            style={[
              styles.optionInputWrap,
              {
                backgroundColor: theme.background,
                borderColor: focusedIndex === index ? theme.accent : 'transparent',
                borderWidth: 1,
              },
            ]}>
            <TextInput
              value={option}
              onChangeText={(value) => updateOption(index, value)}
              onFocus={() => setFocusedIndex(index)}
              onBlur={() => setFocusedIndex(null)}
              placeholder={t('poll.optionPlaceholder', { count: index + 1 })}
              placeholderTextColor={theme.textSecondary}
              style={[styles.optionInput, { color: theme.text }]}
              maxLength={POLL_OPTION_MAX_LENGTH}
              returnKeyType="next"
            />
            {option.length >= POLL_OPTION_MAX_LENGTH - 5 && (
              <Text
                style={[
                  styles.optionCounter,
                  {
                    color:
                      option.length >= POLL_OPTION_MAX_LENGTH
                        ? theme.like
                        : theme.textSecondary,
                  },
                ]}>
                {option.length}/{POLL_OPTION_MAX_LENGTH}
              </Text>
            )}
          </View>
          {options.length > 2 && (
            <Pressable
              onPress={() => onChangeOptions(options.filter((_, i) => i !== index))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('poll.removeOption', { count: index + 1 })}>
              <AppIcon name="close" size={16} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      ))}

      {options.length < POLL_MAX_OPTIONS && (
        <Pressable
          onPress={() => onChangeOptions([...options, ''])}
          accessibilityRole="button"
          accessibilityLabel={t('poll.addOption')}
          style={({ pressed }) => [
            styles.addOptionButton,
            { borderColor: theme.borderStrong },
            pressed && {
              backgroundColor: theme.accentSoft,
              transform: [{ scale: Motion.pressedScale }],
            },
          ]}>
          <AppIcon name="add" size={16} color={theme.accent} />
          <Text style={[styles.addOptionText, { color: theme.accent }]}>
            {t('poll.addOption')}
          </Text>
        </Pressable>
      )}

      <Text style={[styles.durationLabel, { color: theme.textSecondary }]}>
        {t('poll.duration')}
      </Text>
      <View style={styles.durationRow}>
        {POLL_DURATION_HOURS.map((hours) => {
          const selected = hours === durationHours;
          return (
            <Pressable
              key={hours}
              onPress={() => onChangeDurationHours(hours)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={durationLabel(hours)}
              style={({ pressed }) => [
                styles.durationChip,
                {
                  backgroundColor: selected ? theme.accent : theme.background,
                  borderColor: selected ? theme.accent : theme.borderStrong,
                },
                pressed && {
                  opacity: Motion.pressedOpacity,
                  transform: [{ scale: Motion.pressedScale }],
                },
              ]}>
              <Text
                style={[
                  styles.durationChipText,
                  { color: selected ? theme.inverseText : theme.text },
                ]}>
                {durationLabel(hours)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!valid && (
        <Text style={[styles.hint, { color: theme.warning }]}>{t('poll.invalidHint')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginLeft: 54,
    padding: Spacing.lg,
    gap: Spacing.md,
    borderWidth: Hairline,
    borderRadius: Radius.large,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    flex: 1,
    ...Typography.callout,
    fontWeight: '600',
  },
  removeButton: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  optionInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  optionInput: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
    paddingVertical: Spacing.md,
  },
  optionCounter: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  addOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.medium,
  },
  optionBadge: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBadgeText: {
    ...Typography.captionStrong,
  },
  addOptionText: {
    ...Typography.subheadStrong,
  },
  durationLabel: {
    ...Typography.footnote,
    fontWeight: '600',
    marginTop: Spacing.xxs,
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  durationChip: {
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
  durationChipText: {
    ...Typography.footnote,
    fontWeight: '600',
  },
  hint: {
    ...Typography.footnote,
  },
});
