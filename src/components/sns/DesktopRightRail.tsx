import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DesktopRightRailWidth } from '@/constants/theme';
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
  const { exploreQuery, setExploreQuery, trends, suggestedUsers, publishedArticles } = useFeed();

  const postsCountLabel = (count: number) =>
    t('common.postsCount', { count }).replace(String(count), formatCount(count, locale));

  return (
    <View style={styles.container}>
      <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement }]}>
        <AppIcon name="search" size={18} color={theme.textSecondary} />
        <TextInput
          accessibilityLabel={t('explore.placeholder')}
          value={exploreQuery}
          onChangeText={setExploreQuery}
          onSubmitEditing={(event) => {
            addSearchHistory(event.nativeEvent.text);
            router.push('/explore');
          }}
          placeholder={t('explore.placeholder')}
          placeholderTextColor={theme.textSecondary}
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
              (pressed || hovered) && { opacity: 0.76 },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
              {t('explore.trends')}
            </Text>
            <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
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
              <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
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
                (pressed || hovered) && { opacity: 0.76 },
              ]}>
              <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                {t('explore.featuredArticles')}
              </Text>
              <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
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
              (pressed || hovered) && { opacity: 0.76 },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
              {t('explore.recommendedUsers')}
            </Text>
            <AppIcon name="chevronRight" size={18} color={theme.textSecondary} />
          </Pressable>
          {suggestedUsers.slice(0, 3).map((user) => (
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
    paddingTop: 10,
    paddingBottom: 16,
    gap: 14,
  },
  searchBox: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    fontSize: 14,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 24,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    overflow: 'hidden',
    paddingTop: 8,
  },
  cardHeading: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  trendRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  trendText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  trendCategory: {
    fontSize: 12,
  },
  trendTopic: {
    fontSize: 15,
    fontWeight: '800',
  },
  trendCount: {
    fontSize: 12,
  },
  articleRow: {
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  articleTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  articleMeta: {
    fontSize: 12,
  },
});
