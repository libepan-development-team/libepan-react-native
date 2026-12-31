import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { Elevation, Hairline, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { UserProfile } from '@/types/sns';
import type { ActiveToken, HashtagStat } from '@/utils/hashtag';

interface ComposeCompletionSuggestionsProps {
  activeToken: ActiveToken | null;
  hashtagSuggestions: HashtagStat[];
  mentionSuggestions: UserProfile[];
  /** Row highlighted for keyboard selection (Web arrow keys). */
  highlightedIndex: number;
  onHighlight: (index: number) => void;
  onApplyCompletion: (insert: string) => void;
}

/**
 * Hashtag / mention completion card shown above the composer toolbar.
 * Rows highlight on hover / arrow keys; Enter applies the highlighted row.
 */
export function ComposeCompletionSuggestions({
  activeToken,
  hashtagSuggestions,
  mentionSuggestions,
  highlightedIndex,
  onHighlight,
  onApplyCompletion,
}: ComposeCompletionSuggestionsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isHashtag = activeToken?.type === 'hashtag';

  return (
    <View style={styles.outer}>
      <View
        style={[
          styles.card,
          {
            borderColor: theme.border,
            backgroundColor: theme.background,
          },
        ]}>
        <Text style={[styles.cardLabel, { color: theme.textSecondary }]}>
          {isHashtag ? t('compose.suggestHashtags') : t('compose.suggestPeople')}
        </Text>
        {isHashtag
          ? hashtagSuggestions.map((stat, index) => {
              const highlighted = index === highlightedIndex;
              return (
                <Pressable
                  key={stat.key}
                  accessibilityRole="button"
                  accessibilityLabel={t('compose.completeHashtag', { tag: stat.name })}
                  accessibilityState={{ selected: highlighted }}
                  onHoverIn={() => onHighlight(index)}
                  onPress={() => onApplyCompletion(`#${stat.name} `)}
                  style={({ pressed }) => [
                    styles.suggestionRow,
                    (highlighted || pressed) && { backgroundColor: theme.backgroundSelected },
                  ]}>
                  <View style={[styles.tagIconWrap, { backgroundColor: theme.accentSoft }]}>
                    <AppIcon name="tag" size={16} color={theme.accent} />
                  </View>
                  <Text
                    style={[styles.suggestionTag, { color: theme.text }]}
                    numberOfLines={1}>
                    #{stat.name}
                  </Text>
                  <Text style={[styles.suggestionCount, { color: theme.textSecondary }]}>
                    {t('common.postsCount', { count: stat.count })}
                  </Text>
                </Pressable>
              );
            })
          : mentionSuggestions.map((user, index) => {
              const highlighted = index === highlightedIndex;
              return (
                <Pressable
                  key={user.id}
                  accessibilityRole="button"
                  accessibilityLabel={t('compose.mentionUser', { name: user.displayName })}
                  accessibilityState={{ selected: highlighted }}
                  onHoverIn={() => onHighlight(index)}
                  onPress={() => onApplyCompletion(`@${user.handle} `)}
                  style={({ pressed }) => [
                    styles.suggestionRow,
                    (highlighted || pressed) && { backgroundColor: theme.backgroundSelected },
                  ]}>
                  <Avatar name={user.displayName} color={user.avatarColor} uri={user.avatarUrl} size={34} />
                  <View style={styles.suggestionUserCol}>
                    <View style={styles.suggestionNameRow}>
                      <Text
                        style={[styles.suggestionName, { color: theme.text }]}
                        numberOfLines={1}>
                        {user.displayName}
                      </Text>
                      {user.verified && (
                        <AppIcon name="verified" size={14} color={theme.accent} />
                      )}
                    </View>
                    <Text
                      style={[styles.suggestionCount, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      @{user.handle}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
        {Platform.OS === 'web' && (
          <Text style={[styles.keyboardHint, { color: theme.textTertiary }]}>
            {t('compose.completionKeyboardHint')}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  card: {
    ...Elevation.menu,
    borderWidth: Hairline,
    borderRadius: Radius.large,
    paddingVertical: Spacing.sm,
    maxHeight: 320,
    overflow: 'hidden',
  },
  cardLabel: {
    ...Typography.captionStrong,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxs,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  tagIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTag: {
    flex: 1,
    minWidth: 0,
    ...Typography.callout,
    fontWeight: '600',
  },
  suggestionCount: {
    ...Typography.footnote,
  },
  suggestionUserCol: {
    flex: 1,
    minWidth: 0,
  },
  suggestionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  suggestionName: {
    ...Typography.subheadStrong,
    flexShrink: 1,
  },
  keyboardHint: {
    ...Typography.caption,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
  },
});
