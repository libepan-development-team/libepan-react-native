import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { Radius } from '@/constants/theme';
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
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
        <AppIcon name={current.icon} size={18} color={theme.accent} />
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
                  <View style={[styles.optionIcon, { backgroundColor: theme.accent }]}>
                    <AppIcon name={option.icon} size={20} color="#FFFFFF" />
                  </View>
                  <View style={styles.optionTextCol}>
                    <Text style={[styles.optionLabel, { color: theme.text }]}>
                      {t(option.labelKey)}
                    </Text>
                    <Text style={[styles.optionDesc, { color: theme.textSecondary }]}>
                      {t(option.descKey)}
                    </Text>
                  </View>
                  {selected && <AppIcon name="check" size={20} color={theme.accent} />}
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
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowText: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 4,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderRadius: Radius.medium,
  },
  optionIcon: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  optionDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
});
