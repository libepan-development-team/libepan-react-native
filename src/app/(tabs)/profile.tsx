import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { FloatingComposeButton } from '@/components/sns/FloatingComposeButton';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { PostCard } from '@/components/sns/PostCard';
import { RichPostText } from '@/components/sns/RichPostText';
import { EmptyState } from '@/components/sns/EmptyState';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Article, Post } from '@/types/sns';
import { formatCount } from '@/utils/format';
import { sortProfilePosts } from '@/utils/posts';

type ProfileTab = 'posts' | 'articles' | 'likes' | 'bookmarks';

function isProfileTab(value: string | undefined): value is ProfileTab {
  return value === 'posts' || value === 'articles' || value === 'likes' || value === 'bookmarks';
}

export default function ProfileScreen() {
  return <OwnProfile />;
}

export function OwnProfile({ header }: { header?: ReactNode }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const {
    currentUser,
    allPosts,
    myArticles,
    dataSourceMode,
    interestWeights,
    unreadNotificationsCount,
    toggleLike,
    toggleRepost,
    toggleBookmark,
  } = useFeed();

  const paramTab = typeof params.tab === 'string' && isProfileTab(params.tab) ? params.tab : null;
  const [lastParamTab, setLastParamTab] = useState<string | null>(paramTab);
  const [activeTab, setActiveTab] = useState<ProfileTab>(paramTab ?? 'posts');

  if (paramTab && paramTab !== lastParamTab) {
    setLastParamTab(paramTab);
    setActiveTab(paramTab);
  }

  const topInterests = useMemo(
    () =>
      Object.entries(interestWeights)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [interestWeights]
  );

  const visiblePosts = useMemo<Post[]>(() => {
    if (!currentUser || activeTab === 'articles') return [];
    if (activeTab === 'posts') {
      return sortProfilePosts(
        allPosts.filter((p) => p.authorId === currentUser.id && !p.replyToPostId)
      );
    }
    if (activeTab === 'likes') {
      return allPosts
        .filter((p) => p.viewerState.liked)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return allPosts
      .filter((p) => p.viewerState.bookmarked)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [activeTab, allPosts, currentUser]);

  if (!currentUser) {
    return null;
  }

  const headerComponent = (
    <View>
      <View style={[styles.banner, { backgroundColor: currentUser.bannerColor }]}>
        {currentUser.bannerUrl ? (
          <Image
            source={{ uri: currentUser.bannerUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : null}
        <View style={styles.backendChip}>
          <AppIcon name="database" size={12} color="#FFFFFF" />
          <Text style={styles.backendChipText}>
            {dataSourceMode === 'supabase' ? 'Supabase' : 'Mock Mode'}
          </Text>
        </View>
      </View>

      <View style={styles.profileBody}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarOffset}>
            <Avatar
              name={currentUser.displayName}
              color={currentUser.avatarColor} uri={currentUser.avatarUrl}
              size={78}
              borderColor={theme.background}
              borderWidth={4}
            />
          </View>
          <View style={styles.profileActions}>
            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel={
                unreadNotificationsCount > 0
                  ? t('notifications.unread', { count: unreadNotificationsCount })
                  : t('notifications.title')
              }
              style={({ pressed }) => [
                styles.iconActionBtn,
                { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 },
              ]}>
              <AppIcon name="notifications" size={16} color={theme.text} />
              {unreadNotificationsCount > 0 && (
                <View style={[styles.notificationBadge, { backgroundColor: theme.accent }]}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={() => router.push('/profile/edit')}
              accessibilityLabel={t('profile.editProfile')}
              style={({ pressed }) => [
                styles.actionChip,
                { borderColor: theme.borderStrong, opacity: pressed ? 0.7 : 1 },
              ]}>
              <Text style={[styles.actionChipText, { color: theme.text }]} numberOfLines={1}>
                {t('common.edit')}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.nameRow}>
          <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
            {currentUser.displayName}
          </Text>
          {currentUser.verified && (
            <AppIcon name="verified" size={18} color={theme.accent} />
          )}
        </View>
        <Text style={[styles.handle, { color: theme.textSecondary }]}>
          @{currentUser.handle}
        </Text>

        <RichPostText content={currentUser.bio} style={styles.bio} />

        <View style={styles.statsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('profile.showFollowing', { count: currentUser.followingCount })}
            onPress={() =>
              router.push({
                pathname: '/profile/[id]/connections',
                params: { id: currentUser.id, tab: 'following' },
              })
            }>
            <Text style={[styles.statText, { color: theme.textSecondary }]}>
              <Text style={[styles.statNum, { color: theme.text }]}>
                {formatCount(currentUser.followingCount, locale)}
              </Text>{' '}
              {t('profile.following')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('profile.showFollowers', { count: currentUser.followersCount })}
            onPress={() =>
              router.push({
                pathname: '/profile/[id]/connections',
                params: { id: currentUser.id, tab: 'followers' },
              })
            }>
            <Text style={[styles.statText, { color: theme.textSecondary }]}>
              <Text style={[styles.statNum, { color: theme.text }]}>
                {formatCount(currentUser.followersCount, locale)}
              </Text>{' '}
              {t('profile.followers')}
            </Text>
          </Pressable>
          <Text style={[styles.statText, { color: theme.textSecondary }]}>
            <Text style={[styles.statNum, { color: theme.text }]}>
              {formatCount(myArticles.length, locale)}
            </Text>{' '}
            {t('profile.articles')}
          </Text>
        </View>

        {topInterests.length > 0 && (
          <View style={styles.interestWrap}>
            <Text style={[styles.interestTitle, { color: theme.textSecondary }]}>
              {t('profile.interestTags')}
            </Text>
            <View style={styles.interestChips}>
              {topInterests.map(([tag, weight]) => (
                <View
                  key={tag}
                  style={[styles.interestChip, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.interestChipText, { color: theme.accent }]}>
                    #{tag} {weight.toFixed(2)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
        <NativeSegmentedTabs
          items={[
            { id: 'posts', label: t('profile.posts') },
            { id: 'articles', label: t('profile.articles') },
            { id: 'likes', label: t('profile.likes') },
            { id: 'bookmarks', label: t('profile.saved') },
          ]}
          selectedId={activeTab}
          onSelect={setActiveTab}
        />
      </View>
    </View>
  );

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {header}
        {activeTab === 'articles' ? (
          <FlatList<Article>
            data={myArticles}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ArticleCard article={item} variant="list" />}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={headerComponent}
            ListEmptyComponent={
              <EmptyState message={t('profile.noArticlesYet')} style={styles.emptyWrap} />
            }
          />
        ) : (
          <FlatList<Post>
            data={visiblePosts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <PostCard
                post={item}
                showPinnedBadge={activeTab === 'posts'}
                hideAuthorLink={item.authorId === currentUser.id}
                onLike={toggleLike}
                onRepost={toggleRepost}
                onBookmark={toggleBookmark}
              />
            )}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={headerComponent}
            ListEmptyComponent={
              <EmptyState message={t('profile.noPostsInTab')} style={styles.emptyWrap} />
            }
          />
        )}

        <FloatingComposeButton />
      </SafeAreaView>
    </ColumnShell>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 140,
  },
  banner: {
    height: 124,
    overflow: 'hidden',
    padding: 12,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  backendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  backendChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  profileBody: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  avatarOffset: {
    marginTop: -38,
  },
  profileActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  actionChip: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  displayName: {
    flexShrink: 1,
    fontSize: 21,
    fontWeight: '800',
  },
  handle: {
    fontSize: 14,
    marginTop: 1,
  },
  bio: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 12,
  },
  statText: {
    fontSize: 13,
  },
  statNum: {
    fontWeight: '700',
  },
  interestWrap: {
    marginTop: 14,
    gap: 6,
  },
  interestTitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  interestChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  interestChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  interestChipText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 10,
  },
  tabLabelWrap: {
    alignItems: 'center',
    paddingBottom: 12,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 14,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    width: '100%',
    minWidth: 44,
    borderRadius: 2,
  },
  emptyWrap: {
    padding: 36,
  },
});
