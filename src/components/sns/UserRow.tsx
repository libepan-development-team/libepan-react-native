import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { UserProfile } from '@/types/sns';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

export interface UserRowProps {
  user: UserProfile;
  onToggleFollow: (userId: string) => void;
}

export function UserRow({ user, onToggleFollow }: UserRowProps) {
  const theme = useTheme();
  const isFollowing = Boolean(user.isFollowing);

  return (
    <View style={[styles.container, { borderBottomColor: theme.border }]}>
      <Avatar name={user.displayName} color={user.avatarColor} size={42} />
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
      <Pressable
        onPress={() => onToggleFollow(user.id)}
        style={({ pressed }) => [
          styles.followBtn,
          {
            backgroundColor: isFollowing ? 'transparent' : theme.inverseBg,
            borderColor: isFollowing ? theme.borderStrong : theme.inverseBg,
            opacity: pressed ? 0.75 : 1,
          },
        ]}>
        <Text
          style={[
            styles.followBtnText,
            { color: isFollowing ? theme.text : theme.inverseText },
          ]}>
          {isFollowing ? 'フォロー中' : 'フォロー'}
        </Text>
      </Pressable>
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
  followBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'center',
  },
  followBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
