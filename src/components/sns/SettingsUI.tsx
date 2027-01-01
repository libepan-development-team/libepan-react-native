import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LOCALE_INFO, useTranslation, type TranslationKey } from '@/i18n';

export type SettingsSectionId =
  | 'account'
  | 'accountCenter'
  | 'security'
  | 'privacy'
  | 'notifications'
  | 'display'
  | 'language'
  | 'about';

export interface SettingsSection {
  id: SettingsSectionId;
  /** Translation key for the category label; render with t(labelKey). */
  labelKey: TranslationKey;
  icon: AppIconName;
  /**
   * Child item names for search, kept in Japanese and English (plus every
   * language's native/English name for the language category) so search
   * matches regardless of the active UI language.
   */
  keywords: string[];
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'account',
    labelKey: 'settings.account',
    icon: 'person',
    keywords: [
      'アカウント',
      'プロフィールを編集',
      '表示名',
      'ユーザー名',
      'ログアウト',
      'account',
      'edit profile',
      'display name',
      'username',
      'log out',
      'logout',
    ],
  },
  {
    id: 'accountCenter',
    labelKey: 'account.center',
    icon: 'users',
    keywords: [
      'アカウントセンター',
      'Libepan ID',
      'プロフィールを切り替える',
      'プロフィールを作成',
      'プロフィールを削除',
      'メールアドレス',
      'パスワード',
      'account center',
      'libepan id',
      'switch profile',
      'create profile',
      'delete profile',
      'email',
      'password',
    ],
  },
  {
    id: 'security',
    labelKey: 'security.title',
    icon: 'shield',
    keywords: [
      'セキュリティ',
      'パスキー',
      '二要素認証',
      '認証アプリ',
      'パスワード',
      'security',
      'passkey',
      'two-factor',
      '2fa',
      'authenticator',
      'password',
    ],
  },
  {
    id: 'privacy',
    labelKey: 'settings.privacy',
    icon: 'shield',
    keywords: [
      'プライバシーと安全',
      'プライバシー',
      '非公開アカウント',
      'プロフィールの区分',
      '非公開',
      '公開',
      'クリエイター',
      'クリエイターハブ',
      'インサイト',
      'ミュート',
      'ブロック',
      '報告',
      '通報',
      'ミュート中のアカウント',
      'ブロック中のアカウント',
      '安全',
      'privacy and safety',
      'privacy',
      'safety',
      'private account',
      'profile mode',
      'private',
      'public',
      'creator',
      'creator hub',
      'insights',
      'analytics',
      'mute',
      'block',
      'report',
      'muted accounts',
      'blocked accounts',
      'safety',
    ],
  },
  {
    id: 'notifications',
    labelKey: 'settings.notifications',
    icon: 'notifications',
    keywords: [
      '通知',
      'いいね',
      'フォロー',
      'メンション',
      '返信',
      'リポスト',
      '引用',
      'notifications',
      'likes',
      'follows',
      'mentions',
      'replies',
      'reposts',
      'quotes',
    ],
  },
  {
    id: 'display',
    labelKey: 'settings.display',
    icon: 'display',
    keywords: [
      '表示',
      'テーマ',
      'ダークモード',
      'ライトモード',
      '配色',
      'アクセシビリティ',
      'display',
      'appearance',
      'theme',
      'dark mode',
      'light mode',
      'color scheme',
      'accessibility',
    ],
  },
  {
    id: 'language',
    labelKey: 'settings.language',
    icon: 'language',
    keywords: [
      '言語',
      'システムに従う',
      'language',
      'use system language',
      ...LOCALE_INFO.flatMap((info) => [info.nativeName, info.englishName]),
    ],
  },
  {
    id: 'about',
    labelKey: 'settings.about',
    icon: 'info',
    keywords: [
      'Libepanについて',
      'バージョン',
      'データソース',
      'アプリ情報',
      'about libepan',
      'about',
      'version',
      'data source',
      'app info',
    ],
  },
];

function goBackFromSettings(fallback: '/' | '/settings' = '/') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}

/** X-style settings header: chevron back button plus title (or search). */
export function SettingsHeader({
  title,
  backFallback,
  children,
}: {
  title?: string;
  backFallback?: '/' | '/settings';
  children?: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        hitSlop={10}
        onPress={() => goBackFromSettings(backFallback)}
        style={({ pressed }) => [styles.backButton, pressed && { opacity: Motion.pressedOpacity }]}>
        <AppIcon name="chevronLeft" size={IconSize.large} color={theme.text} />
      </Pressable>
      {title ? (
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** Clean list row: line icon, label, optional right value, light chevron. */
export function SettingsRow({
  icon,
  label,
  subtitle,
  value,
  destructive,
  disabled,
  selected,
  hideChevron,
  onPress,
}: {
  icon?: AppIconName;
  label: string;
  subtitle?: string;
  value?: string;
  destructive?: boolean;
  disabled?: boolean;
  /** Shows a checkmark instead of the chevron (e.g. language picker). */
  selected?: boolean;
  /** Suppresses the chevron for in-place selection rows. */
  hideChevron?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const labelColor = destructive ? theme.like : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled), selected: Boolean(selected) }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && !disabled && { backgroundColor: theme.backgroundSelected },
        disabled && styles.rowDisabled,
      ]}>
      {icon ? (
        <View
          style={[
            styles.rowIcon,
            { backgroundColor: destructive ? theme.likeSoft : theme.accentSoft },
          ]}>
          <AppIcon
            name={icon}
            size={IconSize.medium}
            color={destructive ? theme.like : theme.accent}
          />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: labelColor }]} numberOfLines={1}>
          {label}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.rowValue, { color: theme.textSecondary }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {selected ? (
        <AppIcon name="check" size={IconSize.medium} color={theme.accent} />
      ) : onPress && !disabled && !hideChevron ? (
        <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
      ) : null}
    </Pressable>
  );
}

export function SettingsToggleRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>{description}</Text>
      </View>
      <NativeSwitch value={value} onValueChange={onValueChange} />
    </View>
  );
}

export function SettingsInfoRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.toggleRow}>
      <Text style={[styles.rowLabel, styles.rowText, { color: theme.text }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.rowValue, { color: theme.textSecondary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function SettingsNote({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.note, { color: theme.textSecondary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  backButton: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    ...Typography.headline,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowDisabled: { opacity: 0.5 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, minWidth: 0, gap: Spacing.xxs },
  rowLabel: { ...Typography.headline, fontWeight: '500' },
  rowSubtitle: { ...Typography.footnote },
  rowValue: { ...Typography.callout, maxWidth: '45%', flexShrink: 1, textAlign: 'right' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  note: {
    ...Typography.footnote,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
});
