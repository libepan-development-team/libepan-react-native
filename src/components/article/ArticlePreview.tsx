import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { ArticleBody } from '@/components/sns/ArticleBody';
import { Avatar } from '@/components/sns/Avatar';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';
import { formatFullDate } from '@/utils/format';

interface ArticlePreviewProps {
  coverColors: [string, string];
  title: string;
  subtitle: string;
  readingMinutes: number;
  currentUser: UserProfile | null;
  selectedTags: string[];
  body: string;
}

export function ArticlePreview({
  coverColors,
  title,
  subtitle,
  readingMinutes,
  currentUser,
  selectedTags,
  body,
}: ArticlePreviewProps) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  return (
    <ScrollView
      contentContainerStyle={styles.previewBody}
      showsVerticalScrollIndicator={false}>
      <View style={[styles.previewCover, { backgroundColor: coverColors[0] }]}>
        <View style={[styles.coverGlow, { backgroundColor: coverColors[1] }]} />
        <View style={styles.coverMetaPill}>
          <AppIcon name="book" size={12} color="#FFFFFF" />
          <Text style={styles.coverMetaText} numberOfLines={1}>
            {t('article.readingTime', { minutes: readingMinutes })}
          </Text>
        </View>
        <Text style={styles.previewTitle}>{title.trim() || t('article.untitled')}</Text>
        {subtitle.trim().length > 0 && (
          <Text style={styles.previewSubtitle}>{subtitle.trim()}</Text>
        )}
      </View>
      <View style={styles.previewContent}>
        {currentUser && (
          <View style={[styles.authorBar, { borderBottomColor: theme.border }]}>
            <Avatar
              name={currentUser.displayName}
              color={currentUser.avatarColor} uri={currentUser.avatarUrl}
              size={44}
            />
            <View style={styles.authorMeta}>
              <View style={styles.authorNameRow}>
                <Text
                  style={[styles.authorName, { color: theme.text }]}
                  numberOfLines={1}>
                  {currentUser.displayName}
                </Text>
                {currentUser.verified && (
                  <AppIcon name="verified" size={15} color={theme.accent} />
                )}
              </View>
              <Text style={[styles.authorSub, { color: theme.textSecondary }]}>
                @{currentUser.handle} · {formatFullDate(new Date().toISOString(), locale)}
              </Text>
            </View>
          </View>
        )}
        {selectedTags.length > 0 && (
          <View style={styles.previewTagsRow}>
            {selectedTags.map((tag) => (
              <View
                key={tag}
                style={[styles.previewTagChip, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.previewTagText, { color: theme.accent }]}>
                  #{tag}
                </Text>
              </View>
            ))}
          </View>
        )}
        <ArticleBody body={body} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  previewBody: {
    paddingBottom: 40,
  },
  previewCover: {
    paddingHorizontal: 20,
    paddingVertical: 26,
    gap: 12,
    overflow: 'hidden',
  },
  coverGlow: {
    position: 'absolute',
    right: -35,
    top: -45,
    width: 150,
    height: 150,
    borderRadius: 75,
    opacity: 0.42,
  },
  coverMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverMetaText: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 33,
  },
  previewSubtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 15,
    lineHeight: 23,
  },
  previewContent: {
    padding: 20,
    gap: 16,
  },
  authorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorMeta: {
    flex: 1,
    gap: 1,
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
  },
  authorSub: {
    fontSize: 13,
  },
  previewTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewTagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  previewTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
