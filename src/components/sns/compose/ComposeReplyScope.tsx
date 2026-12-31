import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Elevation, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { ReplyScope } from '@/types/sns';

interface ScopeOption {
  scope: ReplyScope;
  icon: AppIconName;
  labelKey: TranslationKey;
  descKey: TranslationKey;
}

const OPTIONS: ScopeOption[] = [
  {
    scope: 'everyone',
    icon: 'language',
    labelKey: 'compose.replyScopeEveryone',
    descKey: 'compose.replyScopeEveryoneDesc',
  },
  {
    scope: 'following',
    icon: 'person',
    labelKey: 'compose.replyScopeFollowing',
    descKey: 'compose.replyScopeFollowingDesc',
  },
  {
    scope: 'verified',
    icon: 'verified',
    labelKey: 'compose.replyScopeVerified',
    descKey: 'compose.replyScopeVerifiedDesc',
  },
];

interface ComposeReplyScopeProps {
  value: ReplyScope;
  onChange: (scope: ReplyScope) => void;
}

/**
 * X-style "who can reply" row above the toolbar. Tapping opens a bottom
 * sheet to pick everyone / accounts you follow / verified accounts.
 */
export function ComposeReplyScope({ value, onChange }: ComposeReplyScopeProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [sheetVisible, setSheetVisible] = useState(false);
  const current = OPTIONS.find((option) => option.scope === value) ?? OPTIONS[0];

  return (
    <>
      <Pressable
        onPress={() => setSheetVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={t('compose.replyScopeTitle')}
        style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressedOpacity : 1 }]}>
        <AppIcon name={current.icon} size={IconSize.small} color={theme.accent} />
        <Text style={[styles.rowText, { color: theme.accent }]} numberOfLines={1}>
          {t(current.labelKey)}
        </Text>
      </Pressable>

      <Modal
        visible={sheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSheetVisible(false)}>
        <Pressable
          style={[styles.scrim, { backgroundColor: theme.overlay }]}
          onPress={() => setSheetVisible(false)}
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.background }]}
            onPress={() => undefined}>
            <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
            <Text style={[styles.title, { color: theme.text }]}>
              {t('compose.replyScopeTitle')}
            </Text>
            <Text style={[styles.message, { color: theme.textSecondary }]}>
              {t('compose.replyScopeMessage')}
            </Text>

            {OPTIONS.map((option) => {
              const selected = option.scope === value;
              return (
                <Pressable
                  key={option.scope}
                  onPress={() => {
                    onChange(option.scope);
                    setSheetVisible(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(option.labelKey)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' },
                  ]}>
                  <View
                    style={[
                      styles.optionIcon,
                      { backgroundColor: selected ? theme.accent : theme.accentSoft },
                    ]}>
                    <AppIcon
                      name={option.icon}
                      size={IconSize.small}
                      color={selected ? theme.inverseText : theme.accent}
                    />
                  </View>
                  <View style={styles.optionTextCol}>
                    <Text style={[styles.optionLabel, { color: theme.text }]}>
                      {t(option.labelKey)}
                    </Text>
                    <Text style={[styles.optionDesc, { color: theme.textSecondary }]}>
                      {t(option.descKey)}
                    </Text>
                  </View>
                  {selected && <AppIcon name="check" size={IconSize.medium} color={theme.accent} />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.lg,
  },
  rowText: {
    ...Typography.subheadStrong,
    flexShrink: 1,
  },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    ...Elevation.sheet,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xs,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.headline,
  },
  message: {
    ...Typography.subhead,
    marginBottom: Spacing.md,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 64,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    marginHorizontal: -Spacing.sm,
    borderRadius: Radius.large,
  },
  optionIcon: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  optionLabel: {
    ...Typography.callout,
    fontWeight: '600',
  },
  optionDesc: {
    ...Typography.footnote,
  },
});
