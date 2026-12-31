import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleCard } from '@/components/sns/ArticleCard';
import { Avatar } from '@/components/sns/Avatar';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { FollowButton } from '@/components/sns/FollowButton';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { PostCard } from '@/components/sns/PostCard';
import { RichPostText } from '@/components/sns/RichPostText';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Article, Post } from '@/types/sns';
import { formatCount } from '@/utils/format';
import { sortProfilePosts } from '@/utils/posts';

import { OwnProfile } from '../(tabs)/profile';

type ProfileData = NonNullable<Awaited<ReturnType<ReturnType<typeof useFeed>['loadProfile']>>>;
type ProfileTab = 'posts' | 'articles';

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
        style={styles.back}
        onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
        <AppIcon name="back" size={22} color={theme.text} />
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
          <ActivityIndicator style={styles.status} color={theme.accent} accessibilityLabel={t('common.loading')} />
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
    allPosts, suggestedUsers, publishedArticles, loadProfile, toggleLike, toggleRepost, toggleBookmark,
  } = useFeed();
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<ProfileData | null>();
  const [failed, setFailed] = useState(false);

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
  const articles = useMemo(
    () => publishedArticles.filter((article) => article.authorId === userId),
    [publishedArticles, userId]
  );

  if (failed) {
    return (
      <View style={styles.status}>
        <Text accessibilityRole="alert" style={{ color: theme.text }}>
          {t('common.loadFailed')}
        </Text>
        <Pressable accessibilityRole="button" style={styles.back} onPress={() => {
          setFailed(false);
          setAttempt((previous) => previous + 1);
        }}>
          <Text style={{ color: theme.accent }} numberOfLines={1}>
            {t('common.retry')}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (data === undefined) {
    return <ActivityIndicator style={styles.status} color={theme.accent} accessibilityLabel={t('common.loading')} />;
  }

  if (data === null) {
    return (
      <Text style={[styles.status, { color: theme.textSecondary }]}>
        {t('profile.userNotFound')}
      </Text>
    );
  }

  const profile = suggestedUsers.find((user) => user.id === userId) ?? data.profile;
  return (
    <FlatList<Post | Article>
      data={tab === 'posts' ? posts : articles}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => 'content' in item ? (
        <PostCard post={item} onLike={toggleLike} onRepost={toggleRepost}
          onBookmark={toggleBookmark} hideAuthorLink showPinnedBadge />
      ) : <ArticleCard article={item} variant="list" />}
      ListHeaderComponent={
        <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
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
                <Avatar name={profile.displayName} color={profile.avatarColor} uri={profile.avatarUrl} size={78}
                  borderWidth={4} borderColor={theme.background} />
              </View>
              <FollowButton userId={userId} />
            </View>
            <View style={styles.nameRow}>
              <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>
                {profile.displayName}
              </Text>
              {profile.verified && <AppIcon name="verified" size={18} color={theme.accent} />}
            </View>
            <Text style={{ color: theme.textSecondary }}>@{profile.handle}</Text>
            {profile.bio.length > 0 && <RichPostText content={profile.bio} style={styles.bio} />}
            <View style={styles.stats}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('profile.showFollowing', { count: profile.followingCount })}
                onPress={() =>
                  router.push({
                    pathname: '/profile/[id]/connections',
                    params: { id: profile.id, tab: 'following' },
                  })
                }>
                <Text style={{ color: theme.textSecondary }}>
                  {t('profile.followingCount', {
                    count: formatCount(profile.followingCount, locale),
                  })}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('profile.showFollowers', { count: profile.followersCount })}
                onPress={() =>
                  router.push({
                    pathname: '/profile/[id]/connections',
                    params: { id: profile.id, tab: 'followers' },
                  })
                }>
                <Text style={{ color: theme.textSecondary }}>
                  {t('profile.followersCount', {
                    count: formatCount(profile.followersCount, locale),
                  })}
                </Text>
              </Pressable>
            </View>
          </View>
          <NativeSegmentedTabs
            items={[
              { id: 'posts', label: t('profile.posts') },
              { id: 'articles', label: t('profile.articles') },
            ]}
            selectedId={tab} onSelect={setTab}
          />
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.status, { color: theme.textSecondary }]}>
          {tab === 'posts' ? t('profile.noPostsYet') : t('profile.noPublicArticles')}
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  title: { flexShrink: 1, fontSize: 19, fontWeight: '800' },
  status: { padding: 32, textAlign: 'center', alignItems: 'center' },
  banner: { height: 124, overflow: 'hidden' },
  profileBody: { paddingHorizontal: 16, paddingBottom: 14 },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  avatarOffset: { marginTop: -34 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontSize: 21, fontWeight: '800', flexShrink: 1 },
  bio: { marginTop: 10 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
});
