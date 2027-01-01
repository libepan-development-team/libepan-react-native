import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { MAX_PROFILES_PER_ACCOUNT } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

interface ProfileSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Bottom sheet to switch between the profiles owned by the signed-in
 * Libepan account (one Libepan ID, up to 5 profiles). Also links to
 * profile creation and the account center.
 */
export function ProfileSwitcherSheet({ visible, onClose }: ProfileSwitcherSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { account, ownProfiles, currentUser, switchProfile } = useFeed();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const atLimit = ownProfiles.length >= MAX_PROFILES_PER_ACCOUNT;

  const handleSwitch = async (profileId: string) => {
    if (switchingId || profileId === currentUser?.id) {
      onClose();
      return;
    }
    setSwitchingId(profileId);
    try {
      await switchProfile(profileId);
      onClose();
    } catch {
      // Keep the sheet open so the user can retry.
    } finally {
      setSwitchingId(null);
    }
  };

  const goCreate = () => {
    onClose();
    router.push('/profile/new');
  };

  const goAccountCenter = () => {
    onClose();
    router.push('/settings/accountCenter');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: theme.overlay }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => undefined}>
          <View style={[styles.grabber, { backgroundColor: theme.borderStrong }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>
              {t('account.switchProfile')}
            </Text>
            {account ? (
              <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                {t('account.libepanId')}: {account.libepanId}
              </Text>
            ) : null}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {ownProfiles.map((profile) => {
              const active = profile.id === currentUser?.id;
              return (
                <Pressable
                  key={profile.id}
                  onPress={() => void handleSwitch(profile.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${profile.displayName} @${profile.handle}`}
                  style={({ pressed }) => [
                    styles.row,
                    active && { backgroundColor: theme.accentSoft },
                    pressed && { opacity: Motion.pressedOpacity },
                  ]}>
                  <Avatar
                    name={profile.displayName}
                    color={profile.avatarColor}
                    uri={profile.avatarUrl}
                    size={44}
                  />
                  <View style={styles.rowText}>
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
                  {switchingId === profile.id ? (
                    <ActivityIndicator color={theme.accent} />
                  ) : active ? (
                    <AppIcon name="check" size={IconSize.medium} color={theme.accent} />
                  ) : null}
                </Pressable>
              );
            })}

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <Pressable
              onPress={goCreate}
              disabled={atLimit}
              accessibilityRole="button"
              accessibilityState={{ disabled: atLimit }}
              style={({ pressed }) => [
                styles.row,
                atLimit && styles.rowDisabled,
                pressed && !atLimit && { opacity: Motion.pressedOpacity },
              ]}>
              <View style={[styles.actionIcon, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="personAdd" size={IconSize.medium} color={theme.accent} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.name, { color: theme.text }]}>
                  {t('account.createProfile')}
                </Text>
                <Text style={[styles.handle, { color: theme.textSecondary }]}>
                  {atLimit
                    ? t('account.profileLimitReached', { max: MAX_PROFILES_PER_ACCOUNT })
                    : t('account.profileCount', {
                        count: ownProfiles.length,
                        max: MAX_PROFILES_PER_ACCOUNT,
                      })}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={goAccountCenter}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <View style={[styles.actionIcon, { backgroundColor: theme.accentSoft }]}>
                <AppIcon name="settings" size={IconSize.medium} color={theme.accent} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.name, { color: theme.text }]}>{t('account.center')}</Text>
                <Text style={[styles.handle, { color: theme.textSecondary }]}>
                  {t('account.manageInCenter')}
                </Text>
              </View>
              <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    maxHeight: '85%',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  header: {
    gap: Spacing.xxs,
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  title: {
    ...Typography.title,
  },
  subtitle: {
    ...Typography.footnote,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget + Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.medium,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  rowText: {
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
  divider: {
    height: Hairline,
    marginVertical: Spacing.sm,
    marginHorizontal: Spacing.md,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
