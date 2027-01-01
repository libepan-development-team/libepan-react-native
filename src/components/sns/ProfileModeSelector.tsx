import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Hairline, IconSize, Motion, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { ProfileMode } from '@/types/sns';
import { PROFILE_MODES } from '@/utils/profileMode';

const MODE_META: Record<
  ProfileMode,
  { icon: AppIconName; labelKey: TranslationKey; hintKey: TranslationKey }
> = {
  private: {
    icon: 'lock',
    labelKey: 'settings.modePrivate',
    hintKey: 'settings.modePrivateHint',
  },
  public: {
    icon: 'language',
    labelKey: 'settings.modePublic',
    hintKey: 'settings.modePublicHint',
  },
  creator: {
    icon: 'insights',
    labelKey: 'settings.modeCreator',
    hintKey: 'settings.modeCreatorHint',
  },
};

/**
 * Three-way profile mode picker (private / public / creator), shared by
 * settings and profile creation. Plain rows with a checkmark — no frames.
 */
export function ProfileModeSelector({
  value,
  onChange,
}: {
  value: ProfileMode;
  onChange: (mode: ProfileMode) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View>
      {PROFILE_MODES.map((mode, index) => {
        const meta = MODE_META[mode];
        const selected = mode === value;
        return (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(meta.labelKey)}
            onPress={() => onChange(mode)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && {
                borderTopWidth: Hairline,
                borderTopColor: theme.border,
              },
              pressed && { backgroundColor: theme.backgroundElement },
              pressed && { opacity: Motion.pressedOpacity },
            ]}>
            <AppIcon
              name={meta.icon}
              size={IconSize.medium}
              color={selected ? theme.accent : theme.textSecondary}
            />
            <View style={styles.text}>
              <Text
                style={[
                  styles.label,
                  { color: theme.text, fontWeight: selected ? '700' : '500' },
                ]}>
                {t(meta.labelKey)}
              </Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>
                {t(meta.hintKey)}
              </Text>
            </View>
            {selected ? (
              <AppIcon name="check" size={IconSize.medium} color={theme.accent} />
            ) : (
              <View style={styles.checkSpacer} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  text: { flex: 1, minWidth: 0, gap: Spacing.xxs },
  label: { ...Typography.headline },
  hint: { ...Typography.footnote },
  checkSpacer: { width: IconSize.medium },
});
