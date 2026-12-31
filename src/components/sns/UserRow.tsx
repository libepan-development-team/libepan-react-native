import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { UserProfile } from '@/types/sns';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';
import { ProfileLink } from './ProfileLink';

export function UserRow({ user }: { user: UserProfile }) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { borderBottomColor: theme.border }]}>
      <ProfileLink userId={user.id} name={user.displayName} style={styles.profileLink}>
        <Avatar name={user.displayName} color={user.avatarColor} uri={user.avatarUrl} size={42} />
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
              {user.displayName}
            </Text>
            {user.verified && <AppIcon name="verified" size={14} color={theme.accent} />}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  profileLink: { flex: 1, flexDirection: 'row', gap: 12, minWidth: 0 },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  displayName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  handle: {
    fontSize: 13,
  },
  bio: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
});
