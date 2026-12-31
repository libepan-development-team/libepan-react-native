import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hairline, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';
import { formatRelativeTime } from '@/utils/format';

import { AppIcon } from './AppIcon';
import { Avatar } from './Avatar';
import { RichPostText } from './RichPostText';

/** Embedded mini-card for a quoted post. Tapping opens the original post. */
export function QuoteCard({ post }: { post: Post }) {
  const theme = useTheme();
  const { locale, t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('post.quoteOf', { name: post.author.displayName })}
      onPress={() => router.push(`/post/${post.id}`)}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: theme.border,
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
        },
      ]}>
      <View style={styles.header}>
        <Avatar
          name={post.author.displayName}
          color={post.author.avatarColor}
          uri={post.author.avatarUrl}
          size={20}
        />
        <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
          {post.author.displayName}
        </Text>
        {post.author.verified && <AppIcon name="verified" size={14} color={theme.accent} />}
        <Text style={[styles.handle, { color: theme.textSecondary }]} numberOfLines={1}>
          @{post.author.handle} · {formatRelativeTime(post.createdAt, undefined, locale)}
        </Text>
      </View>
      {post.content.length > 0 && (
        <RichPostText content={post.content} style={styles.content} numberOfLines={4} />
      )}
      {post.article && (
        <Text style={[styles.articleTitle, { color: theme.text }]} numberOfLines={2}>
          {post.article.title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Spacing.md,
    borderWidth: Hairline,
    borderRadius: Radius.medium,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  displayName: {
    ...Typography.footnote,
    fontWeight: '600',
    flexShrink: 1,
  },
  handle: {
    ...Typography.footnote,
    flexShrink: 2,
  },
  content: {
    ...Typography.subhead,
  },
  articleTitle: {
    ...Typography.subheadStrong,
  },
});
