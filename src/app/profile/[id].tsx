import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { AppRefreshControl } from '@/components/sns/AppRefreshControl';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { FollowButton } from '@/components/sns/FollowButton';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { PostCard } from '@/components/sns/PostCard';
import {
  flattenProfileMedia,
  ProfileMediaCell,
  type ProfileMediaItem,
} from '@/components/sns/ProfileMediaGrid';
import { ProfileMoreMenu } from '@/components/sns/ProfileMoreMenu';
import { useSafetyConfirm } from '@/components/sns/useSafetyConfirm';
import { ProfileWebsiteLink } from '@/components/sns/ProfileWebsiteLink';
import { RichPostText } from '@/components/sns/RichPostText';
import { ProfileSkeleton } from '@/components/sns/Skeleton';
import { Hairline, IconSize, Motion, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Article, Post } from '@/types/sns';
import { formatCount } from '@/utils/format';
import { sortProfilePosts } from '@/utils/posts';
import { resolveModerationStatus } from '@/utils/moderation';
import { resolveProfileMode } from '@/utils/profileMode';

import { OwnProfile } from '../(tabs)/profile';

type ProfileData = NonNullable<Awaited<ReturnType<ReturnType<typeof useFeed>['loadProfile']>>>;
type ProfileTab = 'posts' | 'media' | 'articles';

export default function ProfileByIdScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentUser, isLoading } = useFeed();
  const own = currentUser?.id === id && Boolean(currentUser);
  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        style={({ pressed }) => [styles.back, pressed && { opacity: Motion.pressedOpacity }]}
        onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
        <AppIcon name="back" size={IconSize.medium} color={theme.text} />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.text }]}
        numberOfLines={1}>
        {t('profile.title')}
      </Text>
    </View>
  );

  if (own) return <OwnProfile header={header} />;

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {header}
        {isLoading ? (
          <ProfileSkeleton label={t('common.loading')} />
        ) : (
          <PublicProfile key={id} userId={typeof id === 'string' ? id : ''} />
        )}
      </SafeAreaView>
    </ColumnShell>
  );
}

function PublicProfile({ userId }: { userId: string }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const {
    allPosts, suggestedUsers, publishedArticles, loadProfile, toggleLike, toggleRepost,
    toggleBookmark, ownProfiles, switchProfile, blockedUserIds, mutedUserIds,
    isRefreshing, refresh,
  } = useFeed();
  const { unblockWithToast, unmuteWithToast } = useSafetyConfirm();
  const isOwnOtherProfile = ownProfiles.some((profile) => profile.id === userId);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<ProfileData | null>();
  const [failed, setFailed] = useState(false);

  // Pull-to-refresh reloads both the shared snapshot and this profile's
  // own posts (which live outside the snapshot); existing data stays on
  // screen until the new copy arrives.
  const handleRefresh = async (): Promise<boolean> => {
    const ok = await refresh();
    setAttempt((value) => value + 1);
    return ok;
  };

  useEffect(() => {
    let active = true;
    loadProfile(userId).then(
      (result) => { if (active) setData(result); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, [attempt, loadProfile, userId]);

  const posts = useMemo(() => {
    const byId = new Map(data?.posts.map((post) => [post.id, post]));
    for (const post of allPosts) {
      if (post.authorId === userId && !post.replyToPostId) byId.set(post.id, post);
    }
    return sortProfilePosts([...byId.values()]);
  }, [allPosts, data, userId]);
  const mediaItems = useMemo<ProfileMediaItem[]>(() => {
    const byId = new Map(data?.posts.map((post) => [post.id, post]));
    for (const post of allPosts) {
      if (post.authorId === userId) byId.set(post.id, post);
    }
    return flattenProfileMedia(
      [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    );
  }, [allPosts, data, userId]);
  const articles = useMemo(
    () => publishedArticles.filter((article) => article.authorId === userId),
    [publishedArticles, userId]
  );

  if (failed) {
    return (
      <View style={styles.status}>
        <Text accessibilityRole="alert" style={[styles.statusText, { color: theme.text }]}>
          {t('common.loadFailed')}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.retryButton,
            { backgroundColor: theme.accentSoft },
            pressed && {
              opacity: Motion.pressedOpacity,
              transform: [{ scale: Motion.pressedScale }],
            },
          ]}
          onPress={() => {
            setFailed(false);
            setAttempt((previous) => previous + 1);
          }}>
          <Text style={[styles.retryText, { color: theme.accent }]} numberOfLines={1}>
            {t('common.retry')}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (data === undefined) {
    return <ProfileSkeleton label={t('common.loading')} />;
  }

  if (data === null) {
    return (
      <Text style={[styles.status, styles.statusText, { color: theme.textSecondary }]}>
        {t('profile.userNotFound')}
      </Text>
    );
  }

  const profile = suggestedUsers.find((user) => user.id === userId) ?? data.profile;
  // Private account: non-followers only see identity + the lock notice.
  const locked =
    resolveProfileMode(profile) === 'private' && !profile.isFollowing && !isOwnOtherProfile;
  // Safety states: suspended/banned (operator), blocked and muted (viewer)
  // all hide the profile's content behind a notice.
  const moderation = resolveModerationStatus(profile);
  const moderated = moderation !== 'active' && !isOwnOtherProfile;
  const isBlocked = blockedUserIds.has(userId) && !isOwnOtherProfile;
  const isMuted = mutedUserIds.has(userId) && !isOwnOtherProfile;
  const contentHidden = locked || moderated || isBlocked || isMuted;
  const identityOnly = moderated || isBlocked;
  const headerComponent = (
        <View style={{ borderBottomWidth: Hairline, borderBottomColor: theme.border }}>
          <View style={[styles.banner, { backgroundColor: profile.bannerColor }]}>
            {profile.bannerUrl ? (
              <Image
                source={{ uri: profile.bannerUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : null}
          </View>
          <View style={styles.profileBody}>
            <View style={styles.avatarRow}>
              <View style={styles.avatarOffset}>
                <Avatar name={profile.displayName} color={profile.avatarColor} uri={profile.avatarUrl} size={84}
                  borderWidth={4} borderColor={theme.background} />
              </View>
              {moderated ? null : isOwnOtherProfile ? (
                <Pressable
                  onPress={() => void switchProfile(userId)}
                  accessibilityRole="button"
                  accessibilityLabel={t('account.switchProfile')}
                  style={({ pressed }) => [
                    styles.switchButton,
                    {
                      backgroundColor: theme.inverseBg,
                      opacity: pressed ? Motion.pressedOpacity : 1,
                    },
                  ]}>
                  <AppIcon name="switchProfile" size={IconSize.small} color={theme.inverseText} />
                  <Text style={[styles.switchButtonText, { color: theme.inverseText }]}>
                    {t('account.switchProfile')}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.profileActions}>
                  {!isBlocked && (
                    <Pressable
                      onPress={() => router.push(`/messages/${userId}`)}
                      accessibilityRole="button"
                      accessibilityLabel={t('messages.messageUser', {
                        name: profile.displayName,
                      })}
                      style={({ pressed }) => [
                        styles.messageButton,
                        { borderColor: theme.borderStrong },
                        pressed && { opacity: Motion.pressedOpacity },
                      ]}>
                      <AppIcon name="mail" size={IconSize.small} color={theme.text} />
                    </Pressable>
                  )}
                  {isBlocked ? (
                    <Pressable
                      onPress={() => void unblockWithToast(profile)}
                      accessibilityRole="button"
                      accessibilityLabel={t('safety.unblockUser', { handle: profile.handle })}
                      style={({ pressed }) => [
                        styles.unblockButton,
                        {
                          backgroundColor: theme.inverseBg,
                          opacity: pressed ? Motion.pressedOpacity : 1,
                        },
                      ]}>
                      <Text style={[styles.switchButtonText, { color: theme.inverseText }]}>
                        {t('safety.unblock')}
                      </Text>
                    </Pressable>
                  ) : (
                    <FollowButton userId={userId} />
                  )}
                  <ProfileMoreMenu user={profile} />
                </View>
              )}
            </View>
            <View style={styles.nameRow}>
              <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>
                {profile.displayName}
              </Text>
              {profile.verified && <AppIcon name="verified" size={IconSize.small} color={theme.accent} />}
              {resolveProfileMode(profile) === 'private' && (
                <AppIcon name="lock" size={IconSize.small} color={theme.textSecondary} />
              )}
              {resolveProfileMode(profile) === 'creator' && (
                <AppIcon name="insights" size={IconSize.small} color={theme.textSecondary} />
              )}
            </View>
            <Text style={[styles.handle, { color: theme.textSecondary }]}>@{profile.handle}</Text>
            {!identityOnly && profile.bio.length > 0 && (
              <RichPostText content={profile.bio} style={styles.bio} />
            )}
            {!locked && !identityOnly && profile.linkUrl ? (
              <ProfileWebsiteLink linkUrl={profile.linkUrl} />
            ) : null}
            {!identityOnly && (
            <View style={styles.stats}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: locked }}
                disabled={locked}
                accessibilityLabel={t('profile.showFollowing', { count: profile.followingCount })}
                onPress={() =>
                  router.push({
                    pathname: '/profile/[id]/connections',
                    params: { id: profile.id, tab: 'following' },
                  })
                }>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  {t('profile.followingCount', {
                    count: formatCount(profile.followingCount, locale),
                  })}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: locked }}
                disabled={locked}
                accessibilityLabel={t('profile.showFollowers', { count: profile.followersCount })}
                onPress={() =>
                  router.push({
                    pathname: '/profile/[id]/connections',
                    params: { id: profile.id, tab: 'followers' },
                  })
                }>
                <Text style={[styles.statText, { color: theme.textSecondary }]}>
                  {t('profile.followersCount', {
                    count: formatCount(profile.followersCount, locale),
                  })}
                </Text>
              </Pressable>
            </View>
            )}
          </View>
          {!contentHidden && (
            <NativeSegmentedTabs
              items={[
                { id: 'posts', label: t('profile.posts') },
                { id: 'media', label: t('explore.media') },
                { id: 'articles', label: t('profile.articles') },
              ]}
              selectedId={tab} onSelect={setTab}
            />
          )}
        </View>
  );
  if (!contentHidden && tab === 'media') {
    return (
      <FlatList<ProfileMediaItem>
        key="media-grid"
        data={mediaItems}
        numColumns={3}
        columnWrapperStyle={styles.mediaRow}
        keyExtractor={(item) => item.key}
        renderItem={({ item, index }) => <ProfileMediaCell item={item} index={index} />}
        refreshControl={
          <AppRefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        ListHeaderComponent={headerComponent}
        ListEmptyComponent={
          <EmptyState icon="image" message={t('explore.noMediaResults')} />
        }
      />
    );
  }
  return (
    <FlatList<Post | Article>
      data={contentHidden ? [] : tab === 'posts' ? posts : articles}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => 'content' in item ? (
        <PostCard post={item} onLike={toggleLike} onRepost={toggleRepost}
          onBookmark={toggleBookmark} hideAuthorLink showPinnedBadge />
      ) : <ArticleCard article={item} variant="list" />}
      refreshControl={
        <AppRefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
      }
      ListHeaderComponent={headerComponent}
      ListEmptyComponent={
        moderated ? (
          <EmptyState
            icon="shield"
            title={t(moderation === 'banned' ? 'safety.bannedTitle' : 'safety.suspendedTitle')}
            message={t(moderation === 'banned' ? 'safety.bannedBody' : 'safety.suspendedBody')}
          />
        ) : isBlocked ? (
          <EmptyState
            icon="block"
            title={t('safety.blockedNoticeTitle', { handle: profile.handle })}
            message={t('safety.blockedNoticeBody')}>
            <Pressable
              onPress={() => void unblockWithToast(profile)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.noticeButton,
                { backgroundColor: theme.accent, opacity: pressed ? Motion.pressedOpacity : 1 },
              ]}>
              <Text style={[styles.switchButtonText, { color: theme.inverseText }]}>
                {t('safety.unblock')}
              </Text>
            </Pressable>
          </EmptyState>
        ) : isMuted ? (
          <EmptyState icon="mute" message={t('safety.mutedNoticeBody')}>
            <Pressable
              onPress={() => void unmuteWithToast(profile)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.noticeButton,
                { backgroundColor: theme.accent, opacity: pressed ? Motion.pressedOpacity : 1 },
              ]}>
              <Text style={[styles.switchButtonText, { color: theme.inverseText }]}>
                {t('safety.unmute')}
              </Text>
            </Pressable>
          </EmptyState>
        ) : locked ? (
          <EmptyState
            icon="lock"
            title={t('profile.privateAccountTitle')}
            message={t('profile.privateAccountBody')}
          />
        ) : (
          <EmptyState
            icon={tab === 'posts' ? 'editNote' : 'book'}
            message={tab === 'posts' ? t('profile.noPostsYet') : t('profile.noPublicArticles')}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  switchButtonText: { fontSize: 14, fontWeight: '700' },
  profileActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  messageButton: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockButton: {
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeButton: {
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: Hairline,
  },
  back: { minWidth: TouchTarget, minHeight: TouchTarget, justifyContent: 'center', alignItems: 'center' },
  title: { flexShrink: 1, ...Typography.headline },
  status: { padding: Spacing.xxxl, textAlign: 'center', alignItems: 'center', gap: Spacing.lg },
  statusText: { ...Typography.subhead },
  retryButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
  },
  retryText: { ...Typography.subheadStrong },
  banner: { height: 124, overflow: 'hidden' },
  profileBody: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: Spacing.sm,
  },
  avatarOffset: { marginTop: -42 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { ...Typography.title, flexShrink: 1 },
  handle: { ...Typography.subhead, marginTop: Spacing.xxs },
  bio: { marginTop: Spacing.md, ...Typography.callout },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.lg, marginTop: Spacing.md },
  statText: { ...Typography.subhead },
  mediaRow: { gap: 2, marginBottom: 2 },
});
