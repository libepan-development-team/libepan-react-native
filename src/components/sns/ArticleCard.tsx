import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hairline, IconSize, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Article } from '@/types/sns';
import { formatCount, formatRelativeTime, stripMarkdownSyntax } from '@/utils/format';
import { openHashtag } from '@/utils/openHashtag';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';

export interface ArticleCardProps {
  article: Article;
  variant?: 'embedded' | 'list';
  onPress?: () => void;
}

export function ArticleCard({ article, variant = 'list', onPress }: ArticleCardProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();
  const isDraft = article.status === 'draft';
  const excerpt =
    article.subtitle.trim().length > 0
      ? article.subtitle
      : stripMarkdownSyntax(article.body).slice(0, 110);

  const handleOpen = () => {
    if (onPress) {
      onPress();
      return;
    }
    if (isDraft) {
      router.push({
        pathname: '/article/new',
        params: { draftId: article.id },
      });
    } else {
      router.push(`/article/${article.id}`);
    }
  };

  if (variant === 'embedded') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={article.title.trim() || t('article.untitled')}
        onPress={handleOpen}
        style={({ pressed }) => [
          styles.embeddedCard,
          {
            borderColor: theme.border,
            backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          },
        ]}>
        <View style={[styles.embeddedCover, { backgroundColor: article.coverColors[0] }]}>
          <View style={[styles.coverGlow, { backgroundColor: article.coverColors[1] }]} />
          <View style={styles.embeddedBadgeRow}>
            <View style={styles.coverBadge}>
              <AppIcon name="article" size={12} color="#FFFFFF" />
              <Text style={styles.coverBadgeText}>{t('article.title')}</Text>
            </View>
            <View style={styles.readTimeBadge}>
              <Text style={styles.readTimeText}>
                {t('article.readingTimeShort', {
                  minutes: article.readingMinutes,
                })}
              </Text>
            </View>
          </View>
          <Text style={styles.embeddedCoverTitle} numberOfLines={2}>
            {article.title.trim() || t('article.untitled')}
          </Text>
        </View>

        <View style={styles.embeddedFooter}>
          {excerpt.length > 0 && (
            <Text
              style={[styles.embeddedExcerpt, { color: theme.textSecondary }]}
              numberOfLines={2}>
              {excerpt}
            </Text>
          )}
          <View style={styles.embeddedMeta}>
            <Text style={[styles.embeddedMetaText, { color: theme.textSecondary }]}>
              {t('article.readArticle', { name: article.author.displayName })}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={article.title.trim() || t('article.untitled')}
      onPress={handleOpen}
      style={({ pressed }) => [
        styles.listCard,
        {
          borderBottomColor: theme.border,
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
        },
      ]}>
      <View style={styles.listHeader}>
        <Avatar
          name={article.author.displayName}
          color={article.author.avatarColor}
          uri={article.author.avatarUrl}
          size={24}
        />
        <Text style={[styles.listAuthor, { color: theme.text }]} numberOfLines={1}>
          {article.author.displayName}
        </Text>
        {article.author.verified && <AppIcon name="verified" size={14} color={theme.accent} />}
        <Text style={[styles.listDot, { color: theme.textSecondary }]}>·</Text>
        <Text style={[styles.listTime, { color: theme.textSecondary }]}>
          {formatRelativeTime(article.publishedAt ?? article.updatedAt, undefined, locale)}
        </Text>
        {isDraft && (
          <View style={[styles.draftPill, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.draftText, { color: theme.accent }]}>{t('article.draft')}</Text>
          </View>
        )}
      </View>

      <View style={styles.listMain}>
        <View style={styles.listTextCol}>
          <Text style={[styles.listTitle, { color: theme.text }]} numberOfLines={2}>
            {article.title.trim() || t('article.untitled')}
          </Text>
          {excerpt.length > 0 && (
            <Text style={[styles.listExcerpt, { color: theme.textSecondary }]} numberOfLines={2}>
              {excerpt}
            </Text>
          )}
        </View>

        <View style={[styles.thumb, { backgroundColor: article.coverColors[0] }]}>
          <View style={[styles.thumbGlow, { backgroundColor: article.coverColors[1] }]} />
          <AppIcon name="article" size={IconSize.medium} color="#FFFFFF" />
        </View>
      </View>

      <View style={styles.listFooter}>
        <View style={styles.tagsRow}>
          <View style={[styles.metaChip, { backgroundColor: theme.backgroundElement }]}>
            <AppIcon name="clock" size={13} color={theme.textSecondary} />
            <Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
              {t('article.readingTimeShort', {
                minutes: article.readingMinutes,
              })}
            </Text>
          </View>
          {article.tags.slice(0, 2).map((tag) => (
            <Pressable
              key={tag}
              accessibilityRole="link"
              accessibilityLabel={t('post.hashtagPage', { tag })}
              hitSlop={{
                top: 12,
                bottom: 12,
                left: Spacing.xs,
                right: Spacing.xs,
              }}
              onPress={(event) => {
                event.stopPropagation();
                openHashtag(tag);
              }}>
              <Text style={[styles.tagLabel, { color: theme.accent }]}>#{tag}</Text>
            </Pressable>
          ))}
        </View>

        {!isDraft ? (
          <View style={styles.statsInline}>
            <View style={styles.statItem}>
              <AppIcon
                name={article.viewerState.liked ? 'likeFilled' : 'like'}
                size={14}
                color={article.viewerState.liked ? theme.like : theme.textSecondary}
              />
              <Text style={[styles.statCount, { color: theme.textSecondary }]}>
                {formatCount(article.stats.likes, locale)}
              </Text>
            </View>
            <View style={styles.statItem}>
              <AppIcon
                name={article.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                size={14}
                color={article.viewerState.bookmarked ? theme.accent : theme.textSecondary}
              />
              <Text style={[styles.statCount, { color: theme.textSecondary }]}>
                {formatCount(article.stats.bookmarks, locale)}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={[styles.editHint, { color: theme.accent }]}>
            {t('article.continueEditing')}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  embeddedCard: {
    marginTop: Spacing.md,
    borderRadius: Radius.medium,
    borderWidth: Hairline,
    overflow: 'hidden',
  },
  embeddedCover: {
    padding: Spacing.lg,
    minHeight: 118,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -36,
    top: -36,
    width: 170,
    height: 170,
    borderRadius: Radius.pill,
    opacity: 0.42,
  },
  embeddedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  coverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: 'rgba(0,0,0,0.34)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  coverBadgeText: {
    color: '#FFFFFF',
    ...Typography.captionStrong,
  },
  readTimeBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  readTimeText: {
    color: '#FFFFFF',
    ...Typography.caption,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  embeddedCoverTitle: {
    color: '#FFFFFF',
    ...Typography.headline,
    fontWeight: '700',
  },
  embeddedFooter: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  embeddedExcerpt: {
    ...Typography.footnote,
  },
  embeddedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  embeddedMetaText: {
    ...Typography.captionStrong,
  },
  listCard: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: Hairline,
    gap: Spacing.md,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  listAuthor: {
    ...Typography.footnote,
    fontWeight: '600',
    flexShrink: 1,
  },
  listDot: {
    ...Typography.footnote,
  },
  listTime: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  draftPill: {
    marginLeft: 'auto',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
    borderRadius: Radius.pill,
  },
  draftText: {
    ...Typography.captionStrong,
  },
  listMain: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'center',
  },
  listTextCol: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xs,
  },
  listTitle: {
    ...Typography.headline,
    fontWeight: '700',
  },
  listExcerpt: {
    ...Typography.footnote,
  },
  thumb: {
    width: 78,
    height: 78,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  thumbGlow: {
    position: 'absolute',
    right: -18,
    top: -18,
    width: 68,
    height: 68,
    borderRadius: Radius.pill,
    opacity: 0.45,
  },
  listFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
    borderRadius: Radius.pill,
  },
  metaChipText: {
    ...Typography.caption,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tagLabel: {
    ...Typography.captionStrong,
  },
  statsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statCount: {
    ...Typography.caption,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  editHint: {
    ...Typography.captionStrong,
  },
});
