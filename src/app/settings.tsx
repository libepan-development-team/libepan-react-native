import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { NativeSwitch } from '@/components/sns/NativeSwitch';
import { useAppSettings, type ThemePreference } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';

export default function SettingsScreen() {
  const theme = useTheme();
  const { currentUser, dataSourceMode } = useFeed();
  const {
    themePreference,
    setThemePreference,
    notificationSettings,
    setNotificationSetting,
    isPrivateAccount,
    setIsPrivateAccount,
  } = useAppSettings();
  const [logoutNotice, setLogoutNotice] = useState(false);

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="戻る"
            hitSlop={8}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
            <AppIcon name="back" size={22} color={theme.text} />
          </Pressable>
          <Text style={[styles.title, { color: theme.text }]}>設定</Text>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>アカウント</Text>
          <View style={[styles.card, { borderColor: theme.border }]}>
            {currentUser && (
              <View style={styles.accountRow}>
                <Avatar name={currentUser.displayName} color={currentUser.avatarColor} size={44} />
                <View style={styles.accountInfo}>
                  <Text style={[styles.accountName, { color: theme.text }]} numberOfLines={1}>
                    {currentUser.displayName}
                  </Text>
                  <Text style={{ color: theme.textSecondary }} numberOfLines={1}>
                    @{currentUser.handle}
                  </Text>
                </View>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/profile/edit')}
              style={({ pressed }) => [
                styles.linkRow,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <AppIcon name="edit" size={18} color={theme.text} />
              <Text style={[styles.linkLabel, { color: theme.text }]}>プロフィールを編集</Text>
              <AppIcon name="chevronRight" size={16} color={theme.textSecondary} />
            </Pressable>
          </View>

          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>表示</Text>
          <View style={[styles.card, { borderColor: theme.border }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Text style={[styles.settingLabel, { color: theme.text }]}>テーマ</Text>
                <Text style={[styles.settingDescription, { color: theme.textSecondary }]}>
                  アプリの配色を切り替えます
                </Text>
              </View>
            </View>
            <NativeSegmentedTabs<ThemePreference>
              items={[
                { id: 'system', label: 'システム' },
                { id: 'light', label: 'ライト' },
                { id: 'dark', label: 'ダーク' },
              ]}
              selectedId={themePreference}
              onSelect={setThemePreference}
            />
          </View>

          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>通知</Text>
          <View style={[styles.card, { borderColor: theme.border }]}>
            <ToggleRow
              label="いいね"
              description="投稿にいいねされたとき"
              value={notificationSettings.likes}
              onValueChange={(value) => setNotificationSetting('likes', value)}
            />
            <ToggleRow
              label="フォロー"
              description="新しくフォローされたとき"
              value={notificationSettings.follows}
              onValueChange={(value) => setNotificationSetting('follows', value)}
            />
            <ToggleRow
              label="メンション・返信"
              description="メンションや返信があったとき"
              value={notificationSettings.mentions}
              onValueChange={(value) => setNotificationSetting('mentions', value)}
            />
            <ToggleRow
              label="リポスト・引用"
              description="リポストや引用をされたとき"
              value={notificationSettings.reposts}
              onValueChange={(value) => setNotificationSetting('reposts', value)}
            />
          </View>

          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>プライバシー</Text>
          <View style={[styles.card, { borderColor: theme.border }]}>
            <ToggleRow
              label="非公開アカウント"
              description="承認したフォロワーだけが投稿を見られます"
              value={isPrivateAccount}
              onValueChange={setIsPrivateAccount}
            />
          </View>

          <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>アプリ情報</Text>
          <View style={[styles.card, { borderColor: theme.border }]}>
            <InfoRow label="バージョン" value={version} />
            <InfoRow
              label="データソース"
              value={dataSourceMode === 'supabase' ? 'Supabase' : 'Mock'}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setLogoutNotice(true)}
            style={({ pressed }) => [
              styles.logoutBtn,
              { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 },
            ]}>
            <Text style={[styles.logoutText, { color: theme.like }]}>ログアウト</Text>
          </Pressable>
          {logoutNotice && (
            <Text style={[styles.notice, { color: theme.textSecondary }]}>
              現在はモックモードのため、ログアウトはできません。
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

function ToggleRow({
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
    <View style={styles.settingRow}>
      <View style={styles.settingText}>
        <Text style={[styles.settingLabel, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.settingDescription, { color: theme.textSecondary }]}>
          {description}
        </Text>
      </View>
      <NativeSwitch value={value} onValueChange={onValueChange} />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.settingRow}>
      <Text style={[styles.settingLabel, { color: theme.text }]}>{label}</Text>
      <Text style={{ color: theme.textSecondary }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 19, fontWeight: '800' },
  body: { padding: 16, gap: 10, paddingBottom: 48 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 2,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  accountInfo: { flex: 1, minWidth: 0, gap: 2 },
  accountName: { fontSize: 16, fontWeight: '700' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderRadius: 10,
  },
  linkLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 10,
  },
  settingText: { flex: 1, minWidth: 0, gap: 2 },
  settingLabel: { fontSize: 15, fontWeight: '600' },
  settingDescription: { fontSize: 13, lineHeight: 18 },
  logoutBtn: {
    marginTop: 20,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutText: { fontSize: 15, fontWeight: '700' },
  notice: { fontSize: 13, textAlign: 'center', marginTop: 4 },
});
