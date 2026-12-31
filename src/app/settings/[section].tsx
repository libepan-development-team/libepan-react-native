import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import {
  SETTINGS_SECTIONS,
  SettingsHeader,
  SettingsInfoRow,
  SettingsNote,
  SettingsRow,
  SettingsToggleRow,
  type SettingsSectionId,
} from '@/components/sns/SettingsUI';
import { useAppSettings, type ThemePreference } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';

export default function SettingsSectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const meta = SETTINGS_SECTIONS.find((item) => item.id === section);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <SettingsHeader title={meta?.label ?? '設定'} backFallback="/settings" />
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {meta ? (
            <SectionBody section={meta.id} />
          ) : (
            <SettingsNote>この設定カテゴリは見つかりませんでした。</SettingsNote>
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

function SectionBody({ section }: { section: SettingsSectionId }) {
  switch (section) {
    case 'account':
      return <AccountSection />;
    case 'privacy':
      return <PrivacySection />;
    case 'notifications':
      return <NotificationsSection />;
    case 'display':
      return <DisplaySection />;
    case 'language':
      return <LanguageSection />;
    case 'about':
      return <AboutSection />;
  }
}

function AccountSection() {
  const theme = useTheme();
  const { currentUser } = useFeed();
  const [logoutNotice, setLogoutNotice] = useState(false);

  return (
    <>
      {currentUser && (
        <View style={styles.accountRow}>
          <Avatar name={currentUser.displayName} color={currentUser.avatarColor} size={48} />
          <View style={styles.accountInfo}>
            <Text style={[styles.accountName, { color: theme.text }]} numberOfLines={1}>
              {currentUser.displayName}
            </Text>
            <Text style={[styles.accountHandle, { color: theme.textSecondary }]} numberOfLines={1}>
              @{currentUser.handle}
            </Text>
          </View>
        </View>
      )}
      <SettingsRow
        icon="edit"
        label="プロフィールを編集"
        onPress={() => router.push('/profile/edit')}
      />
      <SettingsRow
        icon="logout"
        label="ログアウト"
        destructive
        onPress={() => setLogoutNotice(true)}
      />
      {logoutNotice && (
        <SettingsNote>現在はモックモードのため、ログアウトはできません。</SettingsNote>
      )}
    </>
  );
}

function PrivacySection() {
  const { isPrivateAccount, setIsPrivateAccount } = useAppSettings();
  return (
    <>
      <SettingsToggleRow
        label="非公開アカウント"
        description="承認したフォロワーだけが投稿を見られます"
        value={isPrivateAccount}
        onValueChange={setIsPrivateAccount}
      />
      <SettingsRow icon="mute" label="ミュート" value="近日" disabled />
      <SettingsRow icon="block" label="ブロック" value="近日" disabled />
    </>
  );
}

function NotificationsSection() {
  const { notificationSettings, setNotificationSetting } = useAppSettings();
  return (
    <>
      <SettingsToggleRow
        label="いいね"
        description="投稿にいいねされたとき"
        value={notificationSettings.likes}
        onValueChange={(value) => setNotificationSetting('likes', value)}
      />
      <SettingsToggleRow
        label="フォロー"
        description="新しくフォローされたとき"
        value={notificationSettings.follows}
        onValueChange={(value) => setNotificationSetting('follows', value)}
      />
      <SettingsToggleRow
        label="メンション・返信"
        description="メンションや返信があったとき"
        value={notificationSettings.mentions}
        onValueChange={(value) => setNotificationSetting('mentions', value)}
      />
      <SettingsToggleRow
        label="リポスト・引用"
        description="リポストや引用をされたとき"
        value={notificationSettings.reposts}
        onValueChange={(value) => setNotificationSetting('reposts', value)}
      />
    </>
  );
}

function DisplaySection() {
  const theme = useTheme();
  const { themePreference, setThemePreference } = useAppSettings();
  return (
    <>
      <View style={styles.block}>
        <Text style={[styles.blockLabel, { color: theme.text }]}>テーマ</Text>
        <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
          アプリの配色を切り替えます
        </Text>
        <View style={styles.segmented}>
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
      </View>
    </>
  );
}

function LanguageSection() {
  const theme = useTheme();
  return (
    <>
      <View style={styles.languageRow}>
        <Text style={[styles.languageLabel, { color: theme.text }]}>日本語</Text>
        <AppIcon name="check" size={20} color={theme.accent} />
      </View>
      <SettingsNote>現在は日本語のみに対応しています。</SettingsNote>
    </>
  );
}

function AboutSection() {
  const { dataSourceMode } = useFeed();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <>
      <SettingsInfoRow label="バージョン" value={version} />
      <SettingsInfoRow
        label="データソース"
        value={dataSourceMode === 'supabase' ? 'Supabase' : 'Mock'}
      />
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  body: { paddingTop: 8, paddingBottom: 48 },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  accountInfo: { flex: 1, minWidth: 0, gap: 2 },
  accountName: { fontSize: 17, fontWeight: '700' },
  accountHandle: { fontSize: 14 },
  block: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 4,
  },
  blockLabel: { fontSize: 17, fontWeight: '500' },
  blockDescription: { fontSize: 13, lineHeight: 18 },
  segmented: { marginTop: 12 },
  languageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 17,
  },
  languageLabel: { fontSize: 17, fontWeight: '500' },
});
