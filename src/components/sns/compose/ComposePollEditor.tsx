import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Radius } from '@/constants/theme';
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
        <AppIcon name="poll" size={17} color={theme.accent} />
        <Text style={[styles.title, { color: theme.text }]}>{t('poll.title')}</Text>
        <Pressable
          onPress={onRemovePoll}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('poll.remove')}
          style={styles.removeButton}>
          <AppIcon name="close" size={16} color={theme.textSecondary} />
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
                { color: option.trim() ? '#FFFFFF' : theme.textSecondary },
              ]}>
              {String.fromCharCode(65 + index)}
            </Text>
          </View>
          <View
            style={[
              styles.optionInputWrap,
              {
                borderColor: focusedIndex === index ? theme.accent : theme.borderStrong,
                borderWidth: focusedIndex === index ? 1.5 : 1,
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
          style={[styles.addOptionButton, { borderColor: theme.borderStrong }]}>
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
              style={[
                styles.durationChip,
                {
                  backgroundColor: selected ? theme.accent : theme.backgroundElement,
                  borderColor: selected ? theme.accent : theme.borderStrong,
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
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderRadius: Radius.large,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
  },
  removeButton: {
    padding: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  optionInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    paddingVertical: 10,
  },
  optionCounter: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  addOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.medium,
  },
  optionBadge: {
    width: 26,
    height: 26,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  addOptionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  durationLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
  durationChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
  },
});
