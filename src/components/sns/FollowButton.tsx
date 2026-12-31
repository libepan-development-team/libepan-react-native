import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

export function FollowButton({ userId }: { userId: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { currentUser, followingIds, pendingFollowIds, toggleFollow } = useFeed();
  const [failed, setFailed] = useState(false);

  if (!currentUser || currentUser.id === userId) return null;

  const following = followingIds.has(userId);
  const pending = pendingFollowIds.has(userId);
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={following ? t('follow.unfollowAction') : t('follow.followAction')}
        accessibilityState={{ disabled: pending, busy: pending }}
        disabled={pending}
        onPress={async () => {
          setFailed(false);
          try {
            await toggleFollow(userId);
          } catch {
            setFailed(true);
          }
        }}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: following ? theme.background : theme.inverseBg,
            borderColor: following ? theme.borderStrong : theme.inverseBg,
            opacity: pending ? 0.5 : pressed ? Motion.pressedOpacity : 1,
            transform: [{ scale: pressed && !pending ? Motion.pressedScale : 1 }],
          },
        ]}>
        <Text style={[styles.label, { color: following ? theme.text : theme.inverseText }]}>
          {pending ? t('follow.updating') : following ? t('follow.following') : t('follow.follow')}
        </Text>
      </Pressable>
      {failed && !pending && (
        <Text accessibilityRole="alert" style={[styles.error, { color: theme.text }]}>
          {t('follow.updateFailed')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'flex-end', alignSelf: 'center', flexShrink: 1, maxWidth: '50%' },
  button: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    minWidth: 96,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  label: { ...Typography.subheadStrong, textAlign: 'center' },
  error: { ...Typography.caption, marginTop: Spacing.xs },
});
