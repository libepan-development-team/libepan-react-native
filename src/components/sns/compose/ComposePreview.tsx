import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { QuoteCard } from '@/components/sns/QuoteCard';
import { Radius, Spacing, Typography } from '@/constants/theme';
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
        <Avatar name={post.author.displayName} color={post.author.avatarColor} uri={post.author.avatarUrl} size={42} />
        <View style={[styles.threadLine, { backgroundColor: theme.borderStrong }]} />
      </View>
      <View style={styles.parentTextCol}>
        <View style={styles.parentNameRow}>
          <Text style={[styles.parentName, { color: theme.text }]} numberOfLines={1}>
            {post.author.displayName}
          </Text>
          {post.author.verified && (
            <AppIcon name="verified" size={15} color={theme.accent} />
          )}
          <Text style={[styles.parentHandle, { color: theme.textSecondary }]} numberOfLines={1}>
            @{post.author.handle}
          </Text>
        </View>
        <Text style={[styles.parentContent, { color: theme.text }]} numberOfLines={4}>
          {post.content}
        </Text>
        <Text style={[styles.replyingTo, { color: theme.textSecondary }]}>
          {t('compose.replyingTo')}{' '}
          <Text style={{ color: theme.accent, fontWeight: '600' }}>@{post.author.handle}</Text>
        </Text>
      </View>
    </View>
  );
}

/** Quoted post preview below the editor, indented to the text column. */
export function ComposeQuotePreview({ post }: { post: Post }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.quotePreview}>
      <View style={[styles.quoteLabelChip, { backgroundColor: theme.accentSoft }]}>
        <AppIcon name="quote" size={12} color={theme.accent} />
        <Text style={[styles.quoteLabelText, { color: theme.accent }]}>
          {t('compose.quoting')}
        </Text>
      </View>
      <QuoteCard post={post} />
    </View>
  );
}

const styles = StyleSheet.create({
  replyContext: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  avatarCol: {
    alignItems: 'center',
    width: 42,
  },
  threadLine: {
    width: 2,
    flex: 1,
    minHeight: 32,
    marginTop: Spacing.sm,
    borderRadius: Radius.pill,
  },
  parentTextCol: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  parentNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  parentName: {
    ...Typography.callout,
    fontWeight: '600',
    flexShrink: 1,
  },
  parentHandle: {
    ...Typography.subhead,
    flexShrink: 1,
  },
  parentContent: {
    ...Typography.callout,
  },
  replyingTo: {
    ...Typography.footnote,
    marginTop: Spacing.xs,
  },
  quotePreview: {
    paddingLeft: 54,
    gap: Spacing.sm,
  },
  quoteLabelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  quoteLabelText: {
    ...Typography.captionStrong,
  },
});
