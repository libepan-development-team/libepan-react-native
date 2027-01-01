import { StyleSheet, Text, View } from 'react-native';

import { Hairline, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';
import { ProfileLink } from './ProfileLink';

export function UserRow({ user }: { user: UserProfile }) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <ProfileLink userId={user.id} name={user.displayName} style={styles.profileLink}>
        <Avatar name={user.displayName} color={user.avatarColor} uri={user.avatarUrl} size={42} />
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
              {user.displayName}
            </Text>
            {user.verified && <AppIcon name="verified" size={14} color={theme.accent} />}
            {resolveProfileMode(user) === 'private' && (
              <AppIcon name="lock" size={14} color={theme.textSecondary} />
            )}
            {resolveProfileMode(user) === 'creator' && (
              <AppIcon name="insights" size={14} color={theme.textSecondary} />
            )}
          </View>
          <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
            @{user.handle}
          </Text>
          {user.bio.length > 0 && (
            <Text style={[styles.bio, { color: theme.text }]} numberOfLines={2}>
              {user.bio}
            </Text>
          )}
        </View>
      </ProfileLink>
      <FollowButton userId={user.id} />
      {/* Separator indented past the avatar, aligned with the text. */}
      <View style={[styles.separator, { backgroundColor: theme.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  separator: {
    position: 'absolute',
    left: Spacing.lg + 42 + Spacing.md,
    right: 0,
    bottom: 0,
    height: Hairline,
  },
  profileLink: { flex: 1, flexDirection: 'row', gap: Spacing.md, minWidth: 0 },
  info: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    ...Typography.callout,
    fontWeight: '600',
    flexShrink: 1,
  },
  handle: {
    ...Typography.footnote,
  },
  bio: {
    ...Typography.subhead,
    marginTop: Spacing.xxs,
  },
});
