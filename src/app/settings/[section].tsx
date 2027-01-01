import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountCenter } from '@/components/sns/AccountCenter';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { ProfileModeSelector } from '@/components/sns/ProfileModeSelector';
import { SecuritySettings } from '@/components/sns/SecuritySettings';
import { useSafetyConfirm } from '@/components/sns/useSafetyConfirm';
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
import { useAuth } from '@/context/AuthContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { LOCALE_INFO, resolveLocale, useTranslation } from '@/i18n';
import type { ProfileMode, UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

export default function SettingsSectionScreen() {
  const { t } = useTranslation();
  const { section } = useLocalSearchParams<{ section: string }>();
  const meta = SETTINGS_SECTIONS.find((item) => item.id === section);

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <SettingsHeader
          title={meta ? t(meta.labelKey) : t('settings.title')}
          backFallback="/settings"
        />
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {meta ? (
            <SectionBody section={meta.id} />
          ) : (
            <SettingsNote>{t('settings.categoryNotFound')}</SettingsNote>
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
    case 'accountCenter':
      return <AccountCenter />;
    case 'security':
      return <SecuritySettings />;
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
  const { t } = useTranslation();
  const { currentUser } = useFeed();
  const { mode: authMode, signOut } = useAuth();
  const [logoutNotice, setLogoutNotice] = useState(false);

  return (
    <>
      {currentUser && (
        <View style={styles.accountRow}>
          <Avatar name={currentUser.displayName} color={currentUser.avatarColor} uri={currentUser.avatarUrl} size={48} />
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
        label={t('profile.editProfile')}
        onPress={() => router.push('/profile/edit')}
      />
      <SettingsRow
        icon="users"
        label={t('account.center')}
        subtitle={t('account.switchProfile')}
        onPress={() => router.push('/settings/accountCenter')}
      />
      <SettingsRow
        icon="logout"
        label={t('settings.logout')}
        destructive
        onPress={() => {
          if (authMode === 'supabase') {
            void signOut();
          } else {
            setLogoutNotice(true);
          }
        }}
      />
      {logoutNotice && (
        <SettingsNote>{t('settings.logoutMockNote')}</SettingsNote>
      )}
    </>
  );
}

function PrivacySection() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { profileMode, setProfileMode } = useAppSettings();
  const { currentUser, updateProfile, blockedUsers, mutedUsers } = useFeed();
  const [expandedList, setExpandedList] = useState<'mute' | 'block' | null>(null);
  const value = currentUser ? resolveProfileMode(currentUser) : profileMode;
  const selectMode = (next: ProfileMode) => {
    // Persist in app settings and apply to the profile right away.
    setProfileMode(next);
    if (currentUser && resolveProfileMode(currentUser) !== next) {
      void updateProfile({
        displayName: currentUser.displayName,
        handle: currentUser.handle,
        bio: currentUser.bio,
        profileMode: next,
      });
    }
  };
  return (
    <>
      <View style={styles.block}>
        <Text style={[styles.blockLabel, { color: theme.text }]}>
          {t('settings.profileMode')}
        </Text>
        <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
          {t('settings.profileModeHint')}
        </Text>
      </View>
      <ProfileModeSelector value={value} onChange={selectMode} />
      {value === 'creator' && (
        <SettingsRow
          icon="insights"
          label={t('settings.openCreatorHub')}
          onPress={() => router.push('/creator')}
        />
      )}
      <SettingsRow
        icon="mute"
        label={t('settings.mutedAccounts')}
        value={String(mutedUsers.length)}
        onPress={() => setExpandedList(expandedList === 'mute' ? null : 'mute')}
      />
      {expandedList === 'mute' && (
        <SafetyUserList users={mutedUsers} kind="mute" />
      )}
      <SettingsRow
        icon="block"
        label={t('settings.blockedAccounts')}
        value={String(blockedUsers.length)}
        onPress={() => setExpandedList(expandedList === 'block' ? null : 'block')}
      />
      {expandedList === 'block' && (
        <SafetyUserList users={blockedUsers} kind="block" />
      )}
    </>
  );
}

/** Inline muted/blocked account list with an unmute/unblock button per row. */
function SafetyUserList({ users, kind }: { users: UserProfile[]; kind: 'mute' | 'block' }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { unblockWithToast, unmuteWithToast } = useSafetyConfirm();
  if (users.length === 0) {
    return (
      <SettingsNote>
        {t(kind === 'mute' ? 'settings.noMutedAccounts' : 'settings.noBlockedAccounts')}
      </SettingsNote>
    );
  }
  return (
    <View>
      {users.map((user) => (
        <View key={user.id} style={styles.safetyRow}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('post.profileOf', { name: user.displayName })}
            onPress={() => router.push({ pathname: '/profile/[id]', params: { id: user.id } })}
            style={styles.safetyUser}>
            <Avatar name={user.displayName} color={user.avatarColor} uri={user.avatarUrl} size={40} />
            <View style={styles.accountInfo}>
              <Text style={[styles.safetyName, { color: theme.text }]} numberOfLines={1}>
                {user.displayName}
              </Text>
              <Text style={[styles.accountHandle, { color: theme.textSecondary }]} numberOfLines={1}>
                @{user.handle}
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(
              kind === 'mute' ? 'safety.unmuteUser' : 'safety.unblockUser',
              { handle: user.handle }
            )}
            onPress={() =>
              void (kind === 'mute' ? unmuteWithToast(user) : unblockWithToast(user))
            }
            style={({ pressed }) => [
              styles.safetyAction,
              { borderColor: theme.borderStrong, opacity: pressed ? 0.72 : 1 },
            ]}>
            <Text style={[styles.safetyActionText, { color: theme.text }]}>
              {t(kind === 'mute' ? 'safety.unmute' : 'safety.unblock')}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function NotificationsSection() {
  const { t } = useTranslation();
  const { notificationSettings, setNotificationSetting } = useAppSettings();
  return (
    <>
      <SettingsToggleRow
        label={t('settings.notifyLikes')}
        description={t('settings.notifyLikesHint')}
        value={notificationSettings.likes}
        onValueChange={(value) => setNotificationSetting('likes', value)}
      />
      <SettingsToggleRow
        label={t('settings.notifyFollows')}
        description={t('settings.notifyFollowsHint')}
        value={notificationSettings.follows}
        onValueChange={(value) => setNotificationSetting('follows', value)}
      />
      <SettingsToggleRow
        label={t('settings.notifyMentions')}
        description={t('settings.notifyMentionsHint')}
        value={notificationSettings.mentions}
        onValueChange={(value) => setNotificationSetting('mentions', value)}
      />
      <SettingsToggleRow
        label={t('settings.notifyReposts')}
        description={t('settings.notifyRepostsHint')}
        value={notificationSettings.reposts}
        onValueChange={(value) => setNotificationSetting('reposts', value)}
      />
    </>
  );
}

function DisplaySection() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { themePreference, setThemePreference } = useAppSettings();
  return (
    <>
      <View style={styles.block}>
        <Text style={[styles.blockLabel, { color: theme.text }]}>{t('settings.theme')}</Text>
        <Text style={[styles.blockDescription, { color: theme.textSecondary }]}>
          {t('settings.themeHint')}
        </Text>
        <View style={styles.segmented}>
          <NativeSegmentedTabs<ThemePreference>
            items={[
              { id: 'system', label: t('settings.themeSystem') },
              { id: 'light', label: t('settings.themeLight') },
              { id: 'dark', label: t('settings.themeDark') },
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
  const { t } = useTranslation();
  const { languagePreference, setLanguagePreference } = useAppSettings();
  const systemNativeName = LOCALE_INFO.find(
    (info) => info.locale === resolveLocale('system')
  )?.nativeName;

  return (
    <>
      <SettingsRow
        label={t('settings.languageSystem')}
        value={systemNativeName}
        selected={languagePreference === 'system'}
        hideChevron
        onPress={() => setLanguagePreference('system')}
      />
      {LOCALE_INFO.map((info) => (
        <SettingsRow
          key={info.locale}
          label={info.nativeName}
          selected={languagePreference === info.locale}
          hideChevron
          onPress={() => setLanguagePreference(info.locale)}
        />
      ))}
      <SettingsNote>{t('settings.languageNote')}</SettingsNote>
    </>
  );
}

function AboutSection() {
  const { t } = useTranslation();
  const { dataSourceMode } = useFeed();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <>
      <SettingsInfoRow label={t('settings.version')} value={version} />
      <SettingsInfoRow
        label={t('settings.dataSource')}
        value={
          dataSourceMode === 'supabase'
            ? t('settings.dataSourceSupabase')
            : t('settings.dataSourceMock')
        }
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
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  safetyUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  safetyName: { fontSize: 15, fontWeight: '600' },
  safetyAction: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyActionText: { fontSize: 13, fontWeight: '700' },
});
