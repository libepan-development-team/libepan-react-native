import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  DesktopRightRailWidth,
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatCount } from '@/utils/format';
import { openHashtag } from '@/utils/openHashtag';
import { addSearchHistory } from '@/utils/searchHistory';

import { AppIcon } from './AppIcon';
import { UserRow } from './UserRow';

export function DesktopRightRail() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const {
    exploreQuery,
    setExploreQuery,
    trends,
    suggestedUsers,
    publishedArticles,
    mutedUserIds,
    currentUser,
  } = useFeed();

  const postsCountLabel = (count: number) =>
    t('common.postsCount', { count }).replace(String(count), formatCount(count, locale));

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.searchBox,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <AppIcon name="search" size={IconSize.small} color={theme.textTertiary} />
        <TextInput
          accessibilityLabel={t('explore.placeholder')}
          value={exploreQuery}
          onChangeText={setExploreQuery}
          onSubmitEditing={(event) => {
            addSearchHistory(currentUser?.id ?? null, event.nativeEvent.text);
            router.push('/explore');
          }}
          placeholder={t('explore.placeholder')}
          placeholderTextColor={theme.textTertiary}
          returnKeyType="search"
          style={[styles.searchInput, { color: theme.text }]}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
            },
          ]}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('explore.trends')}
            onPress={() => router.push('/explore')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.cardHeading,
              (pressed || hovered) && { opacity: Motion.pressedOpacity },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
              {t('explore.trends')}
            </Text>
            <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
          </Pressable>

          {trends.slice(0, 4).map((trend, index) => (
            <Pressable
              key={trend.id}
              accessibilityRole="link"
              accessibilityLabel={t('post.hashtagPage', { tag: trend.topic })}
              onPress={() => openHashtag(trend.tag ?? trend.topic)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.trendRow,
                { borderTopColor: theme.border },
                (pressed || hovered) && { backgroundColor: theme.backgroundSelected },
              ]}>
              <View style={styles.trendText}>
                <Text
                  style={[styles.trendCategory, { color: theme.textSecondary }]}
                  numberOfLines={1}>
                  {index + 1} ·{' '}
                  {trend.category === 'trending'
                    ? t('explore.trending')
                    : trend.category === 'hashtagTrend'
                      ? t('explore.trendCategory')
                      : trend.category}
                </Text>
                <Text style={[styles.trendTopic, { color: theme.text }]} numberOfLines={1}>
                  {trend.topic}
                </Text>
                <Text style={[styles.trendCount, { color: theme.textSecondary }]} numberOfLines={1}>
                  {postsCountLabel(trend.postCount)}
                </Text>
              </View>
              <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
            </Pressable>
          ))}
        </View>

        {publishedArticles.length > 0 && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
              },
            ]}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('explore.featuredArticles')}
              onPress={() => router.push('/explore')}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.cardHeading,
                (pressed || hovered) && { opacity: Motion.pressedOpacity },
              ]}>
              <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                {t('explore.featuredArticles')}
              </Text>
              <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
            </Pressable>
            {publishedArticles.slice(0, 2).map((article) => (
              <Pressable
                key={article.id}
                accessibilityRole="link"
                accessibilityLabel={article.title}
                onPress={() =>
                  router.push({ pathname: '/article/[id]', params: { id: article.id } })
                }
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.articleRow,
                  { borderTopColor: theme.border },
                  (pressed || hovered) && { backgroundColor: theme.backgroundSelected },
                ]}>
                <Text style={[styles.articleTitle, { color: theme.text }]} numberOfLines={2}>
                  {article.title}
                </Text>
                <Text
                  style={[styles.articleMeta, { color: theme.textSecondary }]}
                  numberOfLines={1}>
                  {article.author.displayName} ·{' '}
                  {t('article.readingTimeShort', { minutes: article.readingMinutes })}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
            },
          ]}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('explore.recommendedUsers')}
            onPress={() => router.push('/explore')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.cardHeading,
              (pressed || hovered) && { opacity: Motion.pressedOpacity },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
              {t('explore.recommendedUsers')}
            </Text>
            <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
          </Pressable>
          {suggestedUsers
            .filter((user) => !mutedUserIds.has(user.id))
            .slice(0, 3)
            .map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: DesktopRightRailWidth,
    minWidth: 0,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  searchBox: {
    height: TouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: Hairline,
  },
  searchInput: {
    ...Typography.subhead,
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  card: {
    borderWidth: Hairline,
    borderRadius: Radius.large,
    overflow: 'hidden',
    paddingTop: Spacing.sm,
  },
  cardHeading: {
    minHeight: TouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  cardTitle: {
    ...Typography.headline,
    fontWeight: '700',
    flex: 1,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: Hairline,
  },
  trendText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  trendCategory: {
    ...Typography.caption,
  },
  trendTopic: {
    ...Typography.callout,
    fontWeight: '700',
  },
  trendCount: {
    ...Typography.caption,
  },
  articleRow: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: Hairline,
  },
  articleTitle: {
    ...Typography.subheadStrong,
  },
  articleMeta: {
    ...Typography.caption,
  },
});
