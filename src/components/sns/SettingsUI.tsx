import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/sns/AppIcon';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { useTheme } from '@/hooks/use-theme';

export type SettingsSectionId =
  | 'account'
  | 'privacy'
  | 'notifications'
  | 'display'
  | 'language'
  | 'about';

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
  icon: AppIconName;
  /** Child item names, so searching for them surfaces this category. */
  keywords: string[];
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'account',
    label: 'アカウント',
    icon: 'person',
    keywords: ['プロフィールを編集', '表示名', 'ユーザー名', 'ログアウト'],
  },
  {
    id: 'privacy',
    label: 'プライバシーと安全',
    icon: 'shield',
    keywords: ['非公開アカウント', 'ミュート', 'ブロック'],
  },
  {
    id: 'notifications',
    label: '通知',
    icon: 'notifications',
    keywords: ['いいね', 'フォロー', 'メンション', '返信', 'リポスト', '引用'],
  },
  {
    id: 'display',
    label: '表示',
    icon: 'display',
    keywords: ['テーマ', 'ダークモード', 'ライトモード', '配色', 'アクセシビリティ'],
  },
  {
    id: 'language',
    label: '言語',
    icon: 'language',
    keywords: ['日本語', 'language'],
  },
  {
    id: 'about',
    label: 'Libepanについて',
    icon: 'info',
    keywords: ['バージョン', 'データソース', 'アプリ情報'],
  },
];

export function goBackFromSettings(fallback: '/' | '/settings' = '/') {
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
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="戻る"
        hitSlop={10}
        onPress={() => goBackFromSettings(backFallback)}
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
        <AppIcon name="chevronLeft" size={24} color={theme.text} />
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
  onPress,
}: {
  icon?: AppIconName;
  label: string;
  subtitle?: string;
  value?: string;
  destructive?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const labelColor = destructive ? theme.like : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && !disabled && { backgroundColor: theme.backgroundElement },
        disabled && styles.rowDisabled,
      ]}>
      {icon ? (
        <View style={styles.rowIcon}>
          <AppIcon name={icon} size={25} color={labelColor} />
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
      {onPress && !disabled ? (
        <AppIcon name="chevronRight" size={18} color={theme.textTertiary} />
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
      <Text style={[styles.rowLabel, styles.rowText, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: theme.textSecondary }]}>{value}</Text>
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
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 20,
    paddingVertical: 17,
  },
  rowDisabled: { opacity: 0.55 },
  rowIcon: {
    width: 28,
    alignItems: 'center',
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontSize: 17, fontWeight: '500' },
  rowSubtitle: { fontSize: 13, lineHeight: 18 },
  rowValue: { fontSize: 15, maxWidth: '45%' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
});
