import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { MAX_PROFILES_PER_ACCOUNT, type UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { SettingsInfoRow, SettingsNote, SettingsRow } from './SettingsUI';

/**
 * Account center: the signed-in Libepan account (one Libepan ID) and
 * the profiles under it (max 5). Switching, creating and deleting
 * profiles all happen here; account credentials are mock displays
 * until Supabase Auth lands.
 */
export function AccountCenter() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { account, ownProfiles, currentUser, switchProfile, deleteProfile } = useFeed();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState(false);
  const { mode: authMode, user: authUser, signOut, sendPasswordReset } = useAuth();
  const atLimit = ownProfiles.length >= MAX_PROFILES_PER_ACCOUNT;
  const isLastProfile = ownProfiles.length <= 1;

  const handleSwitch = async (profile: UserProfile) => {
    if (busyId || profile.id === currentUser?.id) return;
    setBusyId(profile.id);
    try {
      await switchProfile(profile.id);
    } catch {
      // Stay on the current profile; the row remains tappable.
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (profile: UserProfile) => {
    const message = t('account.deleteProfileConfirm', { handle: profile.handle });
    const run = async () => {
      setBusyId(profile.id);
      try {
        await deleteProfile(profile.id);
      } catch {
        // Deletion rejected (e.g. last profile); list stays as-is.
      } finally {
        setBusyId(null);
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) void run();
      return;
    }
    Alert.alert(t('account.deleteProfile'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void run() },
    ]);
  };

  return (
    <>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {t('account.libepanId')}
        </Text>
      </View>
      {account && (
        <>
          <SettingsInfoRow label={t('account.libepanId')} value={account.libepanId} />
          <SettingsInfoRow label={t('account.email')} value={account.email} />
        </>
      )}
      <SettingsRow
        icon="lock"
        label={t('account.changePassword')}
        onPress={() => {
          if (authMode === 'supabase' && authUser?.email) {
            void sendPasswordReset(authUser.email).then(() => setPasswordNotice(true));
          } else {
            setPasswordNotice(true);
          }
        }}
      />
      {passwordNotice && (
        <SettingsNote>
          {t(authMode === 'supabase' ? 'auth.resetSent' : 'account.passwordMockNote')}
        </SettingsNote>
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {t('account.profiles')}
          {'  '}
          <Text style={[styles.sectionCount, { color: theme.textSecondary }]}>
            {t('account.profileCount', {
              count: ownProfiles.length,
              max: MAX_PROFILES_PER_ACCOUNT,
            })}
          </Text>
        </Text>
        <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>
          {t('account.profilesHint', { max: MAX_PROFILES_PER_ACCOUNT })}
        </Text>
      </View>

      {ownProfiles.map((profile) => {
        const active = profile.id === currentUser?.id;
        const busy = busyId === profile.id;
        return (
          <View key={profile.id} style={styles.profileRow}>
            <Pressable
              onPress={() => void handleSwitch(profile)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${t('account.switchProfile')}: ${profile.displayName} @${profile.handle}`}
              style={({ pressed }) => [
                styles.profileMain,
                active && { backgroundColor: theme.accentSoft },
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <Avatar
                name={profile.displayName}
                color={profile.avatarColor}
                uri={profile.avatarUrl}
                size={44}
              />
              <View style={styles.profileText}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                    {profile.displayName}
                  </Text>
                  {profile.verified && (
                    <AppIcon name="verified" size={IconSize.small} color={theme.accent} />
                  )}
                  {resolveProfileMode(profile) === 'private' && (
                    <AppIcon name="lock" size={IconSize.small} color={theme.textSecondary} />
                  )}
                </View>
                <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
                  @{profile.handle}
                  {active ? ` · ${t('account.activeProfile')}` : ''}
                </Text>
              </View>
              {busy ? (
                <ActivityIndicator color={theme.accent} />
              ) : active ? (
                <AppIcon name="check" size={IconSize.medium} color={theme.accent} />
              ) : (
                <AppIcon name="switchProfile" size={IconSize.medium} color={theme.textSecondary} />
              )}
            </Pressable>
            <Pressable
              onPress={() => confirmDelete(profile)}
              disabled={isLastProfile || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: isLastProfile || busy }}
              accessibilityLabel={`${t('account.deleteProfile')}: @${profile.handle}`}
              hitSlop={8}
              style={({ pressed }) => [
                styles.deleteBtn,
                (isLastProfile || busy) && styles.deleteBtnDisabled,
                pressed && !isLastProfile && { opacity: Motion.pressedOpacity },
              ]}>
              <AppIcon name="trash" size={IconSize.medium} color={theme.like} />
            </Pressable>
          </View>
        );
      })}
      {isLastProfile && <SettingsNote>{t('account.deleteLastProfile')}</SettingsNote>}

      <SettingsRow
        icon="personAdd"
        label={t('account.createProfile')}
        subtitle={
          atLimit
            ? t('account.profileLimitReached', { max: MAX_PROFILES_PER_ACCOUNT })
            : undefined
        }
        disabled={atLimit}
        onPress={() => router.push('/profile/new')}
      />

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settings.account')}</Text>
      </View>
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
      {logoutNotice && <SettingsNote>{t('settings.logoutMockNote')}</SettingsNote>}
    </>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
    gap: Spacing.xxs,
  },
  sectionTitle: {
    ...Typography.headline,
  },
  sectionCount: {
    ...Typography.callout,
    fontVariant: ['tabular-nums'],
  },
  sectionHint: {
    ...Typography.footnote,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Spacing.lg,
  },
  profileMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + Spacing.md,
    marginLeft: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.medium,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  name: {
    ...Typography.headline,
    fontWeight: '600',
    flexShrink: 1,
  },
  handle: {
    ...Typography.footnote,
  },
  deleteBtn: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnDisabled: {
    opacity: 0.35,
  },
});
