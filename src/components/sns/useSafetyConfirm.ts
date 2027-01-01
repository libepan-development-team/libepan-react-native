import { useCallback } from 'react';
import { Alert, Platform } from 'react-native';

import { useFeed } from '@/context/FeedContext';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';

import { showToast } from './Toast';

/**
 * Block/mute confirmation dialogs (same pattern as post deletion:
 * window.confirm on web, Alert on native) plus toast feedback.
 * Unblock/unmute need no confirmation and toast immediately.
 */
export function useSafetyConfirm() {
  const { t } = useTranslation();
  const { blockUser, unblockUser, muteUser, unmuteUser } = useFeed();

  const confirm = useCallback(
    (title: string, body: string, actionLabel: string, run: () => Promise<void>) => {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${body}`)) {
          void run();
        }
        return;
      }
      Alert.alert(title, body, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: actionLabel, style: 'destructive', onPress: () => void run() },
      ]);
    },
    [t]
  );

  const confirmBlock = useCallback(
    (user: Pick<UserProfile, 'id' | 'handle'>, onDone?: () => void) => {
      confirm(
        t('safety.blockConfirmTitle', { handle: user.handle }),
        t('safety.blockConfirmBody'),
        t('settings.block'),
        async () => {
          await blockUser(user.id);
          showToast(t('safety.blockedToast', { handle: user.handle }));
          onDone?.();
        }
      );
    },
    [blockUser, confirm, t]
  );

  const confirmMute = useCallback(
    (user: Pick<UserProfile, 'id' | 'handle'>, onDone?: () => void) => {
      confirm(
        t('safety.muteConfirmTitle', { handle: user.handle }),
        t('safety.muteConfirmBody'),
        t('settings.mute'),
        async () => {
          await muteUser(user.id);
          showToast(t('safety.mutedToast', { handle: user.handle }));
          onDone?.();
        }
      );
    },
    [confirm, muteUser, t]
  );

  const unblockWithToast = useCallback(
    async (user: Pick<UserProfile, 'id' | 'handle'>) => {
      await unblockUser(user.id);
      showToast(t('safety.unblockedToast', { handle: user.handle }));
    },
    [t, unblockUser]
  );

  const unmuteWithToast = useCallback(
    async (user: Pick<UserProfile, 'id' | 'handle'>) => {
      await unmuteUser(user.id);
      showToast(t('safety.unmutedToast', { handle: user.handle }));
    },
    [t, unmuteUser]
  );

  return { confirmBlock, confirmMute, unblockWithToast, unmuteWithToast };
}
