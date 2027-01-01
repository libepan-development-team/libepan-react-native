import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';

import { AnchoredMenuButton } from './AnchoredMenu';
import { AppIcon, type AppIconName } from './AppIcon';
import { ReportSheet } from './ReportSheet';
import { useSafetyConfirm } from './useSafetyConfirm';

interface MenuItem {
  id: string;
  title: string;
  icon: AppIconName;
  sfSymbol: Extract<NonNullable<MenuAction['image']>, string>;
  destructive?: boolean;
  run: () => void;
}

/**
 * The "…" menu on someone else's profile: report / block / mute,
 * flipping to unblock / unmute when already applied.
 */
export function ProfileMoreMenu({ user }: { user: UserProfile }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { blockedUserIds, mutedUserIds } = useFeed();
  const { confirmBlock, confirmMute, unblockWithToast, unmuteWithToast } = useSafetyConfirm();
  const [reportOpen, setReportOpen] = useState(false);

  const isBlocked = blockedUserIds.has(user.id);
  const isMuted = mutedUserIds.has(user.id);

  const items: MenuItem[] = [
    {
      id: 'report',
      title: t('safety.report'),
      icon: 'flag',
      sfSymbol: 'flag',
      run: () => setReportOpen(true),
    },
    isMuted
      ? {
          id: 'unmute',
          title: t('safety.unmuteUser', { handle: user.handle }),
          icon: 'mute',
          sfSymbol: 'speaker.wave.2',
          run: () => void unmuteWithToast(user),
        }
      : {
          id: 'mute',
          title: t('safety.muteUser', { handle: user.handle }),
          icon: 'mute',
          sfSymbol: 'speaker.slash',
          run: () => confirmMute(user),
        },
    isBlocked
      ? {
          id: 'unblock',
          title: t('safety.unblockUser', { handle: user.handle }),
          icon: 'block',
          sfSymbol: 'hand.raised.slash',
          run: () => void unblockWithToast(user),
        }
      : {
          id: 'block',
          title: t('safety.blockUser', { handle: user.handle }),
          icon: 'block',
          sfSymbol: 'hand.raised',
          destructive: true,
          run: () => confirmBlock(user),
        },
  ];

  const trigger = (
    <View
      style={[styles.trigger, { borderColor: theme.borderStrong }]}
      accessibilityLabel={t('profile.menu')}>
      <AppIcon name="more" size={IconSize.small} color={theme.text} />
    </View>
  );

  return (
    <>
      {Platform.OS !== 'web' ? (
        <MenuView
          actions={items.map((item) => ({
            id: item.id,
            title: item.title,
            image: Platform.OS === 'ios' ? item.sfSymbol : undefined,
            attributes: item.destructive ? { destructive: true } : undefined,
          }))}
          onPressAction={({ nativeEvent }) => {
            items.find((item) => item.id === nativeEvent.event)?.run();
          }}>
          {trigger}
        </MenuView>
      ) : (
        <AnchoredMenuButton
          accessibilityLabel={t('profile.menu')}
          align="right"
          placement="below"
          items={items.map((item) => ({
            id: item.id,
            title: item.title,
            icon: item.icon,
            destructive: item.destructive,
            onPress: item.run,
          }))}>
          {trigger}
        </AnchoredMenuButton>
      )}
      <ReportSheet
        visible={reportOpen}
        targetType="user"
        targetId={user.id}
        targetHandle={user.handle}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.xs,
  },
});
