import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/sns/Avatar';
import { QuoteCard } from '@/components/sns/QuoteCard';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { Post } from '@/types/sns';

/** The post being replied to, shown above the editor with a thread line. */
export function ComposeReplyContext({ post }: { post: Post }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.replyContext}>
      <View style={styles.avatarCol}>
        <Avatar name={post.author.displayName} color={post.author.avatarColor} size={38} />
        <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
      </View>
      <View style={styles.parentTextCol}>
        <Text style={[styles.parentName, { color: theme.text }]}>
          {post.author.displayName}{' '}
          <Text style={{ color: theme.textSecondary, fontWeight: '400' }}>
            @{post.author.handle}
          </Text>
        </Text>
        <Text style={[styles.parentContent, { color: theme.textSecondary }]}>{post.content}</Text>
        <Text style={[styles.replyingTo, { color: theme.textSecondary }]}>
          {t('compose.replyingTo')}{' '}
          <Text style={{ color: theme.accent }}>@{post.author.handle}</Text>
        </Text>
      </View>
    </View>
  );
}

/** Quoted post preview below the editor, indented to the text column. */
export function ComposeQuotePreview({ post }: { post: Post }) {
  return (
    <View style={styles.quotePreview}>
      <QuoteCard post={post} />
    </View>
  );
}

const styles = StyleSheet.create({
  replyContext: {
    flexDirection: 'row',
    gap: 12,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    minHeight: 28,
    marginTop: 6,
    borderRadius: 1,
  },
  parentTextCol: {
    flex: 1,
    gap: 4,
    paddingBottom: 8,
  },
  parentName: {
    fontSize: 14,
    fontWeight: '700',
  },
  parentContent: {
    fontSize: 14,
    lineHeight: 20,
  },
  replyingTo: {
    fontSize: 12,
    marginTop: 4,
  },
  quotePreview: {
    paddingLeft: 54,
  },
});
