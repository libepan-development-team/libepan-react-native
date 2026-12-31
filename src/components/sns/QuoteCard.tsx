import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
          borderColor: theme.borderStrong,
          backgroundColor: pressed ? theme.backgroundElement : theme.background,
        },
      ]}>
      <View style={styles.header}>
        <Avatar name={post.author.displayName} color={post.author.avatarColor} uri={post.author.avatarUrl} size={20} />
        <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
          {post.author.displayName}
        </Text>
        {post.author.verified && <AppIcon name="verified" size={13} color={theme.accent} />}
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
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  displayName: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  handle: {
    fontSize: 13,
    flexShrink: 2,
  },
  content: {
    fontSize: 14,
    lineHeight: 19,
  },
  articleTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
});
