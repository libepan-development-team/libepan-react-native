import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { UserRow } from '@/components/sns/UserRow';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';
import { resolveProfileMode } from '@/utils/profileMode';

type ConnectionsTab = 'following' | 'followers';

interface ConnectionsData {
  profile: UserProfile;
  following: UserProfile[];
  followers: UserProfile[];
}

export default function ConnectionsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { currentUser, loadConnections, followingIds } = useFeed();
  const [tab, setTab] = useState<ConnectionsTab>(tabParam === 'followers' ? 'followers' : 'following');
  const [data, setData] = useState<ConnectionsData | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    if (typeof id !== 'string') return;
    loadConnections(id).then((result) => {
      if (active) setData(result);
    });
    return () => {
      active = false;
    };
    // Reload when follow state changes so lists stay in sync after toggling.
  }, [id, loadConnections, followingIds]);

  const users = data ? (tab === 'following' ? data.following : data.followers) : [];
  // Private account: follow lists are followers-only (own lists stay visible).
  const locked = Boolean(
    data &&
      resolveProfileMode(data.profile) === 'private' &&
      data.profile.id !== currentUser?.id &&
      !followingIds.has(data.profile.id)
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <AppIcon name="back" size={22} color={theme.text} />
            </Pressable>
            <View style={styles.titleCol}>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {data?.profile.displayName ?? t('profile.title')}
              </Text>
              {data && (
                <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
                  @{data.profile.handle}
                </Text>
              )}
            </View>
          </View>
          <NativeSegmentedTabs
            items={[
              { id: 'following', label: t('profile.following') },
              { id: 'followers', label: t('profile.followers') },
            ]}
            selectedId={tab}
            onSelect={setTab}
          />
        </View>

        {locked ? (
          <EmptyState
            icon="lock"
            title={t('profile.privateAccountTitle')}
            message={t('profile.privateAccountBody')}
          />
        ) : typeof id !== 'string' || data === null ? (
          <Text style={[styles.status, { color: theme.textSecondary }]}>
            {t('profile.userNotFound')}
          </Text>
        ) : data === undefined ? (
          <ActivityIndicator style={styles.status} color={theme.accent} accessibilityLabel={t('common.loading')} />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <UserRow user={item} />}
            ListEmptyComponent={
              <Text style={[styles.status, { color: theme.textSecondary }]}>
                {tab === 'following'
                  ? t('profile.notFollowingAnyone')
                  : t('profile.noFollowersYet')}
              </Text>
            }
          />
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  titleCol: { flex: 1, minWidth: 0 },
  title: { fontSize: 18, fontWeight: '800' },
  handle: { fontSize: 13 },
  status: { padding: 32, textAlign: 'center' },
});
