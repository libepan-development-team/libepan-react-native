import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/sns/AppIcon';
import { Avatar } from '@/components/sns/Avatar';
import { Radius } from '@/constants/theme';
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
            shadowColor: theme.text,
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
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.large,
    paddingVertical: 6,
    maxHeight: 320,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 2,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tagIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTag: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionCount: {
    fontSize: 12,
  },
  suggestionUserCol: {
    flex: 1,
    minWidth: 0,
  },
  suggestionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  suggestionName: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  keyboardHint: {
    fontSize: 11,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 4,
  },
});
