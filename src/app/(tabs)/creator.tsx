import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/sns/AppIcon';
import { ColumnShell } from '@/components/sns/ColumnShell';
import { EmptyState } from '@/components/sns/EmptyState';
import { NativeSegmentedTabs } from '@/components/sns/NativeSegmentedTabs';
import { ProfileModeSelector } from '@/components/sns/ProfileModeSelector';
import { SidebarTrigger } from '@/components/sns/SidebarTrigger';
import {
  Hairline,
  IconSize,
  Motion,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useAppSettings } from '@/context/AppSettingsContext';
import { useFeed } from '@/context/FeedContext';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { ProfileMode } from '@/types/sns';
import {
  computeCreatorInsights,
  engagementOf,
  type CreatorPeriod,
} from '@/utils/creatorInsights';
import { formatCount } from '@/utils/format';
import { resolveProfileMode } from '@/utils/profileMode';

/**
 * Creator Hub: detailed insights for creator-mode profiles, computed
 * from the profile's own posts and published articles. Non-creator
 * profiles get an explanation plus a way to switch mode in place.
 */
export default function CreatorHubScreen() {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const { currentUser, allPosts, myArticles, fanClubs, isLoading, updateProfile } =
    useFeed();
  const { setProfileMode } = useAppSettings();
  const [period, setPeriod] = useState<CreatorPeriod>('28d');

  const mode = resolveProfileMode(currentUser);
  const insights = useMemo(
    () =>
      currentUser
        ? computeCreatorInsights({
            currentUserId: currentUser.id,
            allPosts,
            myArticles,
            fanClubs,
            period,
          })
        : null,
    [allPosts, currentUser, fanClubs, myArticles, period]
  );

  const selectMode = (next: ProfileMode) => {
    if (!currentUser) return;
    setProfileMode(next);
    void updateProfile({
      displayName: currentUser.displayName,
      handle: currentUser.handle,
      bio: currentUser.bio,
      profileMode: next,
    });
  };

  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <SidebarTrigger />
      <View style={styles.headerText}>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {t('creator.title')}
        </Text>
        <Text
          style={[styles.headerSubtitle, { color: theme.textSecondary }]}
          numberOfLines={1}>
          {currentUser ? `@${currentUser.handle}` : t('creator.subtitle')}
        </Text>
      </View>
      <AppIcon name="insights" size={IconSize.large} color={theme.text} />
    </View>
  );

  if (!currentUser || !insights) {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {header}
          {isLoading ? (
            <ActivityIndicator
              style={styles.loading}
              color={theme.accent}
              accessibilityLabel={t('common.loading')}
            />
          ) : null}
        </SafeAreaView>
      </ColumnShell>
    );
  }

  if (mode !== 'creator') {
    return (
      <ColumnShell>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {header}
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <EmptyState
              icon="insights"
              title={t('creator.notCreatorTitle')}
              message={t('creator.notCreatorBody')}
            />
            <ProfileModeSelector value={mode} onChange={selectMode} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings/privacy')}
              style={({ pressed }) => [
                styles.settingsLink,
                pressed && { opacity: Motion.pressedOpacity },
              ]}>
              <Text style={[styles.settingsLinkText, { color: theme.text }]}>
                {t('creator.openSettings')}
              </Text>
              <AppIcon name="chevronRight" size={IconSize.small} color={theme.textSecondary} />
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </ColumnShell>
    );
  }

  const ratePercent = `${(insights.engagementRate * 100).toFixed(1)}%`;
  const overview: { label: string; value: string }[] = [
    { label: t('creator.followers'), value: formatCount(currentUser.followersCount, locale) },
    { label: t('creator.totalViews'), value: formatCount(insights.totalViews, locale) },
    { label: t('creator.engagement'), value: formatCount(insights.totalEngagement, locale) },
    { label: t('creator.engagementRate'), value: ratePercent },
  ];

  // Bars show each item's share of its total (engagement items share the
  // engagement total; article views share total views) so the much larger
  // view counts do not flatten the engagement bars.
  const share = (value: number, total: number) =>
    total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  const breakdown: { label: string; value: number; widthPercent: number }[] = [
    {
      label: t('creator.likes'),
      value: insights.likes,
      widthPercent: share(insights.likes, insights.totalEngagement),
    },
    {
      label: t('creator.reposts'),
      value: insights.reposts,
      widthPercent: share(insights.reposts, insights.totalEngagement),
    },
    {
      label: t('creator.replies'),
      value: insights.replies,
      widthPercent: share(insights.replies, insights.totalEngagement),
    },
    {
      label: t('creator.bookmarks'),
      value: insights.bookmarks,
      widthPercent: share(insights.bookmarks, insights.totalEngagement),
    },
    {
      label: t('creator.articleViews'),
      value: insights.articleViews,
      widthPercent: share(insights.articleViews, insights.totalViews),
    },
  ];
  const dailyMax = Math.max(1, ...insights.daily.map((day) => day.engagement));
  const hasData = insights.postCount + insights.articleCount > 0;

  return (
    <ColumnShell>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {header}
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('creator.subtitle')}
          </Text>
          <NativeSegmentedTabs<CreatorPeriod>
            variant="pill"
            items={[
              { id: '7d', label: t('creator.period7') },
              { id: '28d', label: t('creator.period28') },
              { id: 'all', label: t('creator.periodAll') },
            ]}
            selectedId={period}
            onSelect={setPeriod}
          />
          <Text style={[styles.periodNote, { color: theme.textTertiary }]}>
            {t('creator.periodNote')}
          </Text>

          <View style={styles.overviewGrid}>
            {overview.map((item) => (
              <View
                key={item.label}
                style={[styles.overviewCard, { backgroundColor: theme.backgroundElement }]}>
                <Text style={[styles.overviewValue, { color: theme.text }]} numberOfLines={1}>
                  {item.value}
                </Text>
                <Text
                  style={[styles.overviewLabel, { color: theme.textSecondary }]}
                  numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>

          {!hasData ? (
            <EmptyState icon="insights" message={t('creator.noData')} />
          ) : (
            <>
              <SectionTitle
                title={t('creator.dailyEngagement')}
                trailing={period === 'all' ? t('creator.dailyLast28') : undefined}
              />
              <View
                style={styles.chart}
                accessibilityLabel={t('creator.dailyEngagement')}>
                {insights.daily.map((day) => (
                  <View key={day.dayKey} style={styles.chartColumn}>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height: Math.max(
                            day.engagement > 0 ? 4 : 2,
                            Math.round((day.engagement / dailyMax) * 96)
                          ),
                          backgroundColor:
                            day.engagement > 0 ? theme.accent : theme.backgroundSelected,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
              <View style={styles.chartAxis}>
                <Text style={[styles.axisLabel, { color: theme.textTertiary }]}>
                  {formatDay(insights.daily[0]?.date, locale)}
                </Text>
                <Text style={[styles.axisLabel, { color: theme.textTertiary }]}>
                  {formatDay(insights.daily[insights.daily.length - 1]?.date, locale)}
                </Text>
              </View>

              <SectionTitle title={t('creator.breakdown')} />
              <View style={styles.breakdown}>
                {breakdown.map((item) => (
                  <View key={item.label} style={styles.breakdownRow}>
                    <Text
                      style={[styles.breakdownLabel, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {item.label}
                    </Text>
                    <View
                      style={[styles.breakdownTrack, { backgroundColor: theme.backgroundElement }]}>
                      <View
                        style={[
                          styles.breakdownBar,
                          {
                            width: `${item.widthPercent}%`,
                            backgroundColor: theme.accent,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.breakdownValue, { color: theme.text }]}>
                      {formatCount(item.value, locale)}
                    </Text>
                  </View>
                ))}
              </View>

              {insights.topPosts.length > 0 && (
                <>
                  <SectionTitle title={t('creator.topPosts')} />
                  {insights.topPosts.map((post, index) => (
                    <Pressable
                      key={post.id}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({ pathname: '/post/[id]', params: { id: post.id } })
                      }
                      style={({ pressed }) => [
                        styles.rankRow,
                        index > 0 && {
                          borderTopWidth: Hairline,
                          borderTopColor: theme.border,
                        },
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}>
                      <Text style={[styles.rankNumber, { color: theme.textTertiary }]}>
                        {index + 1}
                      </Text>
                      <View style={styles.rankText}>
                        <Text style={[styles.rankTitle, { color: theme.text }]} numberOfLines={2}>
                          {post.content}
                        </Text>
                        <Text style={[styles.rankMeta, { color: theme.textSecondary }]}>
                          {t('creator.itemMeta', {
                            views: formatCount(post.stats.views, locale),
                            engagement: formatCount(engagementOf(post.stats), locale),
                          })}
                        </Text>
                      </View>
                      <AppIcon
                        name="chevronRight"
                        size={IconSize.small}
                        color={theme.textTertiary}
                      />
                    </Pressable>
                  ))}
                </>
              )}

              {insights.topArticles.length > 0 && (
                <>
                  <SectionTitle title={t('creator.topArticles')} />
                  {insights.topArticles.map((article, index) => (
                    <Pressable
                      key={article.id}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/article/[id]',
                          params: { id: article.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.rankRow,
                        index > 0 && {
                          borderTopWidth: Hairline,
                          borderTopColor: theme.border,
                        },
                        pressed && { backgroundColor: theme.backgroundElement },
                      ]}>
                      <Text style={[styles.rankNumber, { color: theme.textTertiary }]}>
                        {index + 1}
                      </Text>
                      <View style={styles.rankText}>
                        <Text style={[styles.rankTitle, { color: theme.text }]} numberOfLines={2}>
                          {article.title}
                        </Text>
                        <Text style={[styles.rankMeta, { color: theme.textSecondary }]}>
                          {t('creator.itemMeta', {
                            views: formatCount(article.stats.views, locale),
                            engagement: formatCount(engagementOf(article.stats), locale),
                          })}
                        </Text>
                      </View>
                      <AppIcon
                        name="chevronRight"
                        size={IconSize.small}
                        color={theme.textTertiary}
                      />
                    </Pressable>
                  ))}
                </>
              )}
            </>
          )}

          {insights.fanClub && (
            <>
              <SectionTitle title={t('creator.fanClub')} />
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/fan-clubs/[id]',
                    params: { id: insights.fanClub?.id ?? '' },
                  })
                }
                style={({ pressed }) => [
                  styles.fanClubRow,
                  pressed && { backgroundColor: theme.backgroundElement },
                ]}>
                <AppIcon name="fanClub" size={IconSize.large} color={theme.text} />
                <View style={styles.rankText}>
                  <Text style={[styles.rankTitle, { color: theme.text }]} numberOfLines={1}>
                    {insights.fanClub.name}
                  </Text>
                  <Text style={[styles.rankMeta, { color: theme.textSecondary }]}>
                    {t('creator.fanClubMembers', {
                      count: formatCount(insights.fanClub.memberCount, locale),
                    })}
                    {' · '}
                    {t('creator.fanClubPosts', {
                      count: formatCount(insights.fanClub.postCount, locale),
                    })}
                  </Text>
                </View>
                <AppIcon name="chevronRight" size={IconSize.small} color={theme.textTertiary} />
              </Pressable>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ColumnShell>
  );
}

function SectionTitle({ title, trailing }: { title: string; trailing?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.sectionTitleRow, { borderTopColor: theme.border }]}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {trailing ? (
        <Text style={[styles.sectionTrailing, { color: theme.textTertiary }]}>{trailing}</Text>
      ) : null}
    </View>
  );
}

function formatDay(date: Date | undefined, locale: string): string {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' }).format(date);
  } catch {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { padding: Spacing.xxxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: Hairline,
  },
  headerText: { flex: 1, minWidth: 0 },
  headerTitle: { ...Typography.headline },
  headerSubtitle: { ...Typography.footnote },
  body: { paddingHorizontal: Spacing.lg, paddingBottom: 120 },
  subtitle: { ...Typography.subhead, paddingTop: Spacing.lg, paddingBottom: Spacing.md },
  periodNote: { ...Typography.caption, paddingTop: Spacing.sm },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  overviewCard: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: Radius.large,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    gap: Spacing.xxs,
  },
  overviewValue: {
    ...Typography.largeTitle,
    fontVariant: ['tabular-nums'],
  },
  overviewLabel: { ...Typography.footnote, fontWeight: '600' },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.xxl,
    paddingTop: Spacing.lg,
    borderTopWidth: Hairline,
  },
  sectionTitle: { ...Typography.headline },
  sectionTrailing: { ...Typography.caption },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 112,
    paddingTop: Spacing.lg,
  },
  chartColumn: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  chartBar: { borderRadius: 3, minHeight: 2 },
  chartAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
  },
  axisLabel: { ...Typography.caption, fontVariant: ['tabular-nums'] },
  breakdown: { gap: Spacing.md, paddingTop: Spacing.lg },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  breakdownLabel: { ...Typography.subhead, width: 104 },
  breakdownTrack: { flex: 1, height: 8, borderRadius: Radius.pill, overflow: 'hidden' },
  breakdownBar: { height: '100%', borderRadius: Radius.pill, minWidth: 0 },
  breakdownValue: {
    ...Typography.subheadStrong,
    width: 56,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget,
    paddingVertical: Spacing.md,
  },
  rankNumber: {
    ...Typography.headline,
    width: 20,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rankText: { flex: 1, minWidth: 0, gap: Spacing.xxs },
  rankTitle: { ...Typography.callout, fontWeight: '600' },
  rankMeta: { ...Typography.footnote, fontVariant: ['tabular-nums'] },
  fanClubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget,
    paddingVertical: Spacing.md,
  },
  settingsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  settingsLinkText: { ...Typography.callout, fontWeight: '600' },
});
