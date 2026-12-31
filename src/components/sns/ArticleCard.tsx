import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      router.push({ pathname: '/article/new', params: { draftId: article.id } });
    } else {
      router.push(`/article/${article.id}`);
    }
  };

  if (variant === 'embedded') {
    return (
      <Pressable
        onPress={handleOpen}
        style={({ pressed }) => [
          styles.embeddedCard,
          {
            borderColor: theme.borderStrong,
            backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          },
        ]}>
        <View style={[styles.embeddedCover, { backgroundColor: article.coverColors[0] }]}>
          <View
            style={[
              styles.coverGlow,
              { backgroundColor: article.coverColors[1] },
            ]}
          />
          <View style={styles.embeddedBadgeRow}>
            <View style={styles.coverBadge}>
              <AppIcon name="article" size={12} color="#FFFFFF" />
              <Text style={styles.coverBadgeText}>{t('article.title')}</Text>
            </View>
            <View style={styles.readTimeBadge}>
              <Text style={styles.readTimeText}>
                {t('article.readingTimeShort', { minutes: article.readingMinutes })}
              </Text>
            </View>
          </View>
          <Text style={styles.embeddedCoverTitle} numberOfLines={2}>
            {article.title.trim() || t('article.untitled')}
          </Text>
        </View>

        <View style={styles.embeddedFooter}>
          {excerpt.length > 0 && (
            <Text style={[styles.embeddedExcerpt, { color: theme.textSecondary }]} numberOfLines={2}>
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
      onPress={handleOpen}
      style={({ pressed }) => [
        styles.listCard,
        {
          borderBottomColor: theme.border,
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
        },
      ]}>
      <View style={styles.listHeader}>
        <Avatar name={article.author.displayName} color={article.author.avatarColor} uri={article.author.avatarUrl} size={24} />
        <Text style={[styles.listAuthor, { color: theme.text }]} numberOfLines={1}>
          {article.author.displayName}
        </Text>
        {article.author.verified && <AppIcon name="verified" size={13} color={theme.accent} />}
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
          <AppIcon name="article" size={22} color="#FFFFFF" />
        </View>
      </View>

      <View style={styles.listFooter}>
        <View style={styles.tagsRow}>
          <View style={[styles.metaChip, { backgroundColor: theme.backgroundElement }]}>
            <AppIcon name="clock" size={12} color={theme.textSecondary} />
            <Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
              {t('article.readingTimeShort', { minutes: article.readingMinutes })}
            </Text>
          </View>
          {article.tags.slice(0, 2).map((tag) => (
            <Pressable
              key={tag}
              accessibilityRole="link"
              accessibilityLabel={t('post.hashtagPage', { tag })}
              hitSlop={6}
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
                size={13}
                color={article.viewerState.liked ? theme.like : theme.textSecondary}
              />
              <Text style={[styles.statCount, { color: theme.textSecondary }]}>
                {formatCount(article.stats.likes, locale)}
              </Text>
            </View>
            <View style={styles.statItem}>
              <AppIcon
                name={article.viewerState.bookmarked ? 'bookmarkFilled' : 'bookmark'}
                size={13}
                color={article.viewerState.bookmarked ? theme.accent : theme.textSecondary}
              />
              <Text style={[styles.statCount, { color: theme.textSecondary }]}>
                {formatCount(article.stats.bookmarks, locale)}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={[styles.editHint, { color: theme.accent }]}>{t('article.continueEditing')}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  embeddedCard: {
    marginTop: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  embeddedCover: {
    padding: 16,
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
    borderRadius: 85,
    opacity: 0.42,
  },
  embeddedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  coverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.34)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  readTimeBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  readTimeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  embeddedCoverTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
  },
  embeddedFooter: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
  },
  embeddedExcerpt: {
    fontSize: 13,
    lineHeight: 19,
  },
  embeddedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  embeddedMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listAuthor: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  listDot: {
    fontSize: 13,
  },
  listTime: {
    fontSize: 12,
  },
  draftPill: {
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  draftText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listMain: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  listTextCol: {
    flex: 1,
    gap: 5,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
  },
  listExcerpt: {
    fontSize: 13,
    lineHeight: 19,
  },
  thumb: {
    width: 78,
    height: 78,
    borderRadius: 12,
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
    borderRadius: 34,
    opacity: 0.45,
  },
  listFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tagLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statCount: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  editHint: {
    fontSize: 12,
    fontWeight: '700',
  },
});
