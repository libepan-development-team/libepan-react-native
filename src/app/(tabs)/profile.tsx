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
import { ProfileSwitcherSheet } from '@/components/sns/ProfileSwitcherSheet';
import { EmptyState } from '@/components/sns/EmptyState';
import { RichPostText } from '@/components/sns/RichPostText';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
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

  const [switcherOpen, setSwitcherOpen] = useState(false);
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
              size={84}
              borderColor={theme.background}
              borderWidth={4}
            />
          </View>
          <View style={styles.profileActions}>
            <Pressable
              onPress={() => setSwitcherOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('account.switchProfile')}
              style={({ pressed }) => [
                styles.iconActionBtn,
                { borderColor: theme.borderStrong, opacity: pressed ? Motion.pressedOpacity : 1 },
              ]}>
              <AppIcon name="switchProfile" size={IconSize.small} color={theme.text} />
            </Pressable>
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
                { borderColor: theme.borderStrong, opacity: pressed ? Motion.pressedOpacity : 1 },
              ]}>
              <AppIcon name="notifications" size={IconSize.small} color={theme.text} />
              {unreadNotificationsCount > 0 && (
                <View style={[styles.notificationBadge, { backgroundColor: theme.accent }]}>
                  <Text style={[styles.notificationBadgeText, { color: theme.inverseText }]}>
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
                { borderColor: theme.borderStrong, opacity: pressed ? Motion.pressedOpacity : 1 },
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
            <AppIcon name="verified" size={IconSize.small} color={theme.accent} />
          )}
          {currentUser.isPrivate && (
            <AppIcon name="lock" size={IconSize.small} color={theme.textSecondary} />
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

      <View style={{ borderBottomWidth: Hairline, borderBottomColor: theme.border }}>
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
        <ProfileSwitcherSheet visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
        {activeTab === 'articles' ? (
          <FlatList<Article>
            data={myArticles}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ArticleCard article={item} variant="list" />}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={headerComponent}
            ListEmptyComponent={
              <EmptyState icon="book" message={t('profile.noArticlesYet')} style={styles.emptyWrap} />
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
              <EmptyState icon="editNote" message={t('profile.noPostsInTab')} style={styles.emptyWrap} />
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
    padding: Spacing.md,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  backendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  backendChipText: {
    color: '#FFFFFF',
    ...Typography.captionStrong,
  },
  profileBody: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: Spacing.sm,
  },
  avatarOffset: {
    marginTop: -42,
  },
  profileActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionChip: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  actionChipText: {
    ...Typography.subheadStrong,
  },
  iconActionBtn: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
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
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    flexShrink: 1,
    ...Typography.title,
  },
  handle: {
    ...Typography.subhead,
    marginTop: Spacing.xxs,
  },
  bio: {
    marginTop: Spacing.md,
    ...Typography.callout,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.lg,
    marginTop: Spacing.md,
  },
  statText: {
    ...Typography.subhead,
  },
  statNum: {
    ...Typography.subheadStrong,
    fontVariant: ['tabular-nums'],
  },
  interestWrap: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  interestTitle: {
    ...Typography.captionStrong,
  },
  interestChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  interestChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  interestChipText: {
    ...Typography.captionStrong,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    padding: Spacing.xxxl,
  },
});
